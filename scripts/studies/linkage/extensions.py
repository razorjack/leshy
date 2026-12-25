"""Report each paired comparison without pooling salts."""
import csv
import sys
from collections import defaultdict
from pathlib import Path


def grouped(rows, fields):
    groups = defaultdict(list)
    for row in rows:
        groups[tuple(row[field] for field in fields)].append(row)
    return groups.items()


def paste(rows):
    for (style, salt), cases in grouped(rows, ("style", "salt")):
        assert len(cases) == 576
        for arm, prefix, index in (("appended", "", 1), ("prepended", "reverse_", 2)):
            for mode in ("all", "covered", "readable"):
                selected = [r for r in cases if mode == "all" or
                            (r["coverage"] == "1"*12 and
                             (mode == "covered" or r["readable"] == "111"))]
                total = dict(style=style, salt=salt, arm=arm, subset=mode,
                             n=len(selected), layouts=len({r["id"] for r in selected}))
                for metric in ("lost", "gained", "wholeLost", "wholeGained"):
                    values = [int(r[prefix+metric]) for r in selected]
                    total[metric] = sum(values)
                    total[metric+"Trials"] = sum(bool(v) for v in values)
                for task in ("within", "across"):
                    pairs = [(r[task][0], r[task][index]) for r in selected]
                    total[task+"Before"] = sum(a == "c" for a, _ in pairs)
                    total[task+"After"] = sum(b == "c" for _, b in pairs)
                    total[task+"Lost"] = sum(a == "c" and b != "c" for a, b in pairs)
                    total[task+"Gained"] = sum(a != "c" and b == "c" for a, b in pairs)
                    total[task+"WrongBefore"] = sum(a == "w" for a, _ in pairs)
                    total[task+"WrongAfter"] = sum(b == "w" for _, b in pairs)
                for key in ("same", "different"):
                    pairs = [r["bridge"] for r in selected if
                             (r["fail"] == r["reply"]) == (key == "same")]
                    total[key] = len(pairs)
                    total[key+"Before"] = sum(p[0] == "1" for p in pairs)
                    total[key+"After"] = sum(p[index] == "1" for p in pairs)
                    total[key+"Gained"] = sum(p[0] == "0" and p[index] == "1" for p in pairs)
                    total[key+"Lost"] = sum(p[0] == "1" and p[index] == "0" for p in pairs)
                yield total


def appearance(rows):
    for (style, salt), group in grouped(rows, ("style", "salt")):
        assert len(group) == 216
        for mode in ("all", "covered", "exact"):
            cases = []
            for _, triples in grouped(group, ("layout",)):
                assert len(triples) == 3
                if mode != "all" and any(r["covered"] != "1111" for r in triples):
                    continue
                if mode == "exact" and any(r["parsed"] != "1111" or r["person"] != "1111"
                                           for r in triples):
                    continue
                cases.extend(triples)
            for arm, records in grouped(cases, ("arm",)):
                for i, reader in enumerate(("equality", "dictionary", "words", "uppercase")):
                    pairs = [(r["zero"][i], r["one"][i]) for r in records]
                    correct = sum((a == "0") + (b == "1") for a, b in pairs)
                    wrong = sum((a == "1") + (b == "0") for a, b in pairs)
                    yield dict(style=style, salt=salt, subset=mode, arm=arm[0], reader=reader,
                               layouts=len(records), donors=len({r["donor"] for r in records}),
                               n=2*len(records), correct=correct, wrong=wrong,
                               abstain=2*len(records)-correct-wrong,
                               forced=correct+sum(a == "-" for a, _ in pairs))


def collision(rows):
    for (salt, pool, hit, mode), group in grouped(rows, ("salt", "pool", "hit", "mode")):
        totals = dict(salt=salt, pool=pool, hit=hit, mode=mode, n=len(group))
        for field in ("alone", "eligible", "restored", "privateCovered", "collision", "splice"):
            totals[field] = sum(int(r[field]) for r in group)
        yield totals


def reservation(rows):
    for (salt, pool, hit, upper, arm), group in grouped(rows, ("salt", "pool", "hit", "upper", "arm")):
        totals = dict(salt=salt, pool=pool, hit=hit, upper=upper, arm=arm, n=len(group))
        for field in ("eligible", "restored", "covered", "valid", "duplicate", "changed", "intervention", "stale"):
            totals[field] = sum(int(r[field]) for r in group)
        yield totals


if __name__ == "__main__":
    root = Path(sys.argv[1])
    readout = {"paste": paste, "appearance": appearance, "collisions": collision,
               "reservation": reservation}
    with (root / (sys.argv[2] + ".csv")).open(newline="") as src:
        results = list(readout[sys.argv[2]](csv.DictReader(src)))
    writer = csv.DictWriter(sys.stdout, fieldnames=results[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(results)
