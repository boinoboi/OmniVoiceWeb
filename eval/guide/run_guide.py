"""Guide-voice study: does a short built-in voice prompt stop failures on short text? One CSV row per clip, resumable.

    CUDA_DEVICE_ORDER=PCI_BUS_ID CUDA_VISIBLE_DEVICES=1 tools/.venv/bin/python eval/guide/run_guide.py

Guides are clips the INT4 model generated itself (no recorded person): refs.npz, 8 codebooks x frames.
Rule under test: Devanagari in the text -> Hindi guide, otherwise the English guide.
"""
import contextlib, csv, io, json, re, sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "study"))
import run_study as R  # same text clean-up, duration rule, judge and scoring as the main study

CARRIER = {"en": "Good morning everyone, and welcome to our show.", "hi": "आप सभी का हमारे कार्यक्रम में स्वागत है।"}
SHORT = {
    "en": ["Hello.", "Hi there.", "Thank you.", "Yes, please.", "See you tomorrow.", "How are you?", "Good morning, everyone.",
           "Where is the station?", "Please open the window.", "The meeting starts at nine."],
    "hi": ["नमस्ते।", "धन्यवाद।", "आप कैसे हैं?", "मुझे पानी चाहिए।", "यह कितने का है?", "कल मिलते हैं।", "मेरा नाम राहुल है।",
           "स्टेशन कहाँ है?", "दरवाज़ा बंद कर दो।", "आज बहुत गर्मी है।"],
    "mr": ["नमस्कार.", "धन्यवाद.", "तुम्ही कसे आहात?", "मला पाणी हवे आहे.", "हे कितीला आहे?", "उद्या भेटू.", "माझे नाव राहुल आहे.",
           "स्टेशन कुठे आहे?", "दार बंद कर.", "आज खूप गरम आहे."],
    "hi-en": ["Meeting कब है?", "Phone charge कर दो।", "मैं office में हूँ।", "Exam अच्छा गया।", "Please जल्दी आओ।", "Bus late है।",
              "मेरा laptop बंद है।", "Class cancel हो गई।", "Internet नहीं चल रहा।", "Lunch के बाद मिलते हैं।"],
}
FIELDS = ["set", "guide", "steps", "seed", "sid", "group", "frames", "cer", "ref", "hyp"]


def main():
    refs = np.load(HERE / "refs.npz")
    items = [("short", f"{g}-short-{i:02d}", g, t) for g, ts in SHORT.items() for i, t in enumerate(ts, 1)]
    items += [("study", x["sid"], x["group"], x["text"]) for x in json.loads(R.SENTENCES.read_text(encoding="utf-8"))]
    plan = [(s, sid, g, t, gd, st, sd) for sd in range(3) for st in (16, 32) for gd in (0, 1) for s, sid, g, t in items
            if gd or s == "short"]  # the unguided study clips already exist in eval/study/results.csv
    out = HERE / "results.csv"
    done = set()
    if out.exists():
        done = {(r["sid"], r["guide"], r["steps"], r["seed"]) for r in csv.DictReader(out.open(encoding="utf-8"))}
    S, asr = R.Synth(), R.ASR()
    S.load("int4")
    new = not out.exists()
    with out.open("a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, FIELDS)
        if new:
            w.writeheader()
        import soundfile as sf
        for s, sid, g, t, gd, st, sd in plan:
            if (sid, str(gd), str(st), str(sd)) in done:
                continue
            text = R.sanitize(t)
            frames = R.estimate_target_tokens(text)
            k = "hi" if re.search("[\u0900-\u097f]", text) else "en"
            c, cm, u, um, start = S.g.build_prompt(S.tok, text, target=frames, ref_text=CARRIER[k] if gd else None, ref_codes=refs[k] if gd else None)
            cfg = {"scale": 2.0, "layer_penalty": 5.0, "position_temperature": 5.0, "num_step": st, "t_shift": 0.1, "seed": sd}
            with contextlib.redirect_stdout(io.StringIO()):
                codes = S.g.generate(S.emb, S.llm, S.heads, c, cm, u, um, start, frames, cfg)
            wav = S.dec.run(["waveform_24k"], {"codes": codes[:, None, :].astype("int64")})[0].squeeze()
            p = HERE / "wav" / f"{sid}_g{gd}_s{st}_r{sd}.wav"
            sf.write(p, wav, 24000)
            hyp = asr(p, g[:2])
            x = R.scores(t, hyp, "-" in g)
            w.writerow({"set": s, "guide": gd, "steps": st, "seed": sd, "sid": sid, "group": g, "frames": frames,
                        "cer": round(x["cer_tl"] if "-" in g else x["cer"], 4), "ref": t, "hyp": hyp})
            f.flush()
    print("DONE", len(plan))


main()
