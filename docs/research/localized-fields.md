# Does a local field alias cover the whole name?

## Protocol before evaluation

The rules alone replaced only the first word of
`Ansprechpartner: jaan viira | state=ok`. They left both words of
`Nombre completo: jaan viira | state=ok` visible. The same content
under `full_name` was completely covered. The starting engine is
`ee883a3`. The two examples are development observations.

Test the [fixed field panel](../../scripts/studies/localized-fields.ts)
on rules and both shipping WebAssembly configurations. Ten labels,
including two English comparisons, share twelve identities per split,
three spelling variants and eight layouts. Labels, layouts and names
are visible to the implementer. Report outcomes by label and layout
and check the second name pool separately. The second pool tests
substitution of identities in known forms. There are no independent
language samples. The Swedish label is generic and the German one can
hold a role.

Compare each proposed change with the immediately preceding engine,
holding raw predictions fixed. Count completely untouched names,
partial names, exact replacements and coverage of the following
`state` key. Check identities and labels in source coordinates.
Reject any loss of marked coverage or new damage outside the marked
ranges on the personal records. Check disabled detectors and disabled
packs separately. Use the same input under multiple salts for tests
of consistency across representations.

The controls include five neighboring technical constructs per label
and five ambiguous messages under the actual label. Report each group
separately. A field in a form can contain a validation error, a status
or a command. Reject new changes to the neighboring constructs. Record
the cost on actual messages even if the corresponding keystroke or
status text would be indistinguishable from a person's name. Include
trials that fail. Do not select vocabulary from the controls.

### Additional paired controls

The first broad candidate covered all names with rules alone and
changed all 50 ambiguous messages. Those messages were isolated lines,
while all positive examples had a second field. Before testing a
narrower candidate, place twelve more messages and the twelve second-pool
names in exactly the same nine layouts per label. Include an isolated
line in both arms. These 1,080 pairs reuse the original-case second-pool
names. Check each arm separately. Report partial damage to a message as
well as a newly changed document. Treat extensions of existing partial
masks and new detections as separate interventions.

### A status after a real first name

A candidate that used the given-name list passed the message controls
with rules alone, yet extended the mask in `Ansprechpartner: Alice disconnected`.
The original controls contained no marked first names. Pair twelve
first names with either a surname or an English action. Keep the first
name marked in both. Cross the ten labels with three unquoted layouts
and three spellings. The resulting 1,080 pairs include the motivating
example. Reject any newly covered action text or newly exposed marked
text, and report how much action text the baseline already masked.

## Results

The [accepted change](../../src/core/detect/fieldValue.ts) distinguishes
two decisions. If a person detector already matched the first word,
Leshy can extend the mask over a plausible name with capitalized first
and last words. Other spellings need a recognized given name and surname
with compatible capitalization. Recovering a missed field requires both
dictionary matches and an active person detector for that label. Leshy
also checks for a metadata line after an empty field.

The [paired results](localized-fields.csv) compare the engine immediately
before the field change (`6113c1d`) with `0dcb17b`. Desktop and demo use
WebAssembly in Node. An incomplete name has at least one uncovered UTF-16
unit, including spaces. Whole misses are a subset with no coverage at all.
Each pool contains 2,880 renderings of just twelve names.

| Pipeline | Development incomplete | Transfer incomplete | Transfer whole misses | Transfer outputs changed |
| -------- | ---------------------: | ------------------: | --------------------: | -----------------------: |
| Rules    |            1,350 → 664 |         1,324 → 716 |             648 → 456 |                      608 |
| Desktop  |               131 → 86 |            182 → 90 |               31 → 22 |                      134 |
| Demo     |              273 → 203 |            138 → 80 |               38 → 26 |                       58 |

Across all five panels, no previously covered marked unit became
visible and no additional unmarked unit was replaced. The earlier
protocol rejected any change to neighboring constructs. We made one
exception. Six outputs per pipeline restored text in the empty-field
controls. Neighbor alarms fell from six to zero with rules and the
demo, and from twelve to eight on desktop. No neighboring construct
acquired a new replacement.

### How much did the dictionaries explain?

After choosing the rule, we grouped names by lookup of their first and
last words after NFC normalization. Five transfer names matched both
lists, three matched only the given-name list and four matched neither.
All nine rescued whole misses on desktop and all twelve in the demo
belonged to the first group. That group accounted for 426 of 608
completed names with rules, 71 of 92 on desktop and 58 of 58 in the
demo. Desktop completed another 21 names from the group matching neither
list. The model, layout and capitalization also vary across these cases.
The counts describe the concentration of repairs. They cannot isolate
the effect of a dictionary entry.

### Why the broad rules failed

The [trial screen](localized-screen.csv) records a selection of development
candidates. They share the same baseline outputs and cached predictions.
Treat these as exploratory results. The extra controls were written in
response to errors, and the second pool of names was visible during
development.

- Treating every supported label like `full_name` (`activate`) covered
  every development name with rules alone. It also replaced text in
  all 1,080 message controls, up from 813.
- Extending an already detected field to the delimiter (`extend`)
  caused zero new message alarms with rules. It masked 2,208 additional
  units in 224 messages that already had replacements.
- Checking the given name or capitalization (`given`) left those
  messages unchanged with rules. A real given name followed by an
  action still passed that check. The capitalization-only alternative
  (`title`) left 960 development names incomplete with rules.
- Accepting a known surname (`surname`) missed fewer names than the
  selected rule. Short phrases such as `on hold` and `red rose` could
  also pass. Requiring both dictionary entries (`both`) narrowed that
  ambiguity. The production version also rejects a capitalized first
  word followed by a lowercase last word in that path. The two versions
  produced identical outputs on these panels. A lowercase phrase such
  as `alice rose` remains ambiguous.

### Measuring the action separately

The original control after each marked first name includes the action,
separator and next field. We rescored the action text alone
(`action/text` in the CSV) after selecting the rule. The replay matched
all stored input, prediction and output digests and the earlier counts.
Each column below counts records among 1,080 action readings. Even a
partial overlap with the action counts.

| Pipeline | Actions touched before | Additional actions with `given` | Additional actions with final rule | Messages touched before and after acceptance |
| -------- | ---------------------: | ------------------------------: | ---------------------------------: | -------------------------------------------: |
| Rules    |                     36 |                             540 |                                  0 |                                          813 |
| Desktop  |                    131 |                             482 |                                  0 |                                          954 |
| Demo     |                     86 |                             504 |                                  0 |                                          844 |

On desktop, 207 records had some damage after the name before the
change. Only 131 had damage to the action. The `given` trial newly
touched the broad control in 446 records, missing 36 newly affected
actions because another part of the same control was already covered.
The accepted rule left every action and message output unchanged. The
message column comes from the separate 1,080 message readings.

### Reproduction

Extract `src/core` and the configuration from both engine revisions
into separate directories under the checkout. Use the current
[paired runner](../../scripts/studies/paired.ts) with local models.

```sh
node scripts/studies/paired.ts wasm localized-transfer "$before" "$after"
```

Repeat with `rules` and `demo-wasm`. The suites for development,
transfer, controls, readings and actions are `localized`,
`localized-transfer`, `localized-controls`, `field-readings` and
`localized-continuations`. Compare the `localized` groups and corpus,
prediction and output digests with the accepted results. The trial
screen records intermediate implementations that were discarded.
