"""Independent recomputation of the headline numbers from results.csv (does not import run_study or aggregate)."""
import csv, unicodedata
from collections import defaultdict
from pathlib import Path
import numpy as np

def dist(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1):
            c.append(min(p[j] + 1, c[-1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]

def norm(t):
    t = unicodedata.normalize("NFC", t).lower().replace("\u200c", "").replace("\u200d", "")
    return " ".join("".join(" " if unicodedata.category(c)[0] in "PS" else c for c in t).split())

R = list(csv.DictReader((Path(__file__).parent / "results.csv").open(encoding="utf-8")))
assert len({(r["condition"], r["steps"], r["seed"], r["sid"]) for r in R}) == len(R)
print("rows", len(R), "max CER mismatch", max(abs(dist(norm(r["ref"]), norm(r["hyp"])) / len(norm(r["ref"])) - float(r["cer"])) for r in R))

# headline metric: CER; for mixed groups the romanised CER
val, group, fails = defaultdict(lambda: defaultdict(dict)), {}, defaultdict(lambda: [0, 0])
for r in R:
    k, v = r["condition"] + r["steps"], float(r["cer_tl"] or r["cer"])
    group[r["sid"]] = r["group"]
    val[k][r["sid"]][r["seed"]] = v
    fails[k][0] += v >= 0.5
    fails[k][1] += 1
G = ["en", "hi", "mr", "hi-en", "mr-en"]
rng = np.random.default_rng(1)

def ci(x):
    x = np.array(x)
    b = x[rng.integers(0, len(x), (10000, len(x)))].mean(1)
    return "%.4f [%.4f, %.4f]" % (x.mean(), *np.percentile(b, [2.5, 97.5]))

for k, d in val.items():
    m = {s: np.mean(list(v.values())) for s, v in d.items()}
    print(f"{k:14}", *("%s %.3f" % (g, np.mean([m[s] for s in m if group[s] == g])) for g in G if any(group[s] == g for s in m)),
          "| all", ci(list(m.values())), "| failed %d/%d" % tuple(fails[k]))
print("paired differences")
for a, b in [("fp1632", "fp3232"), ("int832", "fp3232"), ("int432", "fp3232"), ("int424", "int432"), ("int416", "int432"), ("int48", "int432")]:
    d = [np.mean([v - val[b][s][q] for q, v in val[a][s].items()]) for s in val[a]]
    print(f"{a} - {b}", ci(d), "| non-inferior at 0.02:", ci(d).split(", ")[1])
