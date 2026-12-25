"""Recompute the paired task denominators from the compact observer tables."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path


def expand(row):
    assert all(len(row[key]) == 48 for key in ("coverage", "literal", "lost"))
    assert all(len(row[key]) == 8 for key in ("match", "decoy", "within", "across", "bridge"))
    for i in range(8):
        item = {k: row[k] for k in ("layout", "format", "salt", "source", "policy")}
        item.update(order=i // 4, failure=i // 2 % 2, reply=i % 2)
        for key in ("coverage", "literal", "lost"):
            item[key] = row[key][6*i:6*i+6]
        for key in ("match", "decoy", "within", "across", "bridge"):
            item[key] = row[key][i]
        yield item


def load(path):
    with open(path, newline="") as src:
        return [r for line in csv.DictReader(src) for r in expand(line)]


def tasks(r):
    # The roster query and within-ticket query do not observe C.
    if r["reply"] == 0:
        yield "roster", [0, 1, 4], r["match"] + r["decoy"]
        yield "within", [2, 3, 4], r["within"]
    yield "across", [2, 3, 5], r["across"]
    kind = "same" if r["failure"] == r["reply"] else "different"
    yield kind, [4, 5], r["bridge"]


def tally(r, task, slots, answer, counts, covered):
    if covered and any(r["coverage"][i] != "1" for i in slots):
        return
    counts["n"] += 1
    counts["layouts"].add(r["layout"])
    counts["literal"] += any(r["literal"][i] == "1" for i in slots)
    counts["missing"] += any(r["lost"][i] == "1" for i in slots)
    if task == "roster":
        counts["hits"] += int(answer[0])
        counts["wrong"] += int(answer[1])
        counts["abstain"] += 2 - int(answer[0]) - int(answer[1])
        counts["forced"] += int(answer[0]) + 1 - int(answer[1])
        counts["n"] += 1
    elif task in ("same", "different"):
        counts["hits" if task == "same" else "wrong"] += int(answer)
        counts["abstain"] += 1 - int(answer)
        counts["forced"] += int((task == "same") == (answer == "1"))
    else:
        owner = r["failure" if task == "within" else "reply"]
        counts["hits"] += answer == "c"
        counts["wrong"] += answer == "w"
        counts["abstain"] += answer == "-"
        counts["forced"] += answer == "c" or (answer == "-" and owner == 0)


def summary(rows):
    groups = defaultdict(lambda: Counter(layouts=set()))
    for r in rows:
        key = tuple(r[k] for k in ("format", "salt", "source", "policy"))
        for task, slots, answer in tasks(r):
            for covered in (False, True):
                tally(r, task, slots, answer, groups[(*key, task, int(covered))], covered)
    for key, counts in sorted(groups.items()):
        assert counts["hits"] + counts["wrong"] + counts["abstain"] == counts["n"]
        yield [*key, len(counts["layouts"]), *(counts[k] for k in
            ("n", "hits", "wrong", "abstain", "forced", "literal", "missing"))]


if __name__ == "__main__":
    root = Path(sys.argv[1])
    rows = load(root / "trials.csv")
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow("format,salt,source,policy,task,covered,layouts,n,hits,wrong,abstain,forced,literal,missing".split(","))
    writer.writerows(summary(rows))
