"""Build one self-contained listening-test page from the TTS study clips.

python3 build.py   ->  listening-test.html  (send this file) + key.json (clip id -> system; keep private)
"""
import base64, csv, json, random, subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STUDY = ROOT / "eval/study"
SYSTEMS = {("int4", "32"): "int4", ("fp32", "32"): "fp32", ("human", ""): "human"}
PER_GROUP = 6
rng = random.Random(20261231)

rows = [r for r in csv.DictReader(open(STUDY / "results.csv")) if r["status"] == "ok" and r["seed"] in ("", "0")]
by = {}
for r in rows:
    s = SYSTEMS.get((r["condition"], r["steps"]))
    if s and r["lang"] in ("hi", "mr"):
        by.setdefault((r["group"], r["sid"]), {})[s] = r

clips, key = [], {}
for g in ("hi", "mr", "hi-en", "mr-en"):
    need = {"int4", "fp32"} | ({"human"} if g in ("hi", "mr") else set())
    sids = sorted(s for (gg, s), v in by.items() if gg == g and need <= set(v))
    for sid in rng.sample(sids, min(PER_GROUP, len(sids))):
        for s in sorted(need):
            r = by[(g, sid)][s]
            wav = next(p for p in (ROOT / r["wav"], STUDY / r["wav"], STUDY / "wav" / Path(r["wav"]).name) if p.is_file())
            # Same loudness and codec for every system, so ratings reflect the voice.
            mp3 = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-af", "loudnorm=I=-20:TP=-2", "-ar", "24000", "-ac", "1", "-b:a", "64k", "-map_metadata", "-1", "-f", "mp3", "-"], check=True, capture_output=True).stdout
            cid = "%06x" % rng.getrandbits(24)
            key[cid] = {"system": s, "sid": sid, "group": g, "text": r["ref"]}
            # sys is an opaque rotation index; the real label stays in key.json.
            clips.append({"id": cid, "sid": sid, "group": g, "lang": r["lang"], "text": r["ref"], "sys": "", "src": "data:audio/mpeg;base64," + base64.b64encode(mp3).decode()})
for c in clips:
    c["sys"] = c["id"]
rng.shuffle(clips)
assert len(key) == len(clips), "clip id collision"
page = (HERE / "template.html").read_text().replace("/*CLIPS*/[]", json.dumps(clips, ensure_ascii=False).replace("</", "<\\/"))
(HERE / "listening-test.html").write_text(page)
(HERE / "key.json").write_text(json.dumps(key, ensure_ascii=False, indent=1))
print(len(clips), "clips,", round(len(page) / 1e6, 1), "MB")
