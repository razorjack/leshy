# Should Nym Small replace GLiNER X-Small on desktop?

## Decision protocol · December 20, before the comparison

Use `f36b103` as the current baseline. GLiNER uses the shipping desktop
configuration. Compare Nym Small with its [December 17 policy](../../scripts/climb/target.ts)
and the [later candidate](../../scripts/race/tracks/nym.ts) from trial 147.
Keep the model files fixed. Verify input and output digests and report
failures. Never treat a failed inference as a successful rules-only scan.

First revisit the [December 17 comparison](../comparison/README.md)
on the same 2,304 documents. Check the original engine against the
published results. Separate changes to shared processing from changes
to Nym's policy by running both policies on the current engine. These
are known examples. Use them for diagnosis and the article only.

On development, examine new whole misses, lost positions, damage to
technical content and integrity failures. Test proposed changes against
neighboring controls. Keep the two campaign final sets closed. Freeze
the candidate and scoring before scoring fresh cases. Count source
incidents separately from representation variants. Record who could
see the fixtures. A new synthetic collection by the same author does
not substitute for independently authored evidence.

Require zero inference or integrity failures. Compare whole occurrences
first, then documents with identifying text remaining, partial disclosures,
clean alarms and damage to mixed inputs. Report newly exposed and newly
protected values separately. A net win cannot excuse an unexplained
recurring exposure. Require at least comparable protection and a clear
preservation benefit on fresh incidents before recommending a switch.
Confirm in the built desktop worker, including long logs and revisions.
Follow the [timing protocol](timing.md) and require a quiet comparison
of startup, interactive latency and memory before changing the default.

For the article, test whether the ordering changes on the same fixtures
with the same scorer. A ranking change across two different corpora
alone cannot answer this question. Compare the pipelines as implemented,
without attributing the difference to weights alone.
