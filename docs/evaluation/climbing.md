# Hill climbing the Leshy detection pipeline

For timed sessions with multiple pipelines and cached ensemble experiments,
see [the multi-pipeline guide](race.md).

A single-model campaign tracks one model, a baseline, a maximum number of trials and the
best accepted code so far (the incumbent). The CLI evaluates local changes.
An agent or engineer proposes the changes, reviews trade-offs and restores
rejected edits. Nothing runs on a schedule. The CLI never edits source files,
runs an agent, commits, publishes results or changes the application default.

## Start a session

Use the repository's Node version and `npm ci`. Run `npm run models:fetch` for
GLiNER X-Small, which the release checks also need. For Nym, the existing
`npm run benchmark:v1:fetch` fetches **all** edition 1 models. Skip downloads
when the files are already available. Full evaluations verify the local files
against [the pinned hashes](v1/models.sha256).

`npm run climb -- --help` lists the commands. A smoke check compares live and
replayed predictions on four synthetic development examples without creating
a campaign. Available targets are `gliner-x-small`, `nym-small`, `nym` (Base)
and `rules`. Nym Small uses the [experimental adapter](../../scripts/climb/predict.ts)
with UTF-8 fallback alignment and overlapping windows. Nym Base uses the
[study adapter](../../scripts/benchmark/v1/inference.ts), which can fail
on Unicode, line endings and inputs over 256 tokens.

Check the working tree and keep a recoverable copy of the incumbent
before editing. Start a different campaign for each model or protocol change.
The following example allows up to eight trials. The baseline costs one full
development and validation pass and consumes no trials.

```sh
npm run climb -- smoke nym-small
npm run climb -- start nym-01 nym-small 8
npm run climb -- status nym-01
npm run climb -- inspect nym-01
```

### Prompt for a future agent session

> Follow AGENTS.md and docs/evaluation/climbing.md. Start campaign nym-01
> with nym-small and a budget of eight trials, or resume it if it exists.
> Work autonomously for at most four new trials this session. Stop earlier
> after three consecutive rejections, if you cannot recover the incumbent,
> or if there is no plausible general improvement. Use development failures
> only. Test one hypothesis per trial, add a focused regression test and a
> neighboring case that should survive, and review each diff and score.
> Restore your own rejected edits. Leave only accepted changes in the working
> tree. Do not commit, publish, schedule, change defaults or run finish.
> Report accepted changes, rejected ideas, development and validation deltas,
> remaining risks, trials left and the next hypothesis.

Edit the model, name and limits before using the prompt. The CLI enforces the
campaign trial count. Session length, token usage, stopping after rejections
and weekly reset timing are up to the operator.

## Run one trial

1. Check `status NAME` and `history NAME`. Confirm that the protocol and
   working code match the incumbent. Save a local copy of each file you plan
   to edit, including uncommitted accepted edits and tests. Track new files.
   The journal stores hashes, not a restorable copy of the source.
2. Use `inspect NAME [NUMBER] [FILTER]` to group development failures and
   see up to ten examples. The default is the incumbent. For example,
   `npm run climb -- inspect nym-01 0 whole` filters by issue kind or case ID.
   Compare gold offsets, decoded predictions and final source ranges.
   A null prediction means inference failed. An empty list means the model
   returned no spans.
3. Pick one general explanation. Change detection in `src/core`, the
   [prediction adapter](../../scripts/climb/predict.ts) or the
   [post-inference policy](../../scripts/climb/target.ts). Keep changes
   specific to a model in its adapter or policy. Write tests outside the
   frozen fixtures. Never match fixture strings, seeds or IDs, weaken tests,
   edit the scoring protocol or use validation or final examples for diagnosis.
4. Score the working files with a short hypothesis, for example
   `npm run climb -- trial nym-01 "Test whether context disambiguates speaker labels"`.
   Add `--full` to skip replay when changing any inference dependency that
   the cache fingerprint might miss. Each attempt reserves one trial before
   scoring. A replay followed by a full evaluation still costs one trial.
