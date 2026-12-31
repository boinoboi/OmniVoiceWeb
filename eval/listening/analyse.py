"""Score pasted listener codes. Put one OVLT1|... code per line in responses.txt, then: python3 analyse.py"""
import json, random, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def parse(text):
    out = {}
    for m in re.finditer(r"OVLT1\|(\w+)\|([\w+]+)\|(\w+)\|([\w,;]+)", text):
        out[m[1]] = [(c, int(i), int(n)) for c, i, n, _ in (x.split(",") for x in m[4].split(";"))]  # last paste per listener wins
    return out


def mos(per_listener, reps=10000):
    """Mean of listener means, 95% CI by resampling listeners."""
    rng = random.Random(0)
    means = [sum(v) / len(v) for v in per_listener if v]
    if not means:
        return None
    bs = sorted(sum(rng.choices(means, k=len(means))) / len(means) for _ in range(reps))
    return {"mean": round(sum(means) / len(means), 2), "ci95": [round(bs[int(reps * 0.025)], 2), round(bs[int(reps * 0.975)], 2)], "listeners": len(means), "ratings": sum(map(len, per_listener))}


def score(resp, key):
    out = {}
    groups = sorted({k["group"] for k in key.values()})
    for g in ["all", *groups]:
        for s in sorted({k["system"] for k in key.values()}):
            pick = lambda j: [[r[j] for r in rs if key[r[0]]["system"] == s and g in ("all", key[r[0]]["group"])] for rs in resp.values()]
            if n := mos(pick(2)):
                out[f"{g}/{s}"] = {"naturalness": n, "intelligibility": mos(pick(1))}
    return out


if __name__ == "__main__":
    if "--test" in sys.argv:
        k = {"a1": {"system": "int4", "group": "hi"}, "b2": {"system": "human", "group": "hi"}}
        r = score(parse("hey OVLT1|aa|hi+mr|speaker|a1,5,4,1;b2,5,5,2 \nOVLT1|bb|hi|earphones|a1,3,2,1"), k)
        assert r["hi/int4"]["naturalness"]["mean"] == 3 and r["all/human"]["naturalness"]["listeners"] == 1
        print("ok")
    else:
        res = score(parse((HERE / "responses.txt").read_text()), json.loads((HERE / "key.json").read_text()))
        (HERE / "summary.json").write_text(json.dumps(res, indent=1))
        print(json.dumps(res, indent=1))
