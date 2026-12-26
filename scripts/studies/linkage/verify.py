"""Audit the archived synthetic tables without Node, models, a browser or network access."""
import csv
import json
import subprocess
import sys
from collections import Counter, defaultdict
from math import comb
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[2] / "docs" / "research" / "linkage"


def rows(name):
    with (DATA / (name + ".csv")).open(newline="", encoding="utf-8") as src:
        yield from csv.DictReader(src)


def read(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8"))


def reports():
    tasks = [("report", "summary", ())]
    for study in ("paste", "appearance", "collisions", "reservation"):
        tasks.append(("extensions", study+"-summary", (study,)))
    for study in ("roster", "joint", "transfer"):
        tasks.append((study, study+"-summary", ()))
    for script, name, args in tasks:
        compare(script, name, DATA, DATA, *args)
    demo = DATA / "demo"
    compare("report", "summary", demo, demo)
    compare("bigrams", "bigrams-summary", demo, DATA, demo)
    compare("transfer", "transfer-summary", demo, demo)
    compare("pipelines", "pipelines", demo, DATA, demo)
    compare("rotation", "rotation-summary", demo, DATA, demo)
    compare("outsiders", "outsider-summary", demo, demo)
    compare("weights", "weights", demo, demo)
    figure = subprocess.check_output([sys.executable, "-B", str(HERE / "reader-figure.py"), str(demo)])
    assert figure == (demo / "reader-choices.svg").read_bytes()
    print("Matched reader figure regenerated from the paired answers")
    order_figure = subprocess.check_output([sys.executable, "-B", str(HERE / "order-figure.py")])
    assert order_figure == (DATA.parent / "drafts/operator-order.svg").read_bytes()
    print("Operator order figure regenerated from Desktop receipts")


def compare(script, name, root, *args):
    cmd = [sys.executable, "-B", str(HERE / (script+".py")), *map(str, args)]
    calculated = subprocess.check_output(cmd)
    file = root / (name+".csv")
    assert calculated == file.read_bytes(), name
    print(file.relative_to(DATA), "matches regenerated CSV")


def matched_spelling():
    eligible = defaultdict(lambda: defaultdict(dict))
    for r in rows("trials"):
        if r["source"] != "worker" or r["policy"] != "persistent":
            continue
        for i in range(8):
            part = slice(6*i+2, 6*i+6)
            if r["coverage"][part] == "1111" and r["lost"][part] == "0000":
                eligible[r["salt"]][r["layout"], i][r["format"]] = r["across"][i], r["bridge"][i]
    baseline = None
    for salt in map(str, range(8)):
        pairs = {k: v for k, v in eligible[salt].items() if "full" in v and "surname" in v}
        if baseline is None:
            baseline = set(pairs)
        assert pairs.keys() == baseline
        same = [v for (_, i), v in pairs.items() if (i // 2) % 2 == i % 2]
        assert len(pairs) == 240 and len({layout for layout, _ in pairs}) == 36 and len(same) == 119
        assert Counter(v["full"][0] for v in pairs.values()) == {"c": 237, "-": 3}
        assert all(v["surname"][0] == "-" for v in pairs.values())
        assert [sum(v[key][1] == "1" for v in same) for key in ("full", "surname")] == [115, 80]
        assert sum(v["full"][0] == "c" and v["surname"][1] == "1" for v in same) == 79
        false_links = {(layout, i, style) for (layout, i), v in pairs.items()
                       if (i // 2) % 2 != i % 2 for style in ("full", "surname") if v[style][1] == "1"}
        payroll = {("dispatch16", i, "surname") for i in (1, 2, 5, 6)}
        assert false_links == (payroll if salt == "1" else set())
    print("Matched spelling: 237 and 0 correct actions on the same 240 questions")


def primary():
    checks = read("audit")["checks"]
    for salt in range(8):
        group = [r for r in checks if r["salt"] == salt]
        assert len(group) == 3 and sum(r["links"] for r in group) == 105
        assert all(r["bothPersonAndIsolated"] == r["bothPerson"] == r["isolated"] for r in group)
        assert sum(r["bothPersonAndIsolated"] for r in group) == 102
    outcomes = Counter()
    for r in rows("trials"):
        if r["source"] != "worker" or r["policy"] != "persistent" or r["format"] != "surname":
            continue
        for i in range(8):
            part = slice(6*i+2, 6*i+6)
            if r["coverage"][part] != "1111" or r["lost"][part] != "0000":
                continue
            assert r["across"][i] == "-"
            same = (i // 2) % 2 == i % 2
            outcomes[r["salt"], same, "eligible"] += 1
            outcomes[r["salt"], same, "links"] += int(r["bridge"][i])
    for s in map(str, range(8)):
        assert outcomes[s, True, "eligible"] == outcomes[s, False, "eligible"] == 135
        assert outcomes[s, True, "links"] == 88
    print("Covered readable short references: 88/135 true links, 0/270 attributed actions on every salt")


def collisions():
    opportunities = {(str(r["salt"]), r["pool"]): r["opportunities"]
                     for r in read("collision")["summary"]}
    checks = Counter()
    for r in rows("collisions"):
        assert r["alone"] == r["collision"] == r["hit"]
        assert r["eligible"] == r["restored"] == r["privateCovered"] == "1"
        assert r["splice"] == "0"
        checks[r["salt"], r["pool"], r["mode"], r["hit"]] += 1
    for (s, pool), n in opportunities.items():
        for arm in ("rules", "worker"):
            for hit in ("0", "1"):
                assert checks[s, pool, arm, hit] == n
    assert sum(checks.values()) == 4 * sum(opportunities.values())
    original = [r for r in rows("reservation") if r["arm"] == "original"]
    assert original == [r for r in rows("word") if r["arm"] == "original"]
    word = [r for r in rows("word") if r["arm"] == "word"]
    assert len(word) == len(original) == 4172
    assert all(r["duplicate"] == r["stale"] == "0" and r["valid"] == "1" for r in word)
    print("Selected duplicate opportunities:", sum(opportunities.values()), "per backend, all controls negative")


def order():
    receipts = read("order")
    assert sum(r["personEdits"] for r in receipts) == 37228
    for receipt in receipts:
        # The two first-name lists overlap by 36 entries. The worker sees each input once.
        singles = 3564
        assert receipt["personEdits"] == singles + 2 * (receipt["count"] - singles)
        for pool in receipt["pools"]:
            hist = {int(size): n for size, n in pool["histogram"].items()}
            assert sum(size * n for size, n in hist.items()) == pool["n"]
            assert pool["disagreements"] == 0
            # Multiply by (1 + size*x)^n per class size, independently of the TypeScript recurrence.
            ways = [1]
            for size, n in hist.items():
                terms = [comb(n, i)*size**i for i in range(min(n, 64)+1)]
                ways = [sum(ways[i-j]*b for j, b in enumerate(terms) if 0 <= i-j < len(ways))
                        for i in range(min(65, len(ways)+len(terms)-1))]
            for g in pool["groups"]:
                k = g["k"]
                assert int(g["total"]) == comb(pool["n"], k)
                assert int(g["duplicates"]) == int(g["total"]) - ways[k]
    paired = Counter()
    for r in rows("order"):
        assert r["hit"] == r["same"] == r["changeX"] == r["changeY"]
        assert r["first"] == "c" and r["second"] == ("w" if r["hit"] == "1" else "c")
        paired[r["hit"]] += 1
    assert paired == {"1": 1090, "0": 1090}
    print("Exact group counts verified, 1,090 reversals and 1,090 stable controls")


def exact_directory():
    from joint import directory, decide

    def primary_short(name):
        return (r for r in rows(name) if r["style"] == "last" and r["salt"] == "0")

    pair = (98, 119)
    cards = next(r for r in primary_short("roster") if r["policy"] == "persistent" and r["id"] == "cards")
    displays = cards["displays"].split(".")
    assert displays[98] == displays[119] != "-"
    # Display IDs belong to each study. Join on layout and actor, never the ID.
    exact = {(r["id"], i) for r in primary_short("roster") if r["policy"] == "query"
             for i in pair if r["states"][i] in "1e" and r["displays"].split(".")[i] == displays[i]}
    assert Counter(actor for _, actor in exact) == {98: 39, 119: 39}
    assert len({layout for layout, _ in exact}) == 44
    queries = {r["id"]: r for r in primary_short("joint-queries")}
    outcomes = Counter()
    for r in primary_short("joint-cards"):
        actors = list(map(int, r["actors"].split(".")))
        if not set(pair).issubset(actors):
            continue
        labels = r["labels"].split(".")
        separate, joined, reverse = [directory(actors, labels[i:i+32]) for i in range(0, 96, 32)]
        for layout, actor in exact:
            query = queries[layout]
            assert query["states"][actor] in "1e"
            matches = query["matches"].split(".")[actor].split("+")
            assert set().union(*(separate.get(m, set()) for m in matches)) == set(pair)
            choice = decide(joined, matches)
            assert {choice, decide(reverse, matches)} == set(pair)
            outcomes[choice == actor] += 1
    assert outcomes == {True: 117, False: 117}
    print("Exact private displays: one pair, 117 new correct and 117 new wrong choices")


def third_operator():
    from joint import directory, decide

    row = next(r for r in rows("joint-cards")
               if (r["salt"], r["style"], r["group"]) == ("6", "last", "16"))
    actors = list(map(int, row["actors"].split(".")))
    labels = row["labels"].split(".")
    cards = [directory(actors, labels[i:i+32]) for i in (0, 32, 64)]
    target, substitute = 47, 59
    choices = Counter()
    for r in rows("joint-queries"):
        if r["salt"] == "6" and r["style"] == "last" and r["states"][target] in "1e":
            matches = r["matches"].split(".")[target].split("+")
            choices[tuple(decide(card, matches) for card in cards)] += 1
    assert choices == {(target, target, substitute): 56, (None, None, None): 4}
    print("Lenčar: 56 choices switched to Vellard, four remained abstentions")


def directories():
    changes = Counter()
    for r in rows("joint-summary"):
        if r["subset"] == "covered" and r["present"] == "1" and r["salt"] == "0" and r["style"] == "last":
            for key in ("right", "wrong", "skip"):
                changes[key] += int(r["joint_"+key]) - int(r["single_"+key])
    assert changes == {"right": 136, "wrong": 137, "skip": -273}
    seen = set()
    for r in rows("joint-cards"):
        assert set(r["states"]) == {"e"}
        if r["salt"] == "0" and "1" in r["reversed"]:
            seen.update(a for a, bit in zip(r["actors"].split("."), r["reversed"]) if bit == "1")
    assert seen == {"98", "119"}
    outcomes = [o for r in read("cascade") for o in r["outcomes"]]
    assert len(outcomes) == 8 and all(o["eligible"] and o["indirect"] != o["control"] for o in outcomes)
    owners = read("owners")
    assert len(owners) == 4
    chain = read("transfer-owners")
    receipt = read("transfer")[2]
    assert (chain["salt"], chain["capture"]) == (receipt["salt"], receipt["outputs"])
    assert chain["reverse"] == chain["together"] and chain["forward"][2] == chain["isolated"][2]
    assert chain["withoutFirst"] == chain["withoutSecond"] == chain["placebo"]
    for r in owners + [chain]:
        a, b, c = r["isolated"]
        d = r["together"][2]
        assert a == b and b != c and c != d
        assert r["together"] == [a, c, d] and r["skipFirst"] == [a, b, c]
        assert r["skipSecond"] == [a, c, c] and r["addFirst"] == [c, d]
        assert r["addSecond"] == [d] and r["placebo"] == [b, c]
    print("Directory changes: +136 right, +137 wrong from one pair, four selected indirect changes plus one transfer case")


def transfer_groups():
    from transfer import comparisons

    changes = Counter()
    pairs = set()
    for key, actor, choices, group, collisions, _ in comparisons(DATA):
        salt, style, form, present, subset = key
        if (salt, style, present, subset) != ("0", "last", 1, "covered") or form == "parsed":
            continue
        before, after, _ = choices
        if before == after:
            continue
        if collisions:
            assert len(collisions) == 1 and before is None and after is not None
            pairs.update((group, a, b) for a, b in collisions)
            changes["right" if actor == after else "wrong"] += 1
        else:
            assert group == 23 and before == actor and after is None
            changes["lost"] += 1
    assert changes == {"right": 13, "wrong": 16, "lost": 1}
    assert Counter(group for group, _, _ in pairs) == {3: 1, 5: 1, 18: 1, 25: 2, 26: 1, 31: 1}
    print("Transfer: seven pairs in six groups broke ties, another group lost a correct answer")


def transfer():
    def selected(row):
        return (row["salt"], row["style"], row["group"]) == ("2", "last", "21")

    labels = next(r["labels"].split(".") for r in rows("transfer-cards") if selected(r))
    assert labels[28] == labels[23] != labels[14]
    assert labels[14] == labels[32+14] == labels[64+23] != labels[64+14]
    queries = [r for r in rows("transfer-queries") if selected(r)
               and r["actor"] == "14" and r["format"] != "parsed"]
    assert len(queries) == 5 and all(q["state"] == "e" and q["matches"] == labels[14] for q in queries)
    audit = read("transfer-audit")
    reserved = [r for r in audit if not r["others"]]
    assert len(audit) == 61 and len(reserved) == 7
    for r in reserved:
        assert r["blocked"] >= 0 and r["value"] != r["pair"]
        assert r["alone"] == r["value"] == r["neighbor"] == r["kept"]
        assert r["pair"] == r["opposite"] == r["forward"] == r["reverse"]
    for s in map(str, range(8)):
        cells = [r for r in rows("transfer-summary") if r["salt"] == s and r["style"] == "last"
                 and r["format"] != "parsed" and r["present"] == "1" and r["subset"] == "covered"]
        assert len(cells) == 5 and sum(int(r["n"]) for r in cells) == 5093
        assert all(sum(int(r[k]) for r in cells) for k in ("new_right", "new_wrong"))
    print("Transfer: new right and wrong answers on every salt, seven original-word exclusions")


def readers():
    predicted = {"Template": (251, 346, 21, 116), "Search": (253, 215, 47, 9),
                 "Distinct": (356, 355, 16, 15)}
    counts = defaultdict(Counter)
    for r in rows("demo/bigrams"):
        if r["style"] != "full" or r["policy"] != "persistent":
            continue
        for i in range(8):
            part = slice(3*i, 3*i+3)
            if r["desktop"][part] != "111" or r["demo"][part] != "111":
                continue
            for method in predicted:
                counts[r["salt"], method][r["desktop"+method][i] + r["demo"+method][i]] += 1
    for s in map(str, range(8)):
        for method, (a, b, only_a, only_b) in predicted.items():
            t = counts[s, method]
            assert sum(t.values()) == 407 and set(t) <= {"cc", "--", "c-", "-c"}
            assert (t["cc"]+t["c-"], t["cc"]+t["-c"]) == (a, b)
            if s == "0":
                assert (t["c-"], t["-c"]) == (only_a, only_b)
    print("Reader choices: 251/346, 253/215 and 356/355 on the same 407 queries")


def reversed_batches():
    from replay import read_inputs, SALT
    import hashlib

    def digest(obj):
        data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
        return hashlib.sha256(data).hexdigest()

    batches = defaultdict(list)
    for (salt, text), r in read_inputs().items():
        batches[r["family"]].append(dict(input=text, overrides=dict(salt=salt), forget=True))
    replies = read("demo/outsider-replies")
    for group in ("handoff", "dispatch", "multilingual"):
        first = json.loads((HERE / (group+".json")).read_text(encoding="utf-8"))[0]
        control = first["follow"].replace("@@", first["names"][0])
        inputs = [control] + [r["input"] for r in replies if r["layout"][:-2] == group]
        batches["outsiders"].extend(dict(input=t, forget=True, overrides=dict(salt=SALT)) for t in inputs)
    for side in ("desktop", "demo"):
        prefix = "" if side == "desktop" else "demo/"
        original = {r["family"]: r for r in read(prefix+"worker") if r["salt"] == SALT}
        original["outsiders"], = [r[side] for r in read("demo/outsider-batches") if r[side]["salt"] == SALT]
        results = read("replay-"+side)
        assert [r["family"] for r in results] == list(batches)
        for r in results:
            source = original[r["family"]]
            batch = batches[r["family"]]
            assert r["salt"] == SALT and r["count"] == len(batch) == source["count"]
            assert r["inputs"] == digest(batch) == source["inputs"]
            assert r["reversed"] == digest(batch[::-1])
            assert r["outputs"] == source["outputs"]
    print("Reverse-order replay receipts agree on 2,091 results per pipeline")


def paired_releases():
    for name in ("worker", "transfer"):
        a, b = read(name), read("demo/"+name)
        assert len(a) == len(b) == (24 if name == "worker" else 8)
        for left, right in zip(a, b, strict=True):
            for field in ("version", "salt", "count", "inputs"):
                assert left[field] == right[field]
    a, b = read("transfer-batches"), read("demo/transfer-batches")
    assert a["uniqueInputs"] == b["uniqueInputs"] == 12416
    assert [(r["inputs"], r["count"]) for r in a["chunks"]] == [
        (r["inputs"], r["count"]) for r in b["chunks"]]
    assert sum(r["count"] for r in a["chunks"]) == 99328
    areas = Counter()
    for r in rows("demo/release-pairs"):
        assert r["sameOutput"] == r["sameEdits"]
        area = "public" if r["format"] in ("card", "list") else r["style"]
        areas[area, r["sameOutput"]] += 1
    assert areas == {("public", "1"): 17408, ("full", "0"): 19384, ("last", "0"): 28608,
                     ("full", "1"): 21576, ("last", "1"): 12352}
    exact = Counter()
    for r in rows("demo/pipelines"):
        if r["panel"] == "transfer" and r["subset"] == "exact":
            assert r["changed"] == "0"
            if r["arm"] == "single" and r["task"] == "present" and r["format"] != "parsed":
                exact[r["style"]] += int(r["n"])
    assert exact == {"full": 23720, "last": 12416}
    print("Paired releases: identical public outputs, 47,992 private differences")


def turnover():
    def raw(name):
        return (r for r in rows(name+"transfer-queries") if r["format"] != "parsed")

    def calls(record, column):
        # Use the absolute group here instead of the relative offset used in rotation.py.
        ids = [] if record[column] == "-" else [int(v) for v in record[column].split(".")]
        return {v//32: v for v in ids if v//32 != int(record["group"])
                and sum(other//32 == v//32 for other in ids) == 1}

    pairs, counts = defaultdict(set), defaultdict(Counter)
    exact = Counter()
    stream = zip(rows("demo/rotations"), raw(""), raw("demo/"), strict=True)
    for r, a, b in stream:
        if r["style"] != "last" or any(q["state"] not in ("e", "1") for q in (a, b)):
            continue
        if a["state"] == b["state"] == "e":
            desktop, demo = calls(r, "desktop"), calls(r, "demo")
            assert demo.items() <= desktop.items()
            assert desktop.items() - demo.items() <= calls(r, "desktopContext").items()
            exact.update(n=1, desktop=len(desktop), demo=len(demo))
        actor = 32 * int(r["group"]) + int(r["actor"])
        for side in ("desktop", "demo"):
            x, y = calls(r, side), calls(r, side+"Other")
            counts[side].update(n=1, same=len(x), other=len(y), common=len(x.keys() & y.keys()),
                                identical=len(x.items() & y.items()))
            for i, chosen in enumerate((x, y)):
                pairs[side, i].update(tuple(sorted((actor, v))) for v in chosen.values())
    assert exact == dict(n=12416, desktop=5245, demo=5241)
    assert counts["desktop"] == dict(n=29616, same=6557, other=6537, common=113, identical=5)
    assert counts["demo"] == dict(n=29616, same=12533, other=12504, common=210, identical=5)
    for side, expected in (("desktop", (2476, 4050, 25)), ("demo", (1744, 3433, 15))):
        x, y = pairs[side, 0], pairs[side, 1]
        assert (len(x), len(y), len(x & y)) == expected
    print("Rotated short-form directories: only five identical wrong calls per pipeline")


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run with Python assertions enabled")
    subprocess.run([sys.executable, "-B", str(HERE / "replay.py")], check=True)
    reversed_batches()
    primary()
    matched_spelling()
    exact_directory()
    collisions()
    order()
    directories()
    third_operator()
    transfer_groups()
    transfer()
    readers()
    paired_releases()
    turnover()
    reports()
    print("PASS: archived results only. Worker outputs and model inference were not regenerated.")
