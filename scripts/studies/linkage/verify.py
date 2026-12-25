"""Audit the archived synthetic tables without Node, models, a browser or network access."""
import csv
import json
import subprocess
import sys
from collections import Counter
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
        cmd = [sys.executable, "-B", str(HERE / (script+".py")), str(DATA), *args]
        calculated = subprocess.check_output(cmd)
        assert calculated == (DATA / (name+".csv")).read_bytes(), name
        print(name, "matches regenerated CSV")


def primary():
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
    for receipt in read("order"):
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
    for r in owners:
        a, b, c = r["isolated"]
        d = r["together"][2]
        assert a == b and b != c and c != d
        assert r["together"] == [a, c, d] and r["skipFirst"] == [a, b, c]
        assert r["skipSecond"] == [a, c, c] and r["addFirst"] == [c, d]
        assert r["addSecond"] == [d] and r["placebo"] == [b, c]
    print("Directory changes: +136 right, +137 wrong from one pair, four selected indirect changes")


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run with Python assertions enabled")
    primary()
    collisions()
    order()
    directories()
    reports()
    print("PASS: archived results only. Worker outputs and model inference were not regenerated.")
