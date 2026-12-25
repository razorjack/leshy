"""Recompute the fresh roster experiment from display IDs and released-line matches."""
import csv
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path
from joint import classify, decide, directory


def lookup(row):
    labels = row["labels"].split(".")
    assert len(labels) == len(row["states"]) == 96
    covered = set(row["states"]) <= {"1", "e"}
    cards = [directory(range(32), labels[j:j+32]) for j in (0, 32, 64)]
    return covered, cards


def comparisons(root):
    with (root / "transfer-cards.csv").open(newline="") as src:
        cards = {(r["salt"], r["style"], int(r["group"])): lookup(r) for r in csv.DictReader(src)}
    assert len(cards) == 8*2*32
    with (root / "transfer-queries.csv").open(newline="") as src:
        for r in csv.DictReader(src):
            salt, style = r["salt"], r["style"]
            matches = r["matches"].split("+") if r["matches"] != "-" else []
            for present in (1, 0):
                group = (int(r["group"]) + 1 - present) % 32
                covered, directories = cards[salt, style, group]
                actor = int(r["actor"]) if present else -1
                choices = [decide(d, matches) for d in directories]
                collisions = set()
                single = directories[0]
                if single is not None:
                    for m in matches:
                        collisions.update(combinations(sorted(single.get(m, ())), 2))
                for subset in ("all", "covered"):
                    if subset == "covered" and (not covered or r["state"] not in "1e"):
                        continue
                    key = salt, style, r["format"], present, subset
                    yield key, actor, choices, group, collisions, int(r["invalid"])


def report(root):
    counts, groups, pairs = defaultdict(Counter), defaultdict(set), defaultdict(set)
    for key, actor, choices, group, collisions, invalid in comparisons(root):
        t = counts[key]
        t["n"] += 1
        t["invalid"] += invalid
        before, after, reverse = [classify(actor, c) for c in choices]
        for arm, outcome in zip(("single", "joint", "reverse"), (before, after, reverse)):
            t[arm+"_"+outcome] += 1
        if choices[1] != choices[2]:
            t["reverse_changed"] += 1
        if choices[0] == choices[1]:
            continue
        t["changed"] += 1
        groups[key].add(group)
        if collisions:
            t["tied"] += 1
            pairs[key].update((group, a, b) for a, b in collisions)
        if before == "skip":
            t["new_"+after] += 1
        else:
            t["other"] += 1
    for key, t in counts.items():
        assert t["new_right"] + t["new_wrong"] + t["other"] == t["changed"]
        salt, style, method, present, subset = key
        if subset == "all":
            assert t["n"] == 1024
        row = dict(salt=salt, style=style, format=method, present=present, subset=subset,
                   n=t["n"], invalid=t["invalid"], groups=len(groups[key]), pairs=len(pairs[key]))
        for arm in ("single", "joint", "reverse"):
            for outcome in ("right", "wrong", "skip"):
                field = arm+"_"+outcome
                row[field] = t[field]
        for field in ("changed", "tied", "new_right", "new_wrong", "other", "reverse_changed"):
            row[field] = t[field]
        yield row


if __name__ == "__main__":
    results = list(report(Path(sys.argv[1])))
    writer = csv.DictWriter(sys.stdout, fieldnames=results[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(results)
