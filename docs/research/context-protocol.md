# How much does surrounding log text affect identity detection?

Use the [pilot](../../scripts/studies/context-panel.ts) to develop a
Nym Small recovery policy for unstructured text. Freeze the implementation
and comparison before examining transfer results. Both synthetic panels
have the same author and design. Transfer changes names, layouts, filler
and technical labels. It tests sensitivity to these changes and cannot
replace an independently authored comparison. Reserve both previously
opened independent panels for regression.

Each panel crosses 16 people and 16 organizations with eight role-specific
sentence layouts. Every positive has a separate technical control in
a similar layout. The 256 positive cells reuse 32 values. Each of the
512 documents appears alone and with 8, 20 and 36 surrounding log lines.
Insert after two lines, halfway through or two lines from the end. Use
neutral and role-related log keys. Keep the two lines immediately before
and after the insertion identical across placements for each key. The
wording intervention changes a repeated key throughout the surrounding
log. It also changes the local context. Check token lengths in each
model separately and compare the actual source coordinates. Placement
can change the inference window that owns the mention.

Measure whole and partial misses after replacement, newly lost and
recovered occurrences and marked positions, new and cleared alarms,
visible unmarked damage and output integrity. Count the paired changes
from neutral to related keys and early to late placement at each length.
Distinguish changes in both directions. Report distinct values and
layouts for gains and regressions. Use the existing desktop scorer.
Report source coverage before and after policy separately. Inspect
Nym's token evidence on pilot data, including losing identity labels.
Compare GLiNER X-Small, Nym trial 147 and the frozen supplementary
line reading in Electron. Record runtime conditions as shared. Do not
use these runs for performance claims.

Prefer structural proposals that recover whole misses without new
losses, changed mappings on unrelated text, extra alarms or visible
damage. Reject a production change for any such regression. If a
candidate falls short, report the failure and keep it experimental.
Do not change the default or tune on the transfer results.
