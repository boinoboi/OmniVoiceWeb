"""results.csv (+ the unguided study clips) -> failure counts, CER and paired differences. Same metric as eval/study."""
import csv, json
from collections import defaultdict
from pathlib import Path
import numpy as np

H = Path(__file__).resolve().parent
V, G, F = defaultdict(dict), {}, {}
for r in csv.DictReader((H / "results.csv").open(encoding="utf-8")):
    V[(r["set"], r["steps"], r["guide"])][(r["sid"], r["seed"])] = float(r["cer"])
    G[r["sid"]], F[r["sid"]] = r["group"], int(r["frames"])
for r in csv.DictReader((H.parent / "study/results.csv").open(encoding="utf-8")):
    if r["condition"] == "int4" and r["steps"] in ("16", "32"):
        V[("study", r["steps"], "0")][(r["sid"], r["seed"])] = float(r["cer_tl"] or r["cer"])
rng, out = np.random.default_rng(1), {}


def ci(x):
    x = np.array(x)
    q = np.percentile(x[rng.integers(0, len(x), (10000, len(x)))].mean(1), [2.5, 97.5])
    return [round(float(v), 4) for v in (x.mean(), *q)]


def shipped(sid, text_group):  # the rule in src/engine/guide.ts
    return text_group == "en" or ("-" in text_group and F[sid] <= 75)


for s in ("short", "study"):
    for st in ("16", "32"):
        a, b = V[(s, st, "0")], V[(s, st, "1")]
        rule = {k: (b if shipped(k[0], G[k[0]]) else a)[k] for k in a}
        for g in ["en", "hi", "mr", "hi-en", "mr-en", "all"]:
            ks = [k for k in a if g in (G[k[0]], "all")]
            if not ks:
                continue
            row = {}
            for n, v in (("none", a), ("guide", b), ("rule", rule)):
                row[n] = {"failed": sum(v[k] >= 0.5 for k in ks), "clips": len(ks), "cer": round(float(np.mean([v[k] for k in ks])), 4)}
            sids = sorted({k[0] for k in ks})
            for n, v in (("guide", b), ("rule", rule)):
                row[n + "_minus_none"] = ci([np.mean([v[k] - a[k] for k in ks if k[0] == x]) for x in sids])
            out[f"{s}/{st}/{g}"] = row
            print(f"{s:5} {st} {g:5}", *(f"{n} {row[n]['failed']}/{row[n]['clips']} {row[n]['cer']:.3f}" for n in ("none", "guide", "rule")),
                  "| guide-none", row["guide_minus_none"], "| rule-none", row["rule_minus_none"])
json.dump(out, (H / "summary.json").open("w"), indent=1)
print("rows", sum(1 for _ in (H / "results.csv").open()) - 1)
