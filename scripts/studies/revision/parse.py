"""Reparse the synthetic formatter study with Python's duplicate-preserving decoder."""
import csv
import json
from pathlib import Path
import re
import sys

CONTROL = re.compile(r"\x1b\[(?:K|(?:0|1;35|35;1|32|39)?m)")
ESCAPE = re.compile(r'\\(?:u[0-9a-fA-F]{4}|["\\/bfnrt])')


class ObjectPairs(list):
    pass


def parse(output):
    try:
        pairs = json.loads(CONTROL.sub("", output), object_pairs_hook=ObjectPairs)
    except json.JSONDecodeError:
        return 1, 0, 1
    assert isinstance(pairs, ObjectPairs)
    keys = [key for key, _ in pairs]
    obj = dict(pairs)
    same = (keys == ["level", "message", "retry"] and obj.get("level") == "warn"
            and obj.get("retry") is False and isinstance(obj.get("message"), str))
    return 0, int(len(set(keys)) != len(keys)), int(not same)


def units(text):
    return text.encode("utf-16-le")


def audit(row):
    source, output = row["input"], row["output"]
    original, edited = units(source), units(output)
    a = b = 0
    cuts = set()
    for start, end, left, right in row["edits"]:
        assert original[a:2*start] == edited[b:2*left]
        a, b = 2*end, 2*right
        cuts.update([start, end])
    assert original[a:] == edited[b:]
    broken = sum(any(len(units(source[:m.start()]))//2 < c < len(units(source[:m.end()]))//2
                     for c in cuts) for m in ESCAPE.finditer(source))
    invalid, duplicate, altered = parse(output)
    assert (invalid, altered) == (row["invalid"], row["altered"])
    return {**{k: row[k] for k in ("program", "index", "id", "side", "order", "arm", "damaged")},
            "invalid": invalid, "duplicate": duplicate, "altered": altered, "splitEscapes": broken}


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Enable assertions")
    rows = json.loads((Path(sys.argv[1]) / "consumer.json").read_text(encoding="utf-8"))
    assert len(rows) == 3072
    checks = [audit(row) for row in rows]
    with (Path(sys.argv[2]) / "parse.csv").open("x", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=checks[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(checks)
