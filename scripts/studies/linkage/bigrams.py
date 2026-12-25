"""Verify extracted slot decisions against both original panels and count paired changes."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path


def load(root, name):
    with (root / (name+".csv")).open(newline="", encoding="utf-8") as src:
        yield from csv.DictReader(src)


def summarize(desktop, demo):
    data = {}
    for pipeline, root in (("desktop", desktop), ("demo", demo)):
        data[pipeline] = {(r["layout"], r["format"], r["salt"], r["policy"]): r
                          for r in load(root, "trials") if r["source"] == "worker"}
    counts = defaultdict(Counter)
    for r in load(demo, "bigrams"):
        key = r["family"], r["style"], r["salt"], r["policy"]
        for pipeline, cases in data.items():
            row = cases[key]
            assert row["across"] == r[pipeline+"Template"]
            mask = "".join(row["coverage"][6*i+j] for i in range(8) for j in (2, 3, 5))
            assert mask == r[pipeline]
        for i in range(8):
            for subset in ("all", "both"):
                if subset == "both" and any(r[p][3*i:3*i+3] != "111" for p in data):
                    continue
                for p in data:
                    for method in ("Search", "Context", "Distinct", "Blank"):
                        t = counts[(*key[1:], subset, p, method)]
                        a, b = r[p+"Template"][i], r[p+method][i]
                        t["n"] += 1
                        t["templateRight"] += a == "c"
                        t["templateWrong"] += a == "w"
                        t["right"] += b == "c"
                        t["wrong"] += b == "w"
                        t["abstain"] += b == "-"
                        t["excluded"] += b == "?"
                        t["gained"] += b == "c" and a != "c"
                        t["lost"] += b != "c" and a == "c"
    for (style, salt, policy, subset, pipeline, method), t in counts.items():
        assert t["right"] == t["templateRight"] + t["gained"] - t["lost"]
        assert t["right"] + t["wrong"] + t["abstain"] + t["excluded"] == t["n"]
        row = dict(style=style, salt=salt, policy=policy, subset=subset, pipeline=pipeline, method=method)
        row.update({name: t[name] for name in ("n", "templateRight", "templateWrong", "right", "wrong",
                                               "abstain", "excluded", "gained", "lost")})
        yield row


if __name__ == "__main__":
    result = list(summarize(Path(sys.argv[1]), Path(sys.argv[2])))
    writer = csv.DictWriter(sys.stdout, fieldnames=result[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(result)
