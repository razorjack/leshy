# Timed multi-pipeline experiments

Use `npm run race` to compare changes that work on decoded predictions. Use
[the single-model harness](climbing.md) for tokenizer, inference or core changes.
Both commands use the [same score and regression checks](climbing.md#what-counts-as-an-improvement).
The desktop and browser defaults stay unchanged.

The [optional CUDA runner](../research/cuda.md) can compare proposed
settings on synthetic development inputs using the same four tracks.
It keeps GPU predictions separate. Prepare and verify campaigns here
on CPU because small score differences can change threshold decisions.

## Before the session

Use the repository's Node version and local dependencies. Both pinned models
must already be present. See [model setup](climbing.md#start-a-session).
Work on local master. Check the working tree for unrelated edits.

```sh
npm run race -- smoke
npm run race -- history
npm run race -- prepare paired-01
npm run race -- status paired-01
```

Skip preparation if the campaign already exists. Preparation performs both
model passes once, scores four baselines and takes no trials. It runs outside
the session clock. Start a new named campaign if the operating system,
architecture, Node version, shared code, model adapters, weights, evaluation
protocol or corpus changes. The CLI refuses to overwrite a campaign.

The [corpus](../../scripts/race/corpus.ts) contains 6,496 development and
2,505 validation documents. It retains the earlier 4,249 examples, including
273 regression probes, and adds 40 template families in English, German and
Polish. Cases vary names, scripts, letter case, spacing and normalization.
They include nested payloads, long logs, clean technical text and repeated
values. Template variants are correlated. The counts measure performance
on these synthetic inputs and do not estimate real-world prevalence.

## Start and run

```sh
npm run race -- start paired-01 90 8 150
npm run race -- inspect paired-01 0 whole
npm run race -- status paired-01
```

The optional arguments default to 90 minutes total, eight minutes reserved
for verification, and 150 trials across tracks. Start writes absolute times
to disk. A second start during the session fails. After expiry, starting
another session retains leaders, snapshots and history. Check the clock
between edits. The runner checks it between documents and model calls, so
an in-flight operation can finish after the cutoff. The CLI does not schedule
work, interrupt an editor or start an agent.

Each [track](../../scripts/race/tracks/) has its own source file, settings
and leader. Initial IDs are 0 for desktop GLiNER X-Small, 1 for experimental
Nym Small, 2 for the union using Nym's resolver policy and 3 for GLiNER
with Nym fallback when no GLiNER spans meet the trigger. Read the leader ID
from status after each selection.

Change one track file at a time. Keep candidate logic self-contained in that
file. Use the supplied config and span reader, never import another candidate
or read fixtures, files or the network. The reader restores synthetic text
at the original offsets. A pipeline can adjust its resolver configuration,
request either model conditionally, combine spans or apply confidence cutoffs.
GLiNER already applies the shipped detector thresholds. Nym uses the tuned
adapter. Lowering a cutoff cannot recover discarded spans. Each numeric
setting must be declared in the track's defaults and lie in [0, 1].
A trial inherits its leader's selected settings. Override existing values
explicitly on the command line. Add focused tests outside the protected
protocol test for any new behavior.

```sh
npm run race -- trial paired-01 gliner "Check a change to the person resolver"
npm run race -- sweep paired-01 cascade "Vary fallback and secondary confidence" trigger=0,.5,.75 nymFloor=.15,.35
npm run race -- history paired-01
npm run race -- frontier paired-01
```

The sweep enumerates the Cartesian product against one parent. Each distinct
attempt reserves a trial before scoring. Previously scored source and settings
are skipped. A grid larger than the remaining budget is refused up front.
Only strict development improvements reach validation. The scorer blocks
newly uncovered [annotated offsets](climbing.md), new whole misses, errors,
integrity failures and increases in clean false
alarms even when another metric improves. Validation must tie or improve.
Only development failures are available through inspect. Never diagnose
from validation, the independent comparison, published studies or final data.

Use `select NAME ID "reason"` to promote an eligible result provisionally.
This declines the other pending results in that sweep. Use
`reject NAME ID "reason"` for each unwanted pending result or interrupted
attempt. Restore rejected edits manually. Status shows the SHA-256 source
identifier and whether the file matches the leader. Compare the saved
`.benchmark/race/NAME/HASH.txt` with the track file before restoring any
edits. The CLI never writes to the checkout or changes Git history.

The frontier reports baselines and eligible trials, including unselected
alternatives, for which no other such result is at least as good on every
development objective and strictly better on one. It compares scan errors,
violations, whole exposures, visible identifying characters, unsafe documents,
false alarms, excess and estimated inference time. The estimate sums measured
Node inference times for the models the candidate requested for each input.
Replay time measures the first scrub pass separately. Neither measurement
predicts interactive Electron latency. Review quality and code complexity
before selecting a candidate.

## Verification and independent evaluation

Run `npm run race -- verify paired-01` with all four leader files restored and
no pending trials. Allow extra time on slower hardware. Verification runs
check, tests, spike and release probes, verifies the weights, repeats both
model passes over all 9,001 documents, and checks prediction hashes, output
hashes, model usage and scores for every leader. A timeout or mismatch
leaves the campaign unverified. Any new selection requires verification again.
The verification reserve prevents new searches. It does not automatically
launch verification.

Only on explicit instruction, run `npm run race -- finish paired-01` separately
after verification. This one-time operation closes the campaign on disk before
generating 1,536 documents with a fresh seed, 16 separate templates and
independent vocabulary. All leaders receive the same inputs. Only the seed
and aggregate scores are recorded. An interruption leaves the campaign closed.
Tests check generator structure with a fixed test seed and never score those
examples. Repeated validation decisions can overfit, and the repository
contains the generators. This is a procedural separation, not access control.

## Recovery and privacy

The ignored `.benchmark/race/NAME/` holds an atomically replaced ledger,
candidate snapshots, development issue indices and paired predictions with
timings. The cache contains no document text, replacement maps or generated
values. Use synthetic data only, including in hypotheses and rationales.
The history command without a name lists all local race campaigns, including
rejected approaches. Earlier single-model journals remain accessible with
`npm run climb -- history NAME`. If a command dies, confirm it stopped before
removing the empty lock directory. Reject its running entry and review the
saved leader before continuing.

## Prompt for a future session

> Follow AGENTS.md and docs/evaluation/race.md. Use paired-01 on master.
> Check history and status first. Start one 90-minute session with an
> eight-minute verification reserve and at most 150 trials. Resume an
> active clock without extending it. Improve whole-identity coverage first.
> Rotate directions after three consecutive rejections in one direction.
> Test each hypothesis, review the frontier, keep only justified changes,
> and restore your own rejected edits. Run verify in time and report results,
> limitations and remaining risks. Do not run finish, publish, commit,
> change defaults or open another session.
