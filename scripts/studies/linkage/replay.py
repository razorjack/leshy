"""Reconstruct the first salt's shipping trials from synthetic text and numeric ranges alone."""
import csv
import hashlib
import json
import sys
import unicodedata
from collections import defaultdict
from itertools import product
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[2] / "docs" / "research" / "linkage"
SALT = "linkage-25-dec-0"
SIDES = ("desktop", "demo")
STYLES = ("full", "surname", "shared", "twins")


def normalize(value):
    return unicodedata.normalize("NFC", value).lower()


def units(text):
    return len(text.encode("utf-16-le")) // 2


def check_edits(source, result):
    original = source.encode("utf-16-le")
    release = result["output"].encode("utf-16-le")
    left = right = 0
    for start, end, a, b in result["edits"]:
        assert left <= start < end <= len(original) // 2
        assert right <= a < b <= len(release) // 2
        assert original[2*left:2*start] == release[2*right:2*a]
        left, right = end, b
    assert original[2*left:] == release[2*right:]


def read_inputs():
    batches = defaultdict(list)
    index = {}
    with (DATA / "primary.jsonl").open(encoding="utf-8") as src:
        for line in src:
            r = json.loads(line)
            key = r["salt"], r["input"]
            assert key not in index
            index[key] = r
            for side in SIDES:
                check_edits(r["input"], r[side])
            batches[r["family"]].append(dict(input=r["input"], overrides=dict(salt=r["salt"]), forget=True))
    assert len(index) == 1944
    for root in (DATA, DATA / "demo"):
        receipts = json.loads((root / "worker.json").read_text(encoding="utf-8"))
        for r in receipts:
            if r["salt"] != SALT:
                continue
            items = batches[r["family"]]
            assert len(items) == r["count"] == 648
            data = json.dumps(items, ensure_ascii=False, separators=(",", ":")).encode()
            assert hashlib.sha256(data).hexdigest() == r["inputs"]
    return index


def field(lines, template, i):
    before, after = template.split("@@")
    if not lines or not lines[i].startswith(before) or not lines[i].endswith(after):
        return ""
    value = normalize(lines[i][len(before):len(lines[i])-len(after)].strip())
    return "" if value == "[person]" else value


def coverage(start, name, edits):
    marked = set()
    for a, b, _, _ in edits:
        marked.update(range(a, b))
    hits = set()
    for char in name:
        end = start + units(char)
        if char.isalnum():
            hits.add(all(i in marked for i in range(start, end)))
        start = end
    assert hits
    return "p" if len(hits) == 2 else str(int(hits.pop()))


def surrounding(result, line, end, left, right):
    # Project the two retained source pieces independently onto the release.
    for a, b, _, _ in result["edits"]:
        if a < line < b or a < end < b:
            return None
        if a < right and b > left:
            left, right = min(a, left), max(b, right)

    def project(pos):
        return pos + sum((y-x)-(b-a) for a, b, x, y in result["edits"] if b <= pos)

    output = result["output"].encode("utf-16-le")
    return [output[2*project(a):2*project(b)].decode("utf-16-le") for a, b in ((line, left), (right, end))]


def render(index, side, scope, fields):
    lines = [pattern.replace("@@", name) for pattern, name in fields]
    result = index[SALT + scope, "\n".join(lines)][side]
    output = result["output"].split("\n")
    valid = output if len(output) == len(lines) else []
    values, states, literal, lost, context = [], "", "", "", []
    for i, (pattern, name) in enumerate(fields):
        value = field(valid, pattern, i)
        values.append(value)
        begin = sum(units(s) + 1 for s in lines[:i])
        start = begin + units(pattern.split("@@")[0])
        context.append(surrounding(result, begin, begin+units(lines[i]), start, start+units(name)))
        states += coverage(start, name, result["edits"])
        literal += str(int(value == normalize(name)))
        lost += str(int(not value))
    return values, states, literal, lost, valid, context if valid else []


def gram_set(line):
    tokens = "".join(c if unicodedata.category(c)[0] in "LMN" else " " for c in normalize(line)).split()
    return set(zip(tokens, tokens[1:]))


def grade(first, second, truth):
    if first == second:
        return "-"
    choice = 0 if first else 1
    if truth == 2:
        return str(choice)
    return "c" if choice == truth else "w"


def readers(actions, reply, truth):
    if not actions or not reply:
        return "-", "-", "0"
    if None in actions[:2] or reply[0] is None:
        return "?", "?", "?"

    def pairs(line):
        if isinstance(line, str):
            return gram_set(line)
        return gram_set(line[0]) | gram_set(line[1])

    x, y = [pairs(line) & pairs(reply[0]) for line in actions[:2]]
    return (grade(bool(x), bool(y), truth), grade(bool(x-y), bool(y-x), truth),
            str(int(bool(x) and bool(y))))


