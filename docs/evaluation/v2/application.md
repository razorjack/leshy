# Edition 2 · What changed in the applications?

**The experimental Nym Small worker tied GLiNER X-Small on whole
misses in plain text and changed 58 fewer controls. It still left
more identifying characters visible.** Terminal color moved the
comparison in Nym's favor. Uncolored edit sequences exposed a
different weakness. Keep GLiNER as the desktop default while we
investigate the losses on these specific inputs.

We ran the built Electron 44.12.2 desktop worker, the experimental
Nym worker in the same shell and the built Newmean Small demo in
headless Chromium 153.0.8010.12. All used ONNX Runtime Web 1.27.0
on **shakuras, AMD Ryzen 9 5950X, Linux x64, 64 GB RAM**. Both
Electron processes had cross-origin isolation and six configured
inference threads. The demo used one. All 2,880 panel requests
completed without fallback. We allowed concurrent work and collected
no speed or memory measurements.

## The same incidents in five formats

Each row has 96 positive inputs with 139 clear sensitive mentions and
152 marked technical strings, plus 96 matched controls. Whole means
none of the identifying letters or numbers were covered. Partial
means some remained visible. Alarms count controls with changed text.
Damage counts marked technical strings touched on positive inputs.
These are the [same cases](README.md) as session 1. The five views
are repeated observations of the same incidents.

| Worker           | View                      | Whole | Partial | Full | Exposed characters | Alarms | Damage |
| ---------------- | ------------------------- | ----: | ------: | ---: | -----------------: | -----: | -----: |
| Desktop GLiNER   | Plain                     |     1 |       1 |  137 |                 12 |     62 |     39 |
| Desktop GLiNER   | Whole block colored       |     5 |      92 |   42 |                752 |     62 |     20 |
| Desktop GLiNER   | Individual values colored |    85 |      14 |   40 |               1300 |     50 |     10 |
| Desktop GLiNER   | Early in log              |     4 |       2 |  133 |                 80 |     61 |     36 |
| Desktop GLiNER   | Late in log               |     4 |       2 |  133 |                 80 |     70 |     36 |
| Experimental Nym | Plain                     |     1 |       3 |  135 |                 26 |      4 |      2 |
| Experimental Nym | Whole block colored       |     1 |       3 |  135 |                 26 |      4 |      1 |
| Experimental Nym | Individual values colored |    21 |      23 |   95 |                410 |      1 |      0 |
| Experimental Nym | Early in log              |     4 |       3 |  132 |                 84 |      2 |      0 |
| Experimental Nym | Late in log               |     3 |       7 |  129 |                 95 |      2 |      0 |
| Demo Newmean     | Plain                     |    13 |       5 |  121 |                209 |     24 |      3 |
| Demo Newmean     | Whole block colored       |    14 |       5 |  120 |                226 |     19 |      3 |
| Demo Newmean     | Individual values colored |    66 |      13 |   60 |               1018 |      9 |      0 |
| Demo Newmean     | Early in log              |    19 |       2 |  118 |                276 |     21 |      9 |
| Demo Newmean     | Late in log               |    23 |       5 |  111 |                358 |      9 |      7 |

### Which errors changed?

- On **plain text**, both desktop workers completely missed the same
  organization in `b30`. Both partially covered the organization in
  `b32`. Nym additionally left part of the organization in `b09` and
  part of the address in `c09` exposed. Each of those two errors
  exposed seven additional characters. Both workers fully covered all 65 clear personal names.
  Of the 96 controls, 59 changed only under GLiNER, one only under
  Nym and three under both.
- With **whole-block color**, Nym retained exactly the same clear
  coverage at every position as on plain text. Its four alarms moved
  by one control in each direction. GLiNER had the same 62 alarms
  in total as on plain text, but nine disappeared and nine appeared.
  Moving from GLiNER to Nym recovered five completely missed mentions
  and introduced one. The net difference conceals that loss.
- With **individual highlighting**, Nym recovered 69 of GLiNER's
  whole misses but introduced five, including three people. Nym
  missed 14 personal names entirely and partially covered another 15. GLiNER missed 53 and partially covered seven. Both workers
  preserved the sequence of style commands on every input. This
  diagnostic deliberately highlights annotation boundaries, including
  technical values. It cannot estimate the prevalence of such failures.
