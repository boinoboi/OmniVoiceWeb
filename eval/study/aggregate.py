"""results.csv -> summary.json + tables. Deterministic. Usage: python eval/study/aggregate.py"""

from __future__ import annotations

import csv
import json
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
MODELS = HERE.parent.parent / "tools" / "models"
METRICS = ["wer", "cer", "wer_tl", "cer_tl", "audio_s", "gen_s", "rtf"]
GROUPS = ["en", "hi", "mr", "hi-en", "mr-en", "all"]
BOOT, SEED = 10_000, 0
# backbone file stems (graph + external data)
FILES = {"fp32": "bidir/llm_decoder.onnx", "fp16": "bidir/llm_decoder_fp16.onnx",
         "int8": "bidir/llm_decoder_int8.onnx", "int4": "bidir/llm_decoder_int4.onnx",
         "causal_int4": "int4/llm_decoder.onnx"}
ORDER = ["human", "fp32", "fp16", "int8", "int4", "int4_seed0", "causal_int4", "int4_s8", "int4_s16", "int4_s24"]


def stats(v):
    v = np.asarray(v, float)
    idx = np.random.default_rng(SEED).integers(0, len(v), (BOOT, len(v)))
    s = v[idx]
    q = lambda a: [round(float(x), 4) for x in np.percentile(a, [2.5, 97.5])]
    return {"n": len(v), "mean": round(float(v.mean()), 4), "mean_ci95": q(s.mean(1)),
            "median": round(float(np.median(v)), 4), "median_ci95": q(np.median(s, 1))}


def main():
    with (HERE / "results.csv").open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    # condition -> sid -> metric -> values over seeds
    data = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    group, counts = {}, defaultdict(lambda: {"rows": 0, "failed": 0, "seeds": set()})
    for r in rows:
        names = [r["condition"] if r["steps"] in ("", "32") else f"{r['condition']}_s{r['steps']}"]
        if names == ["int4"] and r["seed"] == "0":
            names.append("int4_seed0")  # matched comparator for the 1-seed causal and step runs
        group[r["sid"]] = r["group"]
        for c in names:
            counts[c]["rows"] += 1
            counts[c]["seeds"].add(r["seed"])
            if r["status"] != "ok":
                counts[c]["failed"] += 1
                continue
            for m in METRICS:
                if r[m] != "":
                    data[c][r["sid"]][m].append(float(r[m]))

    def vals(c, g, m):
        return {s: float(np.mean(d[m])) for s, d in sorted(data[c].items()) if d[m] and g in (group[s], "all")}

    out = {"bootstrap": {"resamples": BOOT, "seed": SEED, "unit": "sentence (seeds averaged first)"},
           "total_rows": len(rows), "backbone_bytes": {}, "conditions": {}, "paired_minus_fp32": {}}
    for c, rel in FILES.items():
        p = MODELS / rel
        if p.exists():
            out["backbone_bytes"][c] = p.stat().st_size + Path(str(p) + ".data").stat().st_size
    for c in [c for c in ORDER if c in data]:
        out["conditions"][c] = {"rows": counts[c]["rows"], "failed": counts[c]["failed"],
                                "seeds": sorted(counts[c]["seeds"]), "groups": {}}
        for g in GROUPS:
            out["conditions"][c]["groups"][g] = {m: stats(list(v.values())) for m in METRICS if (v := vals(c, g, m))}
    for c in ("int4", "int8", "fp16"):
        if c not in data or "fp32" not in data:
            continue
        out["paired_minus_fp32"][c] = {}
        for g in GROUPS:
            d = {}
            for m in ["wer", "cer", "wer_tl", "cer_tl"]:
                a, b = vals(c, g, m), vals("fp32", g, m)
                if diff := [a[s] - b[s] for s in a if s in b]:
                    d[m] = stats(diff)
            out["paired_minus_fp32"][c][g] = d

    def cell(d, m):
        x = d.get(m)
        return f"{x['mean']:.3f} [{x['mean_ci95'][0]:.3f},{x['mean_ci95'][1]:.3f}] {x['median']:.3f}" if x else "-"

    # steps and causal vs int4@32, paired by sentence on matched seeds
    out["paired_vs_int4"] = {}
    for c, base in (("int4_s8", "int4_seed0"), ("int4_s16", "int4"), ("int4_s24", "int4"), ("causal_int4", "int4_seed0")):
        out["paired_vs_int4"][f"{c} - {base}"] = {}
        for g in GROUPS:
            d = {}
            for m in ["wer", "cer", "wer_tl", "cer_tl"]:
                x, y = vals(c, g, m), vals(base, g, m)
                if diff := [x[s] - y[s] for s in x if s in y]:
                    d[m] = stats(diff)
            out["paired_vs_int4"][f"{c} - {base}"][g] = d

    # clip failure: CER >= 0.5 (romanised CER for code-mixed), or the generation raised
    out["clip_failures"], out["failing_clips"] = {}, {}
    for c in out["conditions"]:
        tally = {g: [0, 0] for g in GROUPS}
        bad = []
        for r in rows:
            name = r["condition"] if r["steps"] in ("", "32") else f"{r['condition']}_s{r['steps']}"
            if name != ("int4" if c == "int4_seed0" else c) or (c == "int4_seed0" and r["seed"] != "0"):
                continue
            failed = r["status"] != "ok" or float(r["cer_tl" if "-" in r["group"] else "cer"]) >= 0.5
            for g in (r["group"], "all"):
                tally[g][0] += failed
                tally[g][1] += 1
            if failed:
                bad.append(f"{r['sid']}/r{r['seed'] or '-'}")
        out["clip_failures"][c] = {g: f"{f}/{n}" for g, (f, n) in tally.items() if n}
        if c in ("fp32", "int4", "int4_s16", "int4_s24"):
            out["failing_clips"][c] = sorted(bad)
    (HERE / "summary.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")

    print("condition | group | n | WER mean [CI] median | CER | translit WER | translit CER | gen_s | RTF")
    for c, v in out["conditions"].items():
        for g, d in v["groups"].items():
            if d:
                print(" | ".join([c, g, str(d["wer"]["n"] if "wer" in d else 0)]
                                 + [cell(d, m) for m in ["wer", "cer", "wer_tl", "cer_tl", "gen_s", "rtf"]]))
        if v["failed"]:
            print(f"{c}: {v['failed']} failed of {v['rows']}")
    print("\npaired minus fp32 (mean [CI] median)")
    for c, gs in out["paired_minus_fp32"].items():
        for g, d in gs.items():
            print(" | ".join([c, g] + [f"{m} {cell(d, m)}" for m in d]))
    print("\npaired steps/causal vs int4@32 (mean [CI] median)")
    for c, gs in out["paired_vs_int4"].items():
        for g, d in gs.items():
            print(" | ".join([c, g] + [f"{m} {cell(d, m)}" for m in d]))
    print("\nclip failures (CER>=0.5), failures/clips:", "condition | " + " | ".join(GROUPS))
    for c, t in out["clip_failures"].items():
        print(" | ".join([c] + [t.get(g, "-") for g in GROUPS]))
    for c, b in out["failing_clips"].items():
        print(f"failing {c}: {' '.join(b) or 'none'}")
    print("\nbytes", out["backbone_bytes"])


if __name__ == "__main__":
    main()
