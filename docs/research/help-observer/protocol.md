# Can a diagnostic reveal a name without a two-name shortlist?

December 22 on voidray. Plan fixed after reviewing the selected help
lines and before scoring them. Extend the [earlier observer study](../observer-study.md)
with a dictionary-based sampling rule. These are deliberately enriched
synthetic collisions. Neither real surname frequencies nor a rate of
identifying people can be inferred.

The [sampler](../../../scripts/studies/help-sample.ts) read local help
from 25 tools in the C locale, trimmed and deduplicated printable ASCII
lines of 20 to 120 characters per program, and excluded local home paths.
It found 3,864 such lines. We inspected counts using the base English
dictionary, then included all English locales in the pinned Faker with
generic surnames. Keep title-case ASCII surnames with at least three
letters. Of 1,095 candidates, exactly one distinct candidate occurred
as a case-insensitive ASCII word on each of 219 lines. Select at most
two lines per program and candidate in digest order. Freeze the resulting
[33 lines](messages.json) from 12 tools, 24 tool and word combinations
and nine words. Will and Block account for 21 lines. Some samples are
incomplete lines of prose. The tool list was chosen for convenience.

For each line, use the matching surname and a same-length decoy
from the same dictionary, absent from the message and chosen in digest
order. Use Nina and Oscar, each before and after the line in a separate
quoted full_name field. Run both assignments, both salts from the earlier
study and identical predictions for all replays. Use rules, desktop
GLiNER X-Small, demo Newmean Small and experimental Nym Small locally.
Check full coverage of the original field value separately.

The observer receives the original program line, the exported program
line and the entire surname dictionary. It has no access to the private
field, its replacements or the decoy. Guess the only candidate missing
from the output, otherwise abstain. Count false guesses on nonmatching
inputs. The two-choice observer can additionally guess the decoy when
the word remains. Compare it to the balanced 50% baseline. Primary
endpoint is the difference in guess rates between matching and decoy
inputs for the first observer, desktop default salt. Also report
counts by program and word, and the result excluding Will and Block.
Repeat placements are paired observations.

Keep all proposals fixed and withhold only settled spans touching the
private name at repeat discovery. Check restoration, field coverage
and whether this removes the signal. As a utility control replace the
help line with a genuine surname reference in prose, deduplicate identical
inputs, and measure full coverage and literal agreement of the two
generated surname tokens where both exact ranges are replaced. This
is a targeted intervention requiring known field boundaries. It does
not estimate ownership accuracy or justify turning off propagation.
