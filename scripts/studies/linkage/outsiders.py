"""Pair replies inside each incident and check the two original answers against the first experiment."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path


def rows(root, name):
    with (root / (name + ".csv")).open(newline="", encoding="utf-8") as src:
        yield from csv.DictReader(src)


def observations(root):
    original = {(r["family"], r["style"], r["salt"]): r
                for r in rows(root, "bigrams") if r["policy"] == "persistent"}
    seen = set()
    for r in rows(root, "outsiders"):
        layout = r["layout"]
        family = layout[:-2]
        key = layout, r["style"], r["salt"]
        j = 4*int(r["order"]) + 2*int(r["fail"])
        before = original[key]
        assert (key, j) not in seen and j in range(0, 8, 2)
        seen.add((key, j))
        complete = r["desktop"] == r["demo"] == "11111"
        for side in ("desktop", "demo"):
            fields = r[side]
            assert len(fields) == 5
            for i in range(2):
                assert before[side][3*(j+i):3*(j+i+1)] == fields[:2]+fields[2+i]
            for method in ("Template", "Search", "Distinct"):
                answers = r[side+method]
                assert len(answers) == 3 and set(answers) <= set("-01")
                for i in range(2):
                    grade = "-" if answers[i] == "-" else "cw"[int(answers[i] != str(i))]
                    assert before[side+method][j+i] == grade
                context = {"Search": "Context", "Distinct": "Blank"}.get(method)
                control = r[side+context][2] if context else "?"
                for subset in (("all", "both") if complete else ("all",)):
                    for omit in ("none", "dispatch", "multilingual", "handoff"):
                        if omit == family:
                            continue
                        group = (r["salt"], r["style"], subset, omit, side, method)
                        yield group, layout, answers, control, r[side+"Search"][2]
    assert len(seen) == 72 * 2 * 8 * 4


def report(root):
    counts, included, errors = defaultdict(Counter), defaultdict(set), defaultdict(set)
    for group, layout, answers, control, basic in observations(root):
        c = counts[group]
        included[group].add(layout)
        c["blocks"] += 1
        for i in range(2):
            c["right"] += answers[i] == str(i)
            c["wrong"] += answers[i] == str(1-i)
        if answers[2] == "-":
            continue
        c["false"] += 1
        errors[group].add(layout)
        c["unavailable"] += control == "?"
        c["surviving"] += control == answers[2]
        c["extra"] += basic == "-"
    for group, c in counts.items():
        salt, style, subset, omit, side, method = group
        row = dict(salt=salt, style=style, subset=subset, omit=omit, pipeline=side,
                   method=method, layouts=len(included[group]), affected=len(errors[group]))
        row.update({name: c[name] for name in
                    ("blocks", "right", "wrong", "false", "surviving", "unavailable", "extra")})
        yield row


if __name__ == "__main__":
    data = list(report(Path(sys.argv[1])))
    output = csv.DictWriter(sys.stdout, fieldnames=data[0].keys(), lineterminator="\n")
    output.writeheader()
    output.writerows(data)
