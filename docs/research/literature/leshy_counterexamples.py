"""Small executable counterexamples for a literature review. Run with Python 3.10+.

This is an abstract model, independent of Leshy. The four-position universe
has no semantics or labels. Enumeration counts are not incidence estimates.
Only the standard library is needed. No input files or network calls.
"""
from functools import lru_cache
from itertools import combinations

Span = tuple[int, int]
Family = frozenset[Span]


def positions(span: Span) -> frozenset[int]:
    return frozenset(range(*span))


def coverage(spans: Family) -> frozenset[int]:
    return frozenset().union(*map(positions, spans))


def priority(x: Span) -> tuple[int, int]:
    return x[0] - x[1], x[0]  # longest first, then leftmost


def greedy(spans: Family) -> frozenset[int]:
    mask = frozenset()
    for x in sorted(spans, key=priority):
        if not (positions(x) & mask):
            mask |= positions(x)
    return mask


def connected_winner(spans: Family) -> frozenset[int]:
    """Take the highest-priority interval in each overlap component."""
    remaining, kept = set(spans), set()
    while remaining:
        group = {remaining.pop()}
        while True:
            adjacent = {x for x in remaining if positions(x) & coverage(group)}
            if not adjacent:
                break
            group |= adjacent
            remaining -= adjacent
        kept.add(min(group, key=priority))
    return coverage(frozenset(kept))


def powerset(xs):
    xs = sorted(xs)
    for k in range(len(xs) + 1):
        for part in combinations(xs, k):
            yield frozenset(part)


def maximum_length(spans: Family) -> frozenset[int]:
    """Maximize covered length over disjoint subsets, then tie-break by
    the lexicographically earliest sequence of (start, end) intervals.
    """
    valid = (s for s in powerset(spans)
             if len(coverage(s)) == sum(b-a for a, b in s))
    winner = min(valid, key=lambda s: (-len(coverage(s)), sorted(s)))
    return coverage(winner)


def enumerate_insertions(n=4):
    universe = frozenset(combinations(range(n + 1), 2))
    print("Resolver | additions | lost positions in >=1 place | smaller total | strict gain with loss")
    for policy in (coverage, greedy, connected_winner, maximum_length):
        resolve = lru_cache(None)(policy)
        total = lost = smaller = gain_with_loss = 0
        for before in powerset(universe):
            for extra in universe - before:
                after = before | {extra}
                a, b = resolve(before), resolve(after)
                assert a <= coverage(before) and b <= coverage(after)
                total += 1
                lost += bool(a - b)
                smaller += len(b) < len(a)
                gain_with_loss += len(b) > len(a) and bool(a-b)
        assert total == len(universe) * 2 ** (len(universe)-1)
        if policy is coverage:
            assert lost == 0
        if policy is maximum_length:
            assert smaller == 0
        print(policy.__name__, total, lost, smaller, gain_with_loss, sep=" | ")


def examples():
    # An added exact gold prediction defeats an over-wide one.
    gold = frozenset({(0, 5), (15, 20)})
    old = frozenset({(0, 20)})
    new = old | {(0, 5)}
    def resolve_high_priority(spans):
        return coverage(frozenset({(0, 5)})) if (0, 5) in spans else coverage(spans)
    def score(candidates):
        tp = len(candidates & gold)
        mask = resolve_high_priority(candidates)
        return tp / len(candidates), tp / len(gold), sum(positions(s) <= mask for s in gold) / len(gold)
    assert score(old) == (0, 0, 1)
    assert score(new) == (.5, .5, .5)
    print("Candidate precision, recall, final full coverage:", score(old), "->", score(new))

    # Only the second occurrence is sensitive under a role-specific policy.
    # An erroneous candidate at the first occurrence seeds exact-string propagation.
    doc = "service=Jordan\nstatus=ok\nuser=Jordan"
    service, user = ((i, i+6) for i in [doc.index("Jordan"), doc.rindex("Jordan")])
    assert not positions(service) & positions(user)
    for local in (False, True):
        for seed in (False, True):
            spans = ({service} if local else set()) | ({user} if seed else set())
            out = ''.join('*' if i in coverage(spans) else x for i, x in enumerate(doc))
            assert ('user=Jordan' in out) == (not seed)
            assert ('Jordan' in out) == (not local or not seed)
            print("local mask", local, "propagation", seed, "=>", repr(out))

    # Each document has a unique sensitive item and one safe item.
    # Masked safe items do not change document privacy success.
    all_docs = set(range(100))
    before_missed, after_missed = {0, 1, 2, 3}, {3, 4}
    def metrics(misses, fp):
        tp = len(all_docs - misses)
        return tp / (tp + fp), tp / len(all_docs), tp / len(all_docs)
    previous, current = metrics(before_missed, 10), metrics(after_missed, 5)
    assert all(x < y for x, y in zip(previous, current))
    assert after_missed - before_missed == {4}
    assert len(before_missed | after_missed) == 5
    print("Precision, recall, document success:", previous, "->", current)
    print("If the recipient keeps both exports, exposed IDs:", sorted(before_missed | after_missed))


if __name__ == "__main__":
    enumerate_insertions()
    examples()
