# Does an edit outside the model window affect a name?

## Protocol before evaluation

The [earlier study](window-edits.csv) compared cached and uncached
desktop inference. Here we exercise the built Electron worker and
Chromium demo. Hold the engine at `61f546e`. Use the same input history
with the normal worker and with `forget` before each request. Require
identical digests of the full results within each app. Undo must
reproduce the original result, including replacement offsets and
leftovers. The demo has no desktop window cache and provides a control.
This checks sequential revisions. It does not simulate simultaneous
requests or interrupted inference.

The [fixture](../../scripts/studies/worker-edits.ts) places 16 names
at six zero-based word positions in logs with over 700 words. Half
the names appear in lists and half on issue lines. Change only the
first line. Compare a different first word, the same change with ten
extra trailing spaces, and one or nine extra words padded to the
original character width. Finish with the original input. The first
line cannot occur in a desktop window containing the target name.
The added words can move window boundaries. The test verifies the
positions and the absence of line compression. Demo tokens and
windows differ, so the position argument only applies to desktop.

Use the central name as the target and compare its mask to the
original at relative UTF-16 offsets. Report gains and losses separately,
including complete misses. Count changes to the intersecting replacement
ranges, types and fakes independently of absolute offsets. Also check
whether every person on the line has a separate exact person span.
Each pipeline sees 96 base rows and six versions including the original
and undo. This is a stress test of a repeated technical context. The
names come from the earlier accent panel. No latency conclusion follows.

## Partial results with the normal cache

Both [normal worker histories](worker-edits-warm.csv) completed at
`79c087b`. The [cache comparison](#clearing-the-window-cache) used the same builds.

Undo reproduced the complete original result in every one of 96
histories per app. All 96 desktop target names stayed covered in
every revision. Inserting one word at the start still changed the
intersecting replacement ranges, types or fakes on nine target names.
Inserting nine changed them on eleven. Neither of the changes that
kept the desktop word count fixed changed those signatures.

Each of the four demo edits changed coverage of five target names,
with three losses and two gains per edit. These counts can concern
the same names across edits. On the original version 83 targets were
fully covered and ten were completely untouched. The other three
were partially covered. The demo uses a different tokenizer, so the
desktop window positions cannot explain its changes directly.

## Clearing the window cache

Sending `forget` before each request reproduced the normal history in
both apps. The [paired digests](worker-cache.csv) match within each
runtime across all 576 ordered results, including offsets, fakes and
leftovers. The 90 groups per app in the [original breakdown](worker-edits-warm.csv)
also matched exactly. Undo reproduced the original result in all 96
histories per app in both modes. Electron used version 44.12.2 and
Chromium used 153.0.8010.12.

The desktop mapping changes persisted with an empty window cache.
Clearing it would not fix those changes on this panel. Word insertions
can move the target within a window, unlike the two fixed-count edits.
This experiment does not isolate window placement from other context
effects. The demo has no desktop window cache. Its coverage losses also
persisted. The comparison tests sequential revisions on one machine.
It does not cover cancellation or overlapping requests. The worker and
model remain loaded across requests in both conditions.

## Reproduction

Follow the [worker build instructions](shipping.md#checking-the-field-and-printer-repairs-in-the-built-apps)
at `79c087b`. Run `node e2e/renderer-study.ts desktop --window-edits`
and repeat with `demo`. Compare the `worker.outputs` digest on the
`original/all` CSV row with the corresponding run using the extra
`--forget` option. The digest covers all 576 inputs. No speed claim
is supported by the shared-load measurement.
