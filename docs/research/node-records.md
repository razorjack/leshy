# How Node prints a diagnostic record

## Protocol before evaluation

Use the engine at `ee883a3` as the baseline. The [producer](../../scripts/studies/node-records.ts)
executes Node's `Console.table`, `util.inspect`, error cause formatting
and JSON serializer. It uses a memory stream and synthetic data. An
explicit synthetic stack replaces the real call site. Pin the Node
version because the printed bytes and color sequences are observable
parts of the experiment.

Each split contains twenty identity sets, two sets of field names with
opposite column order, batches of one or two records and two roles.
A mixed record contains a person, a company, an email, a telephone
number and two technical controls. A clean record contains just the
controls. Use the same records across fourteen renderings.

- Print compact JSON, then add one to four nested JSON string layers.
- Inspect objects with and without colors, and as the cause of an error.
- Print a console table with and without colors. Also remove the top
  and bottom border from a plain table, serialize either table as a JSON
  field and inspect the colored table string as an error cause.

Locate the serialized form of each injected value, rejecting missing or
duplicate matches. Keep syntax and terminal escapes outside the marked
ranges. All 4,480 inputs are distinct. Fields and templates repeat.
Transfer changes identities and control combinations. Both splits share
the printer and were visible when preparing the study. Neither is an
independent sample of debugging activity.

On rules and both WebAssembly backends report complete and entirely
missed fields by type, exposed documents, newly uncovered and newly
masked source units, technical controls touched, clean documents changed
and failures to parse any previously valid JSON layer. Check whether
equivalent renderings give the same exact replacement as compact JSON
among fields with exactly one complete replacement in both. Report
comparability alongside agreement. Check structure separately from
coverage. A result can hide every marked field and still be unusable.
Reject a candidate on any new loss of marked coverage, new broken JSON
document or newly touched technical control. Inspect all other extra
unmarked replacements. Never pool repeated layouts as independent
evidence of real-world prevalence.