- **Log position** affected the trade-off even without color. Early
  placement produced four whole misses on each desktop worker.
  Two were unique to each worker. Late placement produced fewer
  whole misses for Nym, yet more positive documents with some exposure
  (10 versus five). The demo's increase from 13 to 23 whole misses
  between plain and late came with 13 new misses and three recoveries.

Following [each original mention](application-stability.csv) across
plain text and both log positions, GLiNER fully covered 133 of 139
in every view, Nym 129 and the demo 106. Adding both colored views
changed these counts to 40, 93 and 58. This exploratory measure
asks whether each mention stays protected across presentations.
The choice of formats changes which worker leads. We have no
observational estimate of how often users paste each format.

### Where adapter results transferred

The [historical Nym Small adapter](README.md) could not align any of
the 384 colored inputs. The experimental worker completed all of them.
On plain text it recovered 17 identifying positions on one incident
and lost none relative to that adapter. One whole miss remained.
The worker uses a different tokenizer alignment implementation,
windowing and selection policy. This comparison cannot assign the gain
to a single change.

Desktop GLiNER matched the session 1 WebAssembly adapter on every
clear position in plain text. Five positive outputs and 12 control
outputs still differed. The demo matched the native Newmean Small
adapter on every plain output, then differed on two positive outputs
with individual highlighting. Matching plain output on one panel
does not establish equivalence across formats.

### Repetition, edits and review

The plain panel had 12 repeated-reference groups. GLiNER had 11
eligible groups, Nym ten and the demo eight. Every eligible group
had a consistent replacement. In the early log view Nym gave the
same name in `a21` two different replacements despite covering both
exactly. One of nine eligible groups failed. A focused replay
reproduced both output hashes. Both occurrences had type `person` on
plain text. In the early log the first was `org` and the second
`person`. These are final replacement types. We cannot locate the
type change within the pipeline from worker results alone.

In the highlighted version of `a24`, Nym missed one occurrence
and partially covered the other.
The literal name survives somewhere in the document for both marks.
This explains Nym's 22 literal matches against 21 whole misses.

The separate [edit challenge](../../research/edition2/application.md#interaction-checks)
has 96 sequences of six requests with 16 reused accented names.
The counts below refer to the central name on each request. The
original and undo each contribute a row per sequence. Changes are
relative to the original within each sequence.

| Worker           | Whole | Partial | Full | Coverage changed | Mapping changed |
| ---------------- | ----: | ------: | ---: | ---------------: | --------------: |
| Desktop GLiNER   |     0 |       0 |  576 |                0 |              20 |
| Experimental Nym |    36 |     123 |  417 |               11 |              36 |
| Demo Newmean     |    63 |      12 |  501 |               20 |              20 |

A mapping change can affect the range, type or replacement text.
Each worker reproduced all 96 original results after undo. Clearing
the cache before every request changed zero of 576 complete responses
per worker. The demo lacks a model window cache. Nym had six whole
misses in every revision group with no transitions into or out of a
whole miss. These are repeated failures on six sequences. The demo produced seven transitions into a whole miss and four
recoveries. A new revision can lose protection even when clearing
the cache makes no difference.

All three workers passed the separate 17,430-unit log, repeated email,
salt, Keep and rules-only checks. In one supersession test per worker,
only the latest request returned a result. Both shipping interfaces
passed text and table Keep, restore, forced redaction and clear. With
weights withheld, both required review before enabling Copy and Save
and required review again after an edit.

## Evidence and next decision

- [Methods and reproduction](../../research/edition2/application.md)
  and [verified score archive](application.json.gz)
- [Complete scores](application.csv), [paired changes](application-pairs.csv),
  [adapter comparisons](application-adapters.csv) and [stability](application-stability.csv)
- [Quiet performance plan](../../research/edition2/quiet.md) prepared
  separately for Ryzen. No timing job has started.

Do not switch the default on alarm counts alone. Check Nym's new
exposures on fresh uncolored logs and repeated names. If we tune on this panel,
verify the fix on new layouts reserved for that purpose.
Keep color-related failures visible when reporting the current desktop
worker. Neither pipeline reliably protects individually highlighted names.
