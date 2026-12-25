"""Reweight covered comparisons without averaging ratios across salts or pipelines."""
import csv
import sys
from collections import defaultdict
from fractions import Fraction
from pathlib import Path


def summarize(counts):
    for (sample, salt, method), layouts in counts.items():
        total = sum(n for n, _, _ in layouts.values())
        row = dict(sample=sample, salt=salt, method=method, layouts=len(layouts), questions=total)
        for i, side in enumerate(("desktop", "demo"), 1):
            avg = sum(Fraction(t[i], t[0]) for t in layouts.values()) / len(layouts)
            row[side+"Count"] = sum(t[i] for t in layouts.values())
            row[side+"Mean"] = str(avg)
            row[side+"Higher"] = sum(t[i] > t[3-i] for t in layouts.values())
        row["tied"] = sum(x == y for _, x, y in layouts.values())
        yield row


def compare(root):
    counts = defaultdict(lambda: defaultdict(lambda: [0, 0, 0]))

    def add(sample, salt, method, layout, a, b):
        row = counts[sample, salt, method][layout]
        row[0] += 1
        row[1] += a
        row[2] += b

    methods = ("Template", "Search", "Distinct")
    with (root / "bigrams.csv").open(newline="", encoding="utf-8") as src:
        for r in csv.DictReader(src):
            if r["style"] != "full" or r["policy"] != "persistent":
                continue
            for i in range(8):
                region = slice(3*i, 3*i+3)
                if r["desktop"][region] == r["demo"][region] == "111":
                    for method in methods:
                        add("original", r["salt"], method, r["family"],
                            r["desktop"+method][i] == "c", r["demo"+method][i] == "c")
    with (root / "outsiders.csv").open(newline="", encoding="utf-8") as src:
        for r in csv.DictReader(src):
            if r["style"] != "full" or not r["desktop"] == r["demo"] == "11111":
                continue
            for method in methods:
                a, b = r["desktop"+method], r["demo"+method]
                for i in range(2):
                    add("present", r["salt"], method, r["layout"], a[i] == str(i), b[i] == str(i))
                add("absent", r["salt"], method, r["layout"], a[2] == "-", b[2] == "-")
    yield from summarize(counts)


if __name__ == "__main__":
    data = list(compare(Path(sys.argv[1])))
    output = csv.DictWriter(sys.stdout, fieldnames=data[0].keys(), lineterminator="\n")
    output.writeheader()
    output.writerows(data)
