"""Recompute paired directory decisions, counting all three absent groups per partition."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path


def directory(actors, labels):
    if "-" in labels:
        return None
    ids = defaultdict(set)
    for actor, label in zip(actors, labels):
        ids[label].add(actor)
    return ids


def decide(cards, matches):
    if cards is None or not matches:
        return None
    identified = set()
    for value in matches:
        identified.update(cards.get(value, ()))
    return identified.pop() if len(identified) == 1 else None


def questions(queries):
    counts = Counter()
    for row in queries:
        matches = row["matches"].split(".")
        assert len(matches) == len(row["states"]) == 128
        for actor, value in enumerate(matches):
            labels = () if value == "-" else tuple(value.split("+"))
            counts[actor, row["states"][actor], labels] += 1
    return counts


def classify(actor, guess):
    if guess is None:
        return "skip"
    return "right" if actor == guess else "wrong"


def summary(group, queries):
    actors = list(map(int, group["actors"].split(".")))
    labels = group["labels"].split(".")
    assert len(set(actors)) == len(actors) == 32
    assert len(labels) == len(group["states"]) == 96
    cards = [directory(actors, labels[i:i+32]) for i in range(0, 96, 32)]
    covered = set(group["states"]) <= {"1", "e"}
    totals = defaultdict(Counter)
    known = set(actors)
    for (actor, state, matches), count in queries.items():
        answers = [decide(card, matches) for card in cards]
        categories = [classify(actor, answer) for answer in answers]
        for condition in ("all", "covered"):
            if condition == "covered" and (not covered or state not in "1e"):
                continue
            t = totals[condition, int(actor in known)]
            t["n"] += count
            for arm, outcome in zip(("single", "joint", "reverse"), categories):
                t[arm+"_"+outcome] += count
            for i, label in enumerate(("join", "reverse")):
                if answers[i] == answers[i+1]:
                    continue
                t[label+"_changed"] += count
                if categories[i] == "right":
                    t[label+"_lost"] += count
                if categories[i+1] == "right":
                    t[label+"_gained"] += count
                if categories[i] == categories[i+1] == "wrong":
                    t[label+"_other_wrong"] += count
    for (condition, present), t in totals.items():
        row = dict(salt=group["salt"], style=group["style"], group=group["group"],
                   subset=condition, present=present, n=t["n"])
        for arm in ("single", "joint", "reverse"):
            keys = [arm+"_"+outcome for outcome in ("right", "wrong", "skip")]
            assert sum(t[key] for key in keys) == t["n"]
            assert present or t[keys[0]] == 0
            row.update({key: t[key] for key in keys})
        for i, label in enumerate(("join", "reverse")):
            before, after = ("single", "joint", "reverse")[i:i+2]
            assert t[after+"_right"] - t[before+"_right"] == t[label+"_gained"] - t[label+"_lost"]
            for key in ("changed", "lost", "gained", "other_wrong"):
                row[label+"_"+key] = t[label+"_"+key]
        yield row


def compute(root):
    def read(name):
        with (root / ("joint-"+name+".csv")).open(newline="") as src:
            return list(csv.DictReader(src))
    cards = read("cards")
    lines = read("queries")
    for salt in range(8):
        for style in ("full", "last"):
            def select(rows):
                return [r for r in rows if int(r["salt"]) == salt and r["style"] == style]
            groups, queries = select(cards), select(lines)
            assert len(groups) == 64 and len(queries) == 72
            for i in range(0, 64, 4):
                assert sorted(int(a) for r in groups[i:i+4] for a in r["actors"].split(".")) == list(range(128))
            cases = questions(queries)
            for group in groups:
                yield from summary(group, cases)


if __name__ == "__main__":
    results = list(compute(Path(sys.argv[1])))
    writer = csv.DictWriter(sys.stdout, fieldnames=results[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(results)
