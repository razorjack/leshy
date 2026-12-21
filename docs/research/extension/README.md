# Independent validation of GLiNER name expansion

**Reject the candidate.** It fully repaired one partial person name
in the operations panel, damaged 30 technical labels there and made no
change in the client panel. The [frozen protocol](../extension-protocol.md)
required a repair in both panels and rejected any additional replacement
of visible unmarked text. The desktop engine remains unchanged.

## Fresh comparison

Two authors worked independently with fresh contexts using the same
model family. Each wrote 24 paired templates and 20 names. Each panel
contains 2,976 positive documents, 2,976 matched controls and 3,968
marked mentions. Both arms use the same GLiNER X-Small scores. The
candidate can extend an existing person replacement to a recognized
full name in styled input when the aligned prediction contains the
existing match, has the same score and has no competing overlap.
The [methods](methods.md) describe the fixtures, role labels, scoring,
limitations and reproduction commands.

| Measure per salt                                  | [Operations](incidents.csv) | [Clients](clients.csv) |
| ------------------------------------------------- | --------------------------: | ---------------------: |
| Originally wholly missed mentions                 |                       1,905 |                  1,959 |
| Originally partially missed mentions              |                         982 |                  1,093 |
| Partial misses fully repaired                     |                           1 |                      0 |
| Unsafe positives before / after                   |               2,232 / 2,231 |          2,279 / 2,279 |
| Originally affected controls                      |                       1,946 |                  2,169 |
| Newly affected controls                           |                           0 |                      0 |
| Controls with additional damage                   |                          30 |                      0 |
| Newly replaced visible unmarked UTF-16 units      |                         261 |                      0 |
| Newly covered marked UTF-16 units                 |                          11 |                      0 |
| Template and name combinations changed out of 480 |                          13 |                      0 |

Both salts gave the same counts. Neither panel lost a marked offset,
introduced a whole miss, literal exposure, unsafe document, integrity
error or style failure, or changed the type or fake of a fixed range.
All expanded fakes matched direct person generation. No new conflict
appeared across repeated names or positive edits. The only positive
repair occurred in a single-mention prefix case, so those consistency
checks give little evidence about how repairs behave on repeats or edits.
No non-Latin name changed. The [worker report](fresh.json) breaks down
the counts by name recognition and script.

## The one repair has a matched false positive

A colored DEBUG prefix preceded this synthetic event.

```json
{
  "event": "canary.stop",
  "initiator": { "kind": "employee", "display": "Nadia El Idrissi" },
  "reason": "p99"
}
```

Changing only `kind` to `monitoring_plugin` changes the intended role.
The original replaced `Nadia` in both cases. The candidate replaced
`Nadia El Idrissi` in both. The aligned person score was **0.888** for
the employee and **0.899** for the plugin. A minimum score that retains
this repair also retains its paired error. The [expanded ranges](expanded.csv)
list the case IDs, source offsets and scores.

The other 29 damaged controls came from one SOAP fixture template,
including `<FixtureName>Maya Henslow</FixtureName>`. Twelve names changed
in the colored block and again after its trailing edit, four in the long
log and one with a styled prefix. All 30 damaged controls already had a
replacement. Counting documents with any alarm misses every regression
here. Two templates account for all changes. The counts describe these
related renderings and cannot estimate error rates in user data.

## Why the client panel stayed unchanged

A [post hoc trace](trace.csv) followed partially covered mentions through
successive conditions for an exact repair. On the client panel, 958 of
1,093 partial misses had an exact aligned person prediction in styled
input. Each overlapped an existing match. **None contained an existing
match.** A replacement that crosses the name boundary cannot be fixed
by extending it to the name. The name dictionary was never consulted
for those exact repairs.

On the operations panel, 872 partially covered people had an exact
aligned prediction in styled input. Only 48 contained an existing match.
Just one contained an eligible semantic person match. On the control
side, 40 partially replaced technical labels met that same condition
and 30 also passed name recognition. The candidate selected the latter
30 and the single person. This diagnostic treats control labels as
targets only to explain the mechanism. They remain unmarked for scoring.

Keep these panels as regression cases. A future study should separate
crossing spans from contained spans and test independent evidence of
the role before changing either boundary. Moving a crossing boundary
can release previously masked text. Measure losses at individual source
offsets and use new cases for validation.

## Worker and historical checks

The [Electron comparison](fresh.json) covered 364 operations inputs and
336 client inputs, including all 31 changed documents. Each worker also
processed 107 undo requests. Both matched their own salt 0 replay on
every request. This subset checks implementation agreement under a warm
cache. It does not establish safety on other documents or measure speed.

Separately, the [historical check](historical.json) reproduced all 28
previously changed documents. Of the 30 expanded ranges, 27 were people
and three were placements of one organization rendered as a person.
See the [short logs](old-shift-short.csv), [earlier independent
cases](old-independent.csv) and [sealed panel aggregates](old-sealed.csv).
These selected changes were excluded from the fresh comparison.
