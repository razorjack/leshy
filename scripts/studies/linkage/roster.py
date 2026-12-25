"""Average exact-match decisions across directories with and without the true actor."""
import csv
import sys
from collections import Counter, defaultdict
from functools import lru_cache
from itertools import combinations, product
from math import comb
from pathlib import Path


@lru_cache(None)
def votes(n, k, own, others, unreadable):
    """Integer counts for a readable query. Each denominator is a conditional draw."""
    different = n - 1 - others - unreadable
    inside = comb(n - 1, k - 1)
    outside = comb(n - 1, k)
    right = comb(different, k - 1) if own == "same" else 0
    wrong = others * comb(different, k - 2) if k > 1 and own == "other" else 0
    false = others * comb(different, k - 1)
    return right, wrong, inside - right - wrong, false, outside - false


def check():
    for cards in product(("x", "y", "-"), repeat=5):
        own = {"x": "same", "y": "other", "-": "missing"}[cards[0]]
        for k in range(1, len(cards)):
            counts = [0] * 5
            for roster in combinations(range(len(cards)), k):
                matches = [i for i in roster if cards[i] == "x"]
                answer = len(matches) == 1 and all(cards[i] != "-" for i in roster)
                if 0 in roster:
                    index = (0 if matches == [0] else 1) if answer else 2
                else:
                    index = 3 if answer else 4
                counts[index] += 1
            assert tuple(counts) == votes(5, k, own, cards[1:].count("x"), cards[1:].count("-"))


def fields(row, reader="displays"):
    values = row[reader].split(".")
    assert len(row["states"]) == len(values) == 128
    return list(zip(row["states"], values))


def count(cards, queries, pool, allowed, reader):
    matching = defaultdict(set)
    for i in pool:
        matching[cards[i][1]].add(i)
    pairs = set()
    states = Counter()
    layouts = 0
    for query in queries:
        eligible = False
        for i in pool:
            state, value = query[i]
            if state not in allowed:
                continue
            eligible = True
            if value == "-" and reader == "displays":
                states[None] += 1
                continue
            matches = set()
            if value != "-":
                for token in value.split("+"):
                    matches.update(matching[token])
            others = matches - {i}
            pairs.update((i, j) for j in others)
            own = "missing" if cards[i][1] == "-" else "other"
            if i in matches:
                own = "same"
            states[own, len(others), len(matching["-"] - {i})] += 1
        layouts += eligible
    return states, layouts, pairs


def rates(states, n, k):
    totals = [0] * 5
    inside, outside = comb(n - 1, k - 1), comb(n - 1, k)
    for key, amount in states.items():
        cell = votes(n, k, *key) if key else (0, 0, inside, 0, outside)
        for i, value in enumerate(cell):
            totals[i] += amount * value
    assert sum(totals[:3]) == inside * sum(states.values())
    assert sum(totals[3:]) == outside * sum(states.values())
    return [v / sum(totals[:3] if i < 3 else totals[3:]) for i, v in enumerate(totals)]


def summarize(rows):
    for salt in range(8):
        batch = [r for r in rows if int(r["salt"]) == salt]
        assert len(batch) == 150
        for style, reader in product(("full", "last", "tail"), ("displays", "anywhere", "context")):
            form = "full" if style == "full" else "last"
            queries = [fields(r, reader) for r in batch if r["style"] == form and r["policy"] == "query"]
            arms = {r["policy"]: fields(r) for r in batch if r["style"] == style and r["id"] == "cards"}
            assert len(queries) == 72 and set(arms) == {"persistent", "incident"}
            for subset, allowed in (("all", "01pe"), ("covered", "1e"), ("person", "e")):
                pool = {i for i in range(128) if all(cards[i][0] in allowed for cards in arms.values())}
                n = len(pool)
                for policy, cards in arms.items():
                    states, layouts, pairs = count(cards, queries, pool, allowed, reader)
                    for k in (1, 4, 16, 32, 64):
                        if k >= n or not states:
                            continue
                        right, wrong, skip, false, abstain = rates(states, n, k)
                        result = dict(salt=salt, style=style, reader=reader, subset=subset, policy=policy, k=k,
                                      actors=n, layouts=layouts, queries=sum(states.values()),
                                      unreadable=states[None], unequalPairs=len(pairs),
                                      right=right, wrong=wrong, skip=skip, false=false, abstain=abstain)
                        for prior in (1, 10, 50):
                            attempts = prior * (right + wrong) + (100 - prior) * false
                            result["precision" + str(prior)] = prior * right / attempts if attempts else ""
                        yield result


if __name__ == "__main__":
    check()
    with (Path(sys.argv[1]) / "roster.csv").open(newline="") as src:
        results = list(summarize(list(csv.DictReader(src))))
    writer = csv.DictWriter(sys.stdout, fieldnames=results[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(results)
