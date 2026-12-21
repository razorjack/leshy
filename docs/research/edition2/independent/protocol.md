# Edition 2 independent incidents · Session 1 protocol

## Freeze and scope

Freeze these decisions before opening any author file. Freeze the
executable analysis, synthetic fixture source, byte hashes, annotation
manifest, asset manifest and worker identity before scoring. Reject
invalid material before inference and log any corrections. A failed
job can be repeated identically. A scoring or harness defect requires
a recorded amendment. Never tune on these inputs.

Three isolated authors receive only a common [brief](brief.txt) and
assigned letters and quotas. All use the same model family. Each writes
one incident per language and family plus eight rotating assignments.
For family numbers one through eight the extra languages cycle en, de,
pl for a, de, pl, en for b and pl, en, de for c. Expect 96 independently
written positive/control pairs in 24 cells. The design is blind to
these authors' texts during protocol design. It does not sample users,
independent labs or unrelated model families.

Use the engine and original adapters at `6340984`, the worker source
hash from the [historical run](../bridge.json), the
[verified files](../../../evaluation/v1/models.sha256) and the original
[600-case cutoffs](../../../evaluation/v1/runtime.csv). Apply the same
score-filtered proposals to the current resolver once per request.
Rules alone supply no proposals. No alternate encodings, coordinate
patches, tuned Nym, changing thresholds or fallback. Run on shakuras,
AMD Ryzen 9 5950X, Linux x64, Node 24.18.0, native ONNX Runtime 1.27.0
(two intra-op, one inter-op), shared load. Repeat both GLiNER variants,
BalticML and Multilang under ONNX Runtime Web 1.27.0 in Node with one
WebAssembly thread. These are adapter tests. Desktop and demo workers
and quiet performance measurements belong to session 2.

## Inputs and denominators

The primary comparison uses plain standalone text. Secondary comparisons
use ANSI color around the entire document or separately around each
marked value, including technical marks. The second version gives away
boundaries. On plain inputs alone, insert each document near the start
or end of a deterministic log exceeding 250 words after repeated-line
compression. Require at least two GLiNER windows. Run these two long
views only with rules and the GLiNER models. Other adapters reject
inputs beyond one 256-token window. List these exclusions as structural.
BalticML, Multilang and Privacy Filter have no organization class.
Multilang and Multi PII do not list Polish. Retain these as integration
challenges with separate role and language counts.

Count every scheduled input, including alignment failures and window
limits. Unexpected runtime or scoring exceptions stop the job. No
failure can count as a clean success. Report per-track available
results, failures by side and family, and bounds on whole misses
assuming failed positives miss none or all of their clear marks.
For each view also report a common subset requiring both sides to
succeed on every scheduled track. If empty, no joint comparison.
Pairwise contrasts require both sides on both tracks or renderings.
Report denominators. Do not rank incomplete runs by success-only scores.

## Endpoints

- Primary endpoints are whole misses among unambiguous sensitive
  occurrences and controls with any literal output change. Keep them
  separate. Each labeled occurrence counts, including repeats. For
  each Unicode letter or number require every UTF-16 unit covered by
  the union of source spans, independent of predicted type. Zero
  covered means whole miss, all covered means full, otherwise partial.
  Report surviving units of analysis as letter/number counts. Compare
  model proposals with final replacements in a three by three table.
  Count gains and losses at matching positions in both directions.
- Count positives with any clear exposed letter or number. Count
  exact, case-sensitive original strings found anywhere in final
  output after stripping the inserted color codes. This can include
  other occurrences or accidental matches. Show ambiguous mentions
  separately. Report intersections with marked technical strings on
  positives and controls, plus all unmarked UTF-16 units replaced
  on positives, excluding all sensitive spans and inserted styling.
  For repeated identical clear references within a group, compare fake
  strings only when every occurrence has one exact replacement.
  Report how many groups were eligible and how many disagreed.
- Split primary totals by language, family and role. Compare plain
  with each other rendering, native with WebAssembly on the same
  adapter, and native GLiNER X-Small with native Nym Small on plain
  text. Record incidents with only gained, only lost, both or neither
  changed identifying positions. Compare whole misses and changed
  controls separately. Never pool renderings into independent cases.
- Estimate uncertainty on paired differences in per-incident whole-miss
  fractions and control change rates. Use 2,000 deterministic bootstrap
  draws of complete pairs with replacement within each observed
  language by family cell, holding its eligible count fixed. Show
  central 95% percentile ranges and extrema when omitting one author
  or family at a time. These describe sensitivity to the synthetic
  mix. No population inference or significance tests.

Transfer only reviewed synthetic fixture source and analysis code to
the requested machine. Keep per-input data and predictions local to
the run. Return aggregate evidence with checksums. No publication.
