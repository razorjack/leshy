# Proposed second benchmark edition

**Evaluation in progress.** The [runtime study](edition2/README.md)
found backend-dependent output and a model-specific integer effect.
The [Ryzen rerun](edition2/bridge.md) completed both historical
sets with the original files and distinct cutoff policies. The
[independent accuracy run](../evaluation/v2/README.md) and
[application correctness checks](../evaluation/v2/application.md)
are complete. The [quiet runs](../evaluation/v2/timing.md) measured
worker latency and native adapter speed and peak RSS in both orders.
Report the edit breakdown and avoid ranking close native adapters.
Omit renderer memory unless a separate validated measurement succeeds.
Keep speed separate from accuracy. The website still needs an editorial
review and a publication decision.

Freeze the next comparison before
any more detector tuning. Keep the [December 17 results](../evaluation/v1/README.md)
and their downloads reproducible under their original revision. The
website can lead with edition 2 once the new results are reviewed.
This plan does not authorize publication.

## Questions to answer

1. On the same public inputs, which changes since December 17 come from
   Leshy and which also occur with the old engine on new hardware?
2. Which detectors leave entire identities or fragments visible after
   integration? Which disrupt technical text? How does that change
   with the presentation of the same incident?
3. Do the conclusions apply to the actual desktop and demo workers?
   Which depend on the adapter, score cutoff or execution backend?

## Order of work

1. **Check the runtime before ranking models.** Use the [worker pilot](worker.md)
   to reproduce any cross-host disagreement. Prioritize GLiNER Multi PII.
   Compare exact tokenizer inputs, masks, label order, native runtime
   settings and decoded spans on the public pilot. Hold inputs constant
   and check a second backend where supported. Check repeatability
   within each environment. Keep runtime-dependent differences visible
   and limit claims to the integrations tested. A CPU change and an
   engine change at the same time cannot establish an engine effect.
2. **Freeze the protocol and source.** Use `0a5c22d` for edition 1. Its
   engine, user configuration and dependency lock match the recorded
   `87e68de` engine revision, which predates the harness. Run both old and current code on shakuras
   with identical verified model files, a pinned runtime and matching
   CPU settings. Keep the published cutoffs fixed for this bridge.
   Reproduce the 600-document comparison and keep the original 1,920
   as a separate regression set. The 60-case worker smoke screen is
   only a subset. None of these inputs is fresh.
3. **Design the independent panel.** Freeze new, independently authored
   synthetic incidents and matched controls before scoring. Include
   plain text, whole-block and target-only terminal color, embedded
   strings, conversation and service labels, repeated values and long
   logs. Keep names, organizations and addresses separate and include
   the three historical locales. Label ambiguous roles and record the
   authored incident and transformation IDs. Keep this panel out of
   calibration. Do not reopen an earlier sealed panel as a new test.
4. **Separate comparison tracks.** Run the eleven integrations and rules
   baseline on supported inputs. Keep edition 1 adapters and the shared
   resolver distinct from tuned Nym Small, current desktop GLiNER and
   the shipped demo. Record model-only and final predictions for the
   same inputs. Declare unsupported labels and overlong inputs before
   ranking. Edition 1 classifiers reject inputs over 256 tokens and the
   old Nym alignment can fail. Use a short common panel and a separate
   long-input challenge for compatible integrations. Count inference
   failures explicitly. If calibrating new cutoffs, use development data
   alone and present both fixed and comparable false-alarm budgets.
5. **Score the handoff from model to output.** Record full, partial and
   whole misses by mention, surviving identifying letters and numbers,
   literal outputs, unsafe documents, false alarms on clean controls
   and extra text replaced on mixed inputs. Count gains and losses at
   the same offsets separately. Report unchanged inputs, active layouts
   and changes from proposal to final span. Pair the same incidents
   across renderings and resample by authored incident, not by rendering.
   Keep the [coordinate correction](coordinates/README.md) separate as
   a diagnostic. Report the shipping behavior even where it is worse.
   Check representative edits, replacement consistency and Keep with
   actual workers. A clean coverage score cannot verify manual actions.
6. **Measure and verify on the named machine.** Use shakuras for every
   numeric row attributed to the Ryzen 9 5950X. Record CPU, OS, memory,
   process count, ONNX threads, Node, backend, hashes, versions and load
   automatically where available. Run [quiet timings](timing.md) separately
   with fresh processes and reversed model order. Report sample sizes,
   median and tail latency, memory, load and warm-up. Measure Electron
   separately from native Node. If shakuras is offline, defer the
   measurement. Preserve Apple M1 Pro labels on historical results.
7. **Audit before updating the website.** Recalculate all tables from
   versioned synthetic artifacts, verify denominators and links, and
   check homepage, benchmark explorer, example outputs, downloads and
   text against the same edition. Preserve edition 1 as an archive.
   Publishing the revised website or the separate article requires
   explicit approval.

A detector fix discovered during evaluation starts a new revision. Log
the failure and keep the frozen result. Do not tune and report the same
panel as independent evidence.
