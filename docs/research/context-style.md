# What happens if a color command no longer counts as syntax?

The [earlier isolated probe](desktop-transfer.md#a-control-for-the-style-bracket)
held a model prediction fixed and broke the opening bracket of a
color command. A full-pipeline replay on December 21 instead changed
only the punctuation check in a disposable copy. It ignores complete
SGR commands inside a prediction when testing for delimiters. All
literal brackets, malformed escapes and other checks still apply.

We compared this change on raw predictions and predictions from the
corresponding unstyled documents mapped back to source offsets.
The [results](context-style.csv) use `relaxed` for the punctuation
change on raw predictions and `both` for the same change after
projection. The `projected` baseline already uses visible model input.
We replayed both prior independent panels from their Electron traces.
Every raw record had to reproduce. Shift and incidents use saved native
predictions. Only paired styled documents are included. The colored
Node inspection layout lacks an exact plain counterpart and is omitted.

| GLiNER panel | Documents | Raw recovered / new whole | Projected recovered / new whole | New alarms after projection and punctuation change versus raw |
| ------------ | --------: | ------------------------: | ------------------------------: | ------------------------------------------------------------: |
| Shift        |     4,608 |                    53 / 0 |                       1,140 / 0 |                                                           534 |
| Incidents    |       384 |                     6 / 0 |                           0 / 0 |                                                            67 |
| December 20  |     1,152 |                     3 / 0 |                          63 / 1 |                                                            77 |
| December 21  |     1,152 |                     1 / 1 |                          12 / 0 |                                                            96 |

With raw Nym predictions the punctuation change recovered no whole
misses. With projected Nym predictions it recovered 17 and 27 on the
two prior independent panels respectively. A filter that barely
affects raw proposals can matter after another component changes.
The shift suite splits some names into two annotations. Its 1,140
recoveries after projection correspond to 570 newly safe documents.

On December 21 GLiNER's raw whole count stayed at 258 while the
punctuation change traded one whole miss for another and lost 18
marked units. Together the two changes reduced whole misses to 17
but introduced four new ones, 96 new alarms and eight changes to
mappings at identical boundaries. We rejected both changes.

## Narrower proposal frozen before the painted panel

Keep the original GLiNER predictions. When a person proposal starts
on the bracket immediately following ESC and ends exactly after the
first word, try a separate two-word prediction bounded by complete
style commands. Require the existing known-person check and reject
attached identifiers. Compare with two broader controls that require
only a name shape or the existing personal-name check. The narrow
proposal is the candidate. A new alarm, loss of a marked position,
extra unmarked damage, invalid output or unexplained mapping change
rules it out. Keep the two opened panels for regression.

The new [fixtures](../../scripts/studies/painted.ts) use Node's
`styleText` with a single or nested color, an explicit indexed
color and literal bracket controls. They pair people with technical
labels, including labels that begin with given names. These are
same-author stress tests. Evaluate the unchanged worker trace first.

## Reproduction

Run [context-style.ts](../../scripts/studies/context-style.ts) with the
suite name followed by the paired native batch directory for `shift`
and `incidents`, or the GLiNER and Nym trace files for `independent`
and `sealed`. See [desktop reproduction](desktop-transfer.md#repeating-the-trace)
and the [sealed protocol](sealed-protocol.md#reproduction). Use
[style-name-study.ts](../../scripts/studies/style-name-study.ts) for
the narrow candidate with the same suite and batch directory or just
the GLiNER trace. Use the same Electron command with suite `painted`
and model `gliner-trace`. All results concern accuracy under shared load.

## The known given name check did not transfer

Reject the narrow proposal. The [paired results](style-name.csv)
show why a regression panel with no triggered examples has limited
value. All counts below use the frozen `known` mode. A touched input
gets an extra proposal. The resolver can still discard it.

| Suite       | Inputs | Touched | Changed results | Recovered whole | Newly safe | New alarms | Extra visible units damaged |
| ----------- | -----: | ------: | --------------: | --------------: | ---------: | ---------: | --------------------------: |
| Shift       |  5,760 |     231 |             231 |             231 |        231 |          0 |                           0 |
| Incidents   |  2,304 |      58 |              50 |              53 |          6 |          0 |                           0 |
| December 20 |  1,728 |       0 |               0 |               0 |          0 |          0 |                           0 |
| December 21 |  1,728 |       0 |               0 |               0 |          0 |          0 |                           0 |
| Painted     |  3,072 |     350 |             280 |             180 |        180 |         82 |                       1,281 |

The 180 recoveries involve ten names. The 82 new alarms involve
eight technical labels. A recognized first name can also begin a
product or color name. Both broader variants recovered 264 whole
misses at the cost of 116 new alarms. No variant lost a marked unit
or changed the pseudonym of a retained range on this panel. The
literal brackets lack the required ESC and cannot trigger the rule.
The native engine replay reproduced all 3,072 original Electron
records. A separate uninstrumented GLiNER worker agreed on every
record as well. This isolates an intervention on the proposals after
inference. It does not repair how the model tokenizes its input.