5. A rejected score is already recorded. For a result in `review`, examine
   all metric changes, complexity, preservation and resource costs. Decline
   unjustified trade-offs with `npm run climb -- reject nym-01 "reason"`.
   For an acceptable result use `npm run climb -- keep nym-01 "reason"`.
   This runs `npm run check`, `npm run test`, `npm run spike` and the
   [release probes](release-audit.md#run-the-regression-checks), then checks
   that the evaluated sources still match. Failed checks leave review pending.
6. After rejection restore only your own trial edits, including tests. Never
   reset the whole checkout. After acceptance preserve the new incumbent
   before another edit. Verify `matchesIncumbent` and review `git diff` in
   either case. The CLI does not manage Git or roll back files.

## What counts as an improvement

The [development generator](../../scripts/climb/data.ts) combines English,
Polish and German debugging examples with clean documents and the existing
release and coverage probes. Variants change case, spacing, surrounding text,
JSON nesting, Unicode normalization and line endings. Long logs repeat a name
across windows. Each occurrence has its own source offsets. The 273 marked
probes check for surviving fragments only. They do not contribute annotated
character counts. Some release reproductions also appear in historical studies.
The [expanded corpus](../../scripts/climb/extended.ts) retains the original
examples and adds 1,440 development documents and 720 validation documents.
It mixes generated names with separate synthetic name lists, varies casing
and normalization, and includes clean technical labels. The generator and
name dictionary still share some vocabulary. Compare results only within
the same campaign. Changing the corpus invalidates previous fingerprints.

Keep the [published benchmark](v1/README.md) frozen and out of the search loop.

The [scorer](../../scripts/climb/score.ts) rejects newly introduced scan
errors, completely exposed occurrences, surviving probe fragments, changed
text outside replacement ranges, invalid offsets, unchanged replacements,
broken JSON, unstable output and blanket replacement of an annotated
document with excess text. It compares individual failures against the
incumbent, so fixing two whole misses cannot excuse a new one. It also
fingerprints every uncovered annotated UTF-16 unit by case ID and source
offset. A trial loses eligibility if it uncovers even one previously
covered unit, including a separator. The comparison reports this count as
`lostUnits`. A partial gap can shrink without moving. Literal reappearance
anywhere in the export remains a separate check. Start a new campaign
after this protocol change. Older journals lack the unit fingerprints.

A rise in
clean documents changed also blocks acceptance, allowing for newly scorable
clean cases after errors are fixed.

Among remaining candidates the first differing count decides, lower first.

1. Scan errors, then integrity or probe violations.
2. Whole exposed occurrences, then identifying characters left visible,
   then documents with identifying text left.
3. Clean documents changed, then source characters replaced outside gold spans.
4. Occurrences without an exact type and boundary match, then all uncovered
   source characters including separators.

Identifying characters are Unicode letters and numbers, excluding standalone
`and`, `und` and `i` in organizations. This is a heuristic. A value with all
its identifying characters visible counts as whole. The scorer also checks
for literal reappearance in output. Offsets, excess and uncovered lengths
use UTF-16 code units. A failed scan gets no credit for covering marked values.
Each successful scan runs twice with the same predictions to check stability.

A trial must strictly improve development and tie or improve validation under
the same rules. Validation uses separate templates and seeds. Only aggregate
results and opaque failure fingerprints go into the journal. Repeated decisions
can still overfit validation. Treat the separation as a working convention,
since the generators live in the same repository.

## Replay, recovery and final evaluation

The local, ignored `.benchmark/climb/NAME/` directory holds the journal,
synthetic development diagnostics and a cache of decoded spans, scores and
failures. Never feed user documents into this workflow or put them in
hypotheses or rationales. The cache excludes document text, generated values
and replacement maps. It contains no logits and cannot recover predictions
below the adapter's cutoff.

The [fingerprints](../../scripts/climb/identity.ts) cover the model, runtime,
protocol files, core code and adapter. The cache key also covers the development
corpus and prediction digest. Compatible edits first replay the incumbent's
predictions. Only a replay improvement proceeds to live inference. A changed
inference fingerprint or `--full` skips replay. Only a live development
improvement proceeds to validation. A replay alone can never be kept.
Elapsed time and process peak RSS are diagnostic. Full runs may include
validation, so compare like workloads and check Electron separately before
shipping. A kept experiment can still have existing failures.

After an interruption, check that no command is running before removing an
empty stale `lock` directory. Inspect `status` and `history`. Reject a
`running` entry with a reason, restore the incumbent and continue with the
remaining budget. A pending `review` can still be accepted if its code matches.
If the protected protocol changed, restore it or start a separate campaign.
The CLI checks source hashes, so review unrelated files and tests separately.

Only when explicitly ready to end the campaign, run
`npm run climb -- finish nym-01` on the incumbent. This closes the journal
before generating the final cases from a fresh seed and records aggregate
counts. An interrupted final evaluation stays closed. Do not retry for a
better result or use final failures to tune this campaign. The final set
estimates residual risk on new synthetic examples. It cannot establish
production safety or replace an independent release evaluation.
