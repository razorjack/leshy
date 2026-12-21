# Proposed independent panel for edition 2

This proposal led to the [frozen protocol](independent/protocol.md)
and [session 1 results](../../evaluation/v2/README.md). These cases
have now been scored. Use a new panel for future independent claims.

The [historical rerun](bridge.md) can distinguish two changes on the
same documents. It cannot tell us whether the current pipelines work
on new incidents. Use this design for the next evaluation. Freeze
the final manifest, code, adapters, supported inputs and score policy
before anyone involved in tuning reads the new cases or results.

## Brief for independent authors

Write new synthetic debugging incidents without reading Leshy source,
benchmarks, examples or research results. Use only invented people,
organizations and postal addresses. Include no real logs or credentials.
Create one positive and one technical control per incident. Preserve
the troubleshooting task across the pair. In the control, use technical
content that a developer should be able to copy unchanged. Keep both
sides short enough to work as realistic excerpts on their own.

Cover eight families in English, German and Polish. Aim for four distinct
incidents per family and language, giving 96 pairs. Use different
incidents for each language. Translations of one incident would share
the same underlying design.

1. CLI diagnostics or version control
2. Service names, UI actions or analytics events
3. Data imports, SQL or ORM failures
4. Embedded or escaped messages
5. Conversations and handoffs
6. Repeated values or references across records
7. Deployment, authentication or CI logs
8. Address entry, delivery or contact validation

Vary authorship and syntax within each family. In each language
include person, organization and postal address targets, at least
one mixed incident per family and repeated references to the same
entity. Include technical terms on the positive side too. When the
intended role cannot be inferred from the text, flag it as ambiguous
and explain the intended role outside the input.

For each pair return an opaque ID, family, language and the two texts
with annotations. Give each occurrence an ID, role, start and exclusive
end in UTF-16 code units, an entity ID shared by co-references and an
ambiguity flag. Use roles `person`, `org`, `address` and `tech`.
Mark all sensitive occurrences and technical content particularly
important to preserve. Keep spans disjoint. Send the coordinator only
the file checksum, byte length, counts and any deviations from this
brief until the analysis is locked.

## Analysis decisions to freeze

1. **Validate without scoring.** Reject duplicate IDs, malformed offsets,
   lone surrogates, overlapping marks, controls with sensitive labels
   and input escape codes reserved for rendering. Preserve all valid
   cases. Commit a manifest with the counts by author, language,
   family, role, ambiguity and co-reference group. Document corrections
   and hash the corrected bytes before inference.
2. **Pair renderings.** Use plain standalone input for the primary
   comparison. Apply whole-block and target-only terminal color on
   both sides separately. Target-only color reveals the exact annotated
   boundaries. Report it as a diagnostic. In a separate long-log
   challenge insert the same pair early and late into a fixed trace
   exceeding one model window. Assert round trips of source text and
   offsets. Preserve technical marks in every view.
3. **Hold settings constant.** Run rules and all eleven original
   adapters on the Ryzen with their verified weights, fixed 600-case
   cutoffs and current resolver. Retain the native stock results.
   For the four [runtime-sensitive models](README.md), repeat on
   single-threaded WebAssembly. Report the two backend tracks
   separately. Score the actual desktop and demo workers separately
   from these adapters. Keep experimental Nym and diagnostic graph
   changes out of shipping results.
4. **Account for every request.** Predeclare supported labels, context
   limits and alignment checks per adapter. List unsupported requests,
   inference failures and fallback separately by family. Show both
   paired common support and per-adapter denominators with exclusions.
   For incomplete runs include bounds counting failed sensitive cases
   first as all missed and then as all covered. Never award a clean
   control success to an adapter that failed to produce a result.
5. **Score both sides.** For unambiguous sensitive mentions report
   whole misses, partial and complete coverage of letters and numbers,
   surviving literal values and documents with any exposed identifier.
   Report every transition from model to final span, including losses.
   Separately show controls with any change, damage to marked technical
   strings on positives, extra UTF-16 units replaced and consistency of
   co-references. Split results by entity type and language. Report
   ambiguous items in a separate table.
6. **Keep the incident as the unit.** Compare presentations and
   pipelines within incident. Show the number of incidents helped,
   harmed, unchanged and mixed. Resample complete incident pairs with
   their renderings together, stratified by language and family.
   Report sensitivity to omitting each family and each author. These
   synthetic cases cannot estimate production prevalence. Do not rank
   models by a pooled score across lengths, styles or backends.

Keep latency outside this panel's accuracy run. Follow the
[timing protocol](../timing.md) for quiet runs on the named machine.
