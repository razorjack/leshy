"""Pair the two shipping pipelines by original actor, task and condition."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path
from joint import classify, decide
from report import expand
from transfer import lookup


def read(root, name):
    with (root / (name+".csv")).open(newline="", encoding="utf-8") as src:
        yield from csv.DictReader(src)


def summarize(groups):
    for (panel, salt, style, form, arm, task, subset), counts in groups.items():
        row = dict(panel=panel, salt=salt, style=style, format=form, arm=arm, task=task, subset=subset)
        row.update({name: counts[name] for name in (
            "n", "desktop", "demo", "desktopWrong", "demoWrong", "lost", "gained", "changed",
            "desktopOnlyCovered", "demoOnlyCovered", "desktopPartial", "demoPartial",
            "desktopNone", "demoNone", "desktopExact", "demoExact")})
        assert row["desktop"] - row["lost"] + row["gained"] == row["demo"]
        yield row


def add(counts, left, right, changed):
    counts["n"] += 1
    counts["desktop"] += left == "right"
    counts["demo"] += right == "right"
    counts["desktopWrong"] += left == "wrong"
    counts["demoWrong"] += right == "wrong"
    counts["lost"] += left == "right" and right != "right"
    counts["gained"] += left != "right" and right == "right"
    counts["changed"] += changed


def outcome(row, task):
    if task in ("within", "across"):
        return {"c": "right", "w": "wrong", "-": "skip"}[row[task]]
    if task in ("match", "decoy"):
        return ("right" if task == "match" else "wrong") if row[task] == "1" else "skip"
    return ("right" if row["failure"] == row["reply"] else "wrong") if row["bridge"] == "1" else "skip"


def tickets(desktop, demo):
    groups = defaultdict(Counter)
    left = (row for row in read(desktop, "trials") if row["source"] == "worker")
    for a, b in zip(left, read(demo, "trials"), strict=True):
        for key in ("layout", "format", "salt", "policy", "source"):
            assert a[key] == b[key]
        for x, y in zip(expand(a), expand(b), strict=True):
            for task, positions in (("match", "014"), ("decoy", "014"), ("within", "234"),
                                    ("across", "235"), ("bridge", "45")):
                if x["reply"] and task in ("match", "decoy", "within"):
                    continue
                actual = task
                if task == "bridge":
                    actual = "same" if x["failure"] == x["reply"] else "different"
                key = "tickets", x["salt"], x["format"], "line", x["policy"], actual
                first, second = outcome(x, task), outcome(y, task)
                def covered(row):
                    return all(row["coverage"][int(i)] == "1" for i in positions)
                left_ok, right_ok = covered(x), covered(y)
                totals = groups[key+("all",)]
                totals["desktopOnlyCovered"] += left_ok and not right_ok
                totals["demoOnlyCovered"] += right_ok and not left_ok
                add(totals, first, second, first != second)
                if left_ok and right_ok:
                    add(groups[key+("both",)], first, second, first != second)
                if left_ok and right_ok and all(row["lost"][int(i)] == "0" for i in positions for row in (x, y)):
                    add(groups[key+("slots",)], first, second, first != second)
                if task in ("across", "bridge") and all(r["coverage"][2:] == "1111" and r["lost"][2:] == "0000" for r in (x, y)):
                    add(groups[key+("readable",)], first, second, first != second)
    yield from summarize(groups)


def formats(desktop, demo):
    groups = defaultdict(Counter)
    def directories(root):
        return {(r["salt"], r["style"], int(r["group"])): lookup(r) for r in read(root, "transfer-cards")}
    left, right = directories(desktop), directories(demo)
    for a, b in zip(read(desktop, "transfer-queries"), read(demo, "transfer-queries"), strict=True):
        for key in ("salt", "style", "group", "actor", "format"):
            assert a[key] == b[key]
        for present in (1, 0):
            group = (int(a["group"]) + 1 - present) % 32
            key = a["salt"], a["style"], group
            lc, ld = left[key]
            rc, rd = right[key]
            actor = int(a["actor"]) if present else -1
            task = "present" if present else "absent"
            left_ok = lc and a["state"] in "1e"
            right_ok = rc and b["state"] in "1e"
            for j, arm in enumerate(("single", "joint", "reverse")):
                key = "transfer", a["salt"], a["style"], a["format"], arm, task
                def answer(cards, row):
                    return decide(cards, row["matches"].split("+") if row["matches"] != "-" else [])
                x, y = answer(ld[j], a), answer(rd[j], b)
                l, r = classify(actor, x), classify(actor, y)
                totals = groups[key+("all",)]
                add(totals, l, r, x != y)
                for side, row in (("desktop", a), ("demo", b)):
                    totals[side+"Partial"] += row["state"] == "p"
                    totals[side+"None"] += row["state"] == "0"
                    totals[side+"Exact"] += row["state"] == "e"
                totals["desktopOnlyCovered"] += left_ok and not right_ok
                totals["demoOnlyCovered"] += right_ok and not left_ok
                if left_ok and right_ok:
                    add(groups[key+("both",)], l, r, x != y)
                    if a["state"] == b["state"] == "e":
                        add(groups[key+("exact",)], l, r, x != y)
    yield from summarize(groups)


if __name__ == "__main__":
    first, second = map(Path, sys.argv[1:3])
    output = [*tickets(first, second), *formats(first, second)]
    writer = csv.DictWriter(sys.stdout, fieldnames=output[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(output)
