"""Move a reader among the 32 fixed directories without pooling them into one list."""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path


def rows(root, name):
    with (root / (name + ".csv")).open(newline="", encoding="utf-8") as src:
        yield from csv.DictReader(src)


def public(root):
    cards = defaultdict(list)
    for r in rows(root, "transfer-cards"):
        labels = cards[int(r["salt"]), r["style"]]
        assert len(labels) == int(r["group"]) * 32
        assert set(r["states"]) == {"e"}
        labels.extend(r["labels"].split(".")[:32])
    assert len(cards) == 16 and all(len(v) == 1024 and "-" not in v for v in cards.values())
    return cards


def choices(encoded, group):
    found = defaultdict(list)
    if encoded != "-":
        actors = list(map(int, encoded.split(".")))
        assert len(actors) == len(set(actors))
        for actor in actors:
            assert 0 <= actor < 1024
            found[(actor // 32 - group) % 32].append(actor)
    return found


def check_original(row, group, labels, found):
    matches = row["matches"].split("+")
    for offset in (0, 1):
        start = ((group + offset) % 32) * 32
        expected = [i for i in range(start, start + 32) if labels[i] in matches]
        assert sorted(found.get(offset, [])) == expected


def queries(root):
    return (r for r in rows(root, "transfer-queries") if r["format"] != "parsed")


def observations(desktop, demo):
    cards = public(desktop)
    assert cards == public(demo)
    seen = set()
    for r, a, b in zip(rows(demo, "rotations"), queries(desktop), queries(demo), strict=True):
        key = ("salt", "style", "group", "actor", "format")
        assert all(r[k] == a[k] == b[k] for k in key)
        seen.add(tuple(r[k] for k in key))
        salt, style, group = int(r["salt"]), r["style"], int(r["group"])
        owner = group * 32 + int(r["actor"])
        both = a["state"] in ("e", "1") and b["state"] in ("e", "1")
        for pipeline, query in (("desktop", a), ("demo", b)):
            for mode in ("", "Other", "Context"):
                labels = cards[(salt + (mode == "Other")) % 8, style]
                found = choices(r[pipeline + mode], group)
                if not mode:
                    check_original(query, group, labels, found)
                if query["state"] not in ("e", "1"):
                    continue
                calls = [(offset, ids[0], labels[owner] == labels[ids[0]])
                         for offset, ids in found.items() if len(ids) == 1]
                for subset in (("own", "both") if both else ("own",)):
                    yield (pipeline, style, mode or "Same", subset), salt, owner, calls
    assert len(seen) == 81920


def report(desktop, demo):
    sizes = Counter()
    counts = defaultdict(Counter)
    pairs = defaultdict(set)
    for key, salt, owner, calls in observations(desktop, demo):
        for s in (salt, "all"):
            sizes[key, s] += 1
            for offset, actor, shared in calls:
                cell = key, s, offset
                counts[cell]["right" if actor == owner else "wrong"] += 1
                if actor != owner:
                    counts[cell]["shared"] += shared
                    pairs[cell].add(tuple(sorted((owner, actor))))
    for (key, salt), n in sizes.items():
        pipeline, style, mode, subset = key
        absent, distinct = Counter(), set()
        for offset in (*range(32), "absent"):
            cell = key, salt, offset
            c, matched = counts[cell], pairs[cell]
            size = n
            if offset == "absent":
                c, matched, size = absent, distinct, 31 * n
            elif offset:
                assert not c["right"]
                absent.update(c)
                distinct.update(matched)
            yield dict(pipeline=pipeline, style=style, mode=mode, subset=subset,
                       salt=salt, offset=offset, n=size, right=c["right"], wrong=c["wrong"],
                       skip=size-c["right"]-c["wrong"], shared=c["shared"], pairs=len(matched))


if __name__ == "__main__":
    data = list(report(*map(Path, sys.argv[1:3])))
    output = csv.DictWriter(sys.stdout, fieldnames=data[0].keys(), lineterminator="\n")
    output.writeheader()
    output.writerows(data)