def replay(index, layout, side, style, policy, order, fail, reply):
    first, second, stranger = layout["names"]
    if style == "shared":
        second = second.split()[0] + " " + first.split()[-1]
    if style == "twins":
        second = first
    people = (second, first) if order else (first, second)
    short = style in ("surname", "shared")

    def ref(name):
        return name.split()[-1] if short and name else name

    def anchor(name):
        return render(index, side, "" if policy == "persistent" else "/roster", [(layout["anchor"], name)])

    a, d = anchor(people[fail]), anchor(stranger)
    b = render(index, side, "", [(layout["first"], people[0]), (layout["second"], people[1]),
                                (layout["failed"], ref(people[fail]))])
    sender = stranger if reply == 2 else people[reply]
    c = render(index, side, "/follow" if policy == "document" else "",
               [(layout["follow"], ref(sender))])
    x, y, error = b[0]
    author = c[0][0]

    def linked(name):
        return str(int(bool(error) and error == ref(name)))

    def action(value, truth):
        if not (x and y and value):
            return "-"
        return grade(ref(x) == value, ref(y) == value, truth)

    fields = {name: "".join(row[i] for row in (a, d, b, c))
              for i, name in enumerate(("coverage", "literal", "lost"), 1)}
    fields.update(match=linked(a[0][0]), decoy=linked(d[0][0]), bridge=str(int(bool(error) and error == author)),
                  within=action(error, fail), across=action(author, reply))
    controls = readers(b[5], c[5], reply)[:2] if b[5] and c[5] else ("?", "?")
    return fields, readers(b[4], c[4], reply) + controls


def csv_rows(file):
    with file.open(newline="", encoding="utf-8") as src:
        for r in csv.DictReader(src):
            if r["salt"] == "0":
                yield r


def check_outsiders(layouts, index):
    replies = json.loads((DATA / "demo" / "outsider-replies.json").read_text(encoding="utf-8"))
    assert len(replies) == 144
    for row in replies:
        key = SALT, row["input"]
        assert key not in index
        index[key] = row
        for side in SIDES:
            check_edits(row["input"], row[side])
    total = 0
    for row in csv_rows(DATA / "demo" / "outsiders.csv"):
        for side in SIDES:
            fields, alternate = replay(index, layouts[row["layout"]], side, row["style"], "persistent",
                                       int(row["order"]), int(row["fail"]), 2)
            assert fields["coverage"][2:4] + fields["coverage"][5] == row[side][:2] + row[side][-1]
            for name, result in zip(("Template", "Search", "Distinct", "Context", "Blank"),
                                    (fields["across"], *alternate[:2], *alternate[3:]), strict=True):
                assert row[side+name][-1] == result
            total += 1
    assert total == 1152
    print("Replayed all 1,152 primary decoy decisions per reader")


def check():
    index = read_inputs()
    layouts = {item["id"]: item for family in ("handoff", "dispatch", "multilingual")
               for item in json.loads((HERE / (family + ".json")).read_text(encoding="utf-8"))}
    assert len(layouts) == 72
    bigrams = {(r["family"], r["style"], r["policy"]): r for r in csv_rows(DATA / "demo" / "bigrams.csv")}
    for side, root in zip(SIDES, (DATA, DATA / "demo")):
        checked = set()
        for row in csv_rows(root / "trials.csv"):
            if row["source"] != "worker":
                continue
            key = row["layout"], row["format"], row["policy"]
            layout, style, policy = key
            assert key not in checked and style in STYLES and policy in ("persistent", "incident", "document")
            checked.add(key)
            for i, crossing in enumerate(product(range(2), repeat=3)):
                fields, alternate = replay(index, layouts[layout], side, style, policy, *crossing)
                for name, value in fields.items():
                    assert value == row[name][i*len(value):(i+1)*len(value)], (key, side, i, name)
                if style in ("full", "surname") and policy != "incident":
                    for method, answer in zip(("Search", "Distinct", "Ties", "Context", "Blank"), alternate, strict=True):
                        assert answer == bigrams[key][side+method][i], (key, side, i, method)
        assert len(checked) == 72 * 4 * 3 and len(bigrams) == 72 * 2 * 2
    check_outsiders(layouts, index)
    print("Replayed 13,824 primary worker trials and 4,608 alternate-reader trials from release text")


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run with Python assertions enabled")
    check()
