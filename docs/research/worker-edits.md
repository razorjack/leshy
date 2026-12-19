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
