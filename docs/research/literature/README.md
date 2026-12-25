# Related work for the Leshy experiments

Use the [register](evidence.csv) to find a source by topic, the
[review](review.md) to see why it was suggested and the
[BibTeX file](references.bib) to cite the papers discussed below. The
numbers in all three files refer to the same sources.

The supplied GPT Pro review is a working document dated 19 December 2026.
Its 64 entries include papers, manuscripts, software decisions, model cards
and datasets. We checked the source records and the specific connections
below against the linked publications or abstracts. The other annotations
remain leads from the review. Before submission, read the cited passage,
check the version and replace preprints with published versions where
available. The search cannot establish priority.

The [December 21 review register](sources.csv) contains 41 references.
Its letter-prefixed IDs are local to that review. The `prior_register_id`
column links 29 entries to the original register and marks 12 additions
as `NEW`. These are supplied research leads. Check the original passages,
versions and proposed corrections before citing them. The
[article review](../article-review.md) records which experiments could
strengthen each claim.

The [December 22 review register](peer-review-sources.csv) adds 64
records for the [two revised drafts](../revision/README.md), including
overlaps with the other registers. Its A and B identifiers belong only
to this review. Verification status is the reviewer's assessment.
For the revisions we checked the relevant passages or abstracts for
the added citations on imperceptible changes, entity recognition,
terminal styling, jq configuration and human review. Treat the other
entries as leads. The register includes issue reports as well as papers.

The [December 23 final review](final-review-sources.csv) lists 34
sources for the two articles and the proposed consistency study.
The L identifiers, access notes and placement suggestions come from
that review. They include previously listed works. Check the original
sources before making any new claims based on this register.

The [December 25 linkage review](linkage-sources.csv) provides 17
records with review-local IDs. We checked S01, [Stubbs et al.,
section 27.5.1, p. 728](https://groups.csail.mit.edu/medg/ftp/psz-papers/2015%20Stubbs.pdf#page=12).
The authors discuss how a limited pool of replacements can introduce
spurious co-references and ambiguity. The [directory experiment](../linkage/joint.md)
asks what happens when a document resolves a collision locally while
an earlier release still uses the shared name. The other entries and
verification labels are supplied research leads.

## Can removing one harmless prediction expose a different identity?

This is the most useful question to test first. Three mechanisms could
produce superficially similar results.

- **Overlapping candidates.** [01 · edgepii](https://raphaelmansuy.github.io/edgepii/doc-overlap-policy/)
  documents an injected broad span joining disjoint identifiers. Choosing
  one winner for the whole group discarded an identifier. Cite this as a
  software precedent for the mechanism. It gives no frequency estimate.
- **Evidence elsewhere in the document.** [07 · Neamatullah et al.](https://link.springer.com/article/10.1186/1472-6947-8-32)
  describe a second scan using names identified for a patient. A match can
  therefore affect another occurrence. The paper does not establish that
  deleting a single benign prediction exposes a separate identity.
- **A shared rule change.** [09 · Liu et al.](https://www.vldb.org/pvldb/vol3/R52.pdf)
  trace the effects of changing extraction rules, including dictionary
  entries. Changing the dictionary affects every match. Our intervention
  would remove one decoded prediction while leaving the rules and every
  other prediction fixed.

Our [parenthesis example](../observations.md#removing-only-predictions-outside-the-annotations-can-expose-a-name)
shows a local dependency. The parenthesis touches the company span.
The larger study removed all predictions outside the annotations at once.
Neither result establishes the more specific effect above.

For the next test, independently label the candidate's role before seeing
the outcome. Delete it and then restore it. Require the affected identity
to be in a separate field outside the original overlap group. Independently
toggle masking the local occurrence and using it as evidence for repeats.
Check whether the loss persists with propagation disabled. Include matched
unrelated deletions. If two predictions can substitute for each other, test
them together and restore each separately. [10 · Meliou et al.](https://www.vldb.org/pvldb/vol4/p34-meliou.pdf)
give the related concept of contingency sets for database queries.

## What can a recipient infer from the export?

- [14 · Pilán et al.](https://aclanthology.org/2022.cl-4.19/) require coverage
  of all mentions for entity recall in TAB. Track the identities that
  lose protection across revisions alongside totals, adapting the negative
  flips studied by [15 · Xie et al.](https://aclanthology.org/2021.acl-long.515/).
  Report newly exposed and newly protected identities separately, including
  changes inside documents that failed both times.
- [21 · Carrell et al.](https://pubmed.ncbi.nlm.nih.gov/31390016/) tested
  whether a detector could distinguish leaked originals from clinical
  surrogates. Our [Git example](../observations.md#a-technical-phrase-can-give-away-a-replaced-surname)
  asks a different question. Can a reader use predictable technical text
  to infer an original surname even when all marked text changed? Count
  incorrect guesses too.
- [45 · Xu et al.](https://arxiv.org/abs/2611.20389) and
  [46 · Anne et al.](https://arxiv.org/abs/2612.23685) study how preserving
  comparisons affects diagnosis in agent traces. Both are preprints.
  For debugging logs, fix the detection mask, vary the replacements and
  ask whether a reviewer can identify a planted wrong-user join. Score
  diagnostic success separately from inference about the original user.

## Which tests should guide optimization?

- [22 · Luoma and Pyysalo](https://aclanthology.org/2020.coling-main.78/)
  show how context can improve name recognition. Pair useful context with
  irrelevant changes using the behavioral testing approach of
  [25 · Ribeiro et al.](https://aclanthology.org/2020.acl-main.442/).
  For our [suffix study](../observations.md#an-unrelated-name-removed-every-remaining-false-alarm-on-a-service-record),
  match token counts, check truncation and vary the key and value separately.
- [48 · Babl et al.](https://aclanthology.org/2025.findings-acl.504/)
  study entity overlap in supervised NER evaluation.
  [57 · Dwork et al.](https://arxiv.org/abs/1506.02629) study adaptive holdout
  reuse. Our [service study](../service-pairs.md) has a distinct concern.
  The author could see the generator vocabulary and layouts before scoring.
  Freeze the engine before a separate author writes new cases. Cross familiar
  and unfamiliar words with familiar and unfamiliar layouts.
- [54 · Kovács et al.](https://aclanthology.org/2026.groundlm-1.41.pdf)
  already evaluated iterative rule refinement on TAB. To attribute an
  improvement to the optimizer, compare it with scripted search under the
  same data access and evaluation budget. Replay the same proposals under
  different acceptance rules to isolate the effect of scoring.

## Reproduce the abstract examples

From the repository root, run
`python3 -I docs/research/literature/leshy_counterexamples.py` with
Python 3.10 or later. The [supplied script](leshy_counterexamples.py)
uses only the standard library. It has no connection to the app or its
benchmarks.

We reproduced the [enumeration](review.md#how-more-coverage-can-still-lose-data)
on four positions. Of 5,120 additions, maximizing total disjoint length
lost at least one previously covered position 60 times. Total length
never decreased. These counts depend on the constructed intervals and
tie rules. They explain why we compare offsets and cannot estimate how
often a Leshy user would encounter a disclosure.
