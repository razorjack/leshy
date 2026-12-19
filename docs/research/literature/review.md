# Leshy | What survives redaction?

> **Imported working review, 19 December 2026.** This is the supplied GPT Pro report.
> Its first-person statements and proposed experiments belong to that review.
> See the [citation guide](README.md) for what we checked, the
> [register](evidence.csv) for the numbered sources and the
> [standalone examples](leshy_counterexamples.py) for the abstract enumeration.
> Only synthetic inputs are permitted for Leshy experiments.

_Literature review and research plan · 19 December 2026_

Page numbers refer to the PDF edition. Numbered citations link directly to the primary sources.

---

**01 / Decision brief**

## What survives redaction?

_Leshy / Literature review and research plan for offline redaction of debugging data._

> Start by deleting one incorrect prediction while keeping the document, model outputs and rules fixed. If a separate identity becomes readable, trace the dependency. Then ask how often ordinary changes trigger it and whether a fix preserves diagnostic evidence.

### The best publication opportunity

Additional predictions can displace earlier ones. An open-source design record even reproduces the loss of a disjoint identifier [01](https://raphaelmansuy.github.io/edgepii/doc-overlap-policy/). Reusing names elsewhere in a document dates back at least to 2008 in clinical de-identification [07](https://link.springer.com/article/10.1186/1472-6947-8-32). Controlled edits to a frozen pipeline can separate **local conflicts, remote dependence and actual disclosure**.

The most distinctive claim is observation 2. I found no study that independently confirmed one prediction was benign, deleted only that prediction and showed a previously protected identity becoming readable elsewhere in the exported text. This gap is provisional.

### Where to invest next

| Rank | Study                   | Decision it could change                                                 |
| ---- | ----------------------- | ------------------------------------------------------------------------ |
| 1    | Candidate interactions  | How a hybrid redactor resolves conflicts and reuses evidence             |
| 2    | Equivalent debug events | When to isolate records, parse before detection or retain context        |
| 3    | Selecting a redactor    | Which model to ship and which examples to spend the evaluation budget on |

**Evidence status.** The 11-model benchmark, optimization history and nine effects are project reports. No Leshy code, traces, labels, splits or run manifests were available for verification. The only fresh computation here is a small, independent enumeration on page 4. All study sizes are planning examples.

---

**02 / Reading guide**

## Nine claims, nine narrower tests

_A credible contribution usually concerns frequency, mechanism, consequences or prevention. A counterexample alone rarely settles those questions._

| Claim                 | Prior evidence                                                                                                                                                                                                                                                             | What could still change practice                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1. More predictions   | Direct software counterexample [01](https://raphaelmansuy.github.io/edgepii/doc-overlap-policy/).                                                                                                                                                                          | Separate correct additions from noisy ones and test loss beyond the overlap.               |
| 2. Helpful errors     | Mechanisms established [07](https://link.springer.com/article/10.1186/1472-6947-8-32) [09](https://www.vldb.org/pvldb/vol3/R52.pdf). Exact single-deletion result open.                                                                                                    | Confirm benign status, remove one seed, trace a distant loss, then separate its two roles. |
| 3. Appended context   | Strong NLP precedents [22](https://aclanthology.org/2020.coling-main.78.pdf) [24](https://aclanthology.org/2024.lrec-main.153.pdf) [25](https://aclanthology.org/2020.acl-main.442.pdf).                                                                                   | Isolate changes under unrelated suffixes within a fixed, untruncated window.               |
| 4. Better totals      | Negative flips and all-mention scoring established [14](https://aclanthology.org/2022.cl-4.19.pdf) [15](https://aclanthology.org/2021.acl-long.515.pdf) [16](https://papers.neurips.cc/paper_files/paper/2022/file/7af8e3dfefe6e3141144197b8fa44f79-Paper-Conference.pdf). | Evaluate who loses protection under a release policy and over successive exports.          |
| 5. Representation     | Controlled format generation and stress tests exist [28](https://aclanthology.org/2026.emnlp-industry.204.pdf) [29](https://cdn.openai.com/pdf/c66281ed-b638-456a-8ce1-97e9f5264a90/OpenAI-Privacy-Filter-Model-Card.pdf).                                                 | Verify semantic equivalence, score paired leaks and locate the first stage that diverges.  |
| 6. Ambiguity          | Name bias, policy variation and triage studied [34](https://arxiv.org/pdf/2505.14549) [35](https://aclanthology.org/2024.unimplicit-1.7.pdf) [39](https://link.springer.com/article/10.1007/s41666-026-00262-8).                                                           | Estimate the value of trusted local metadata on genuine collisions.                        |
| 7. Model ranking      | Downstream reversals and hybrid tradeoffs established [40](https://aclanthology.org/D11-1017.pdf) [42](https://link.springer.com/article/10.1007/s10664-026-10919-y).                                                                                                      | Predict selection errors using residual coverage on a common endpoint.                     |
| 8. Synthetic evidence | Dependence and split bias well established [48](https://aclanthology.org/2025.findings-acl.504.pdf) [49](https://krisztianbalog.com/files/ictir2020-synthetic.pdf) [51](https://arxiv.org/pdf/2411.00640).                                                                 | Measure which sampling plans select safer systems externally at equal cost.                |
| 9. Agent tuning       | Direct rule-repair precedent on TAB [54](https://aclanthology.org/2026.groundlm-1.41.pdf).                                                                                                                                                                                 | Separate optimizer, feedback and acceptance policy under equal budgets.                    |

**How to read this review.** Page 3 specifies the endpoint. Pages 5–13 examine each claim. Pages 14–15 cover data and inference. Pages 16–18 give study protocols. Pages 19–22 cover further experiments, venues, execution and search limits. Numbered links lead to primary sources, with locators on pages 23–30.

---

**03 / Measurement**

## Define what the recipient can see

_Treat a share as one exported artifact, or a bundle when the recipient can join the files. A detector label is only an intermediate observation._

### Freeze the policy and the unit

Specify the recipient, available context, sharing purpose and protected classes before scoring. A support engineer, another developer and a public issue tracker need different policies. Separate people, organizational identifiers, secrets and quasi-identifiers. Mark each occurrence **must mask**, **must keep** or **conditional**. Resolve conditions by policy, or report a separate review stratum.

Give each case a source family, scenario, document, field, mention, value and identity ID. A person can own several values. Two people can share one name. Record links to aliases and required fragments, and distinguish syntactic delimiters from protected content. Report inter-annotator span agreement and link agreement before adjudication.

### Score these outcomes separately

| Unit                  | Operational test                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Original content      | Project surviving source characters through rendering. A mention passes only if every required part is suppressed. Inspect decoded values too, including escaped and partially copied data.      |
| Identity and document | Require all in-scope mentions for an identity, then all required identities in a document. Report counts for positive documents. Score clean documents separately for overmasking.               |
| Inference risk        | Under a fixed auxiliary roster, test candidate matching, top-1 success and abstentions. Compare raw, redacted, shuffled-roster and prior-only inputs. Use only consenting or fictional subjects. |
| Technical utility     | Check parse success, unchanged must-keep fields, within-scope equality and inequality, and success on a known diagnosis. Count damaged safe characters and review burden.                        |

**Validate the renderer.** Store an edit map in a protected test harness. Check the actual exported bytes independently for surviving originals, escaping, substitution collisions and copied fragments. Rerunning NER can detect a perfectly good synthetic name [21](https://pubmed.ncbi.nlm.nih.gov/31390016/). In one SPIA comparison, direct-entity recall reached 0.997 while collective protection scored 0.330 [19](https://aclanthology.org/2026.acl-long.778.pdf). The latter is an inference score under a defined evaluator, not an observed re-identification rate.

---

**04 / Independent check**

## How more coverage can still lose data

_This executable thought experiment uses four abstract positions. It is independent of Leshy, with no learned models, real subjects or workload assumptions._

There are ten nonempty contiguous intervals on four positions. For each of the 1,024 possible interval sets, insert each missing interval once. This gives 5,120 ordered additions. Mark an addition as harmful if any previously covered position becomes uncovered. No gold labels are involved in this table.

| Resolver                           | Any position lost | Less total coverage | More total yet a loss |
| ---------------------------------- | ----------------- | ------------------- | --------------------- |
| Mask the union                     | 0                 | 0                   | 0                     |
| Greedy, longest first              | 136               | 78                  | 6                     |
| One winner per connected component | 408               | 232                 | 32                    |
| Maximum total disjoint length      | 60                | 0                   | 6                     |

Greedy and component winners break equal lengths leftmost. The maximum-length resolver uses the earliest lexicographic interval list on ties. In the last row the optimum cannot shrink because the old solution is feasible. A new optimum can still move coverage elsewhere. Counts depend on this artificial universe and tie rules. They are **not estimates of operational risk**.

### A limit on possible fixes

Let M(C) be source positions suppressed for admitted candidates C, holding everything else fixed. Require M(A) to be contained in M(B) whenever A is contained in B. If each candidate c covers its entire interval when admitted alone, M(C) must cover the union of all intervals in C. Apply the requirement to each singleton {c} inside C.

If masking outside the candidates is also forbidden, the union is forced. This short deduction identifies the design tradeoff. Reduce false alarms before admission, or relax the requirement for specified classes. Recomputing admission as candidates arrive can still violate end-to-end monotonicity.

> The accompanying Python file exhausts all additions and checks separate examples for observations 1, 2 and 4. It tests a logical possibility. Whether a maintained product exhibits the mechanism is an empirical question.

---

**05 / Observation 01 / Resolution**

## An additional prediction can uncover text

_Established at the level of span selection and documented software behavior. The strongest test adds a correct candidate and measures the exported result._

### Closest evidence

The edgepii project records an injected broad person span that connected two disjoint identifiers. Selecting one winner for the whole component discarded the email [01](https://raphaelmansuy.github.io/edgepii/doc-overlap-policy/). The fa-redact package illustrates a nested card winning over an email, leaving a suffix [02](https://pypi.org/project/fa-redact/). A practitioner attributes lower relaxed F1 to regex hits displacing correct NER hits [03](https://www.albertsikkema.com/python/security/privacy/2026/06/01/benchmarking-open-source-pii-detection.html). None establishes how often ordinary inputs expose a new identity.

Document-spanner research formalizes selection among competing extractions [04](https://drops.dagstuhl.de/storage/00lipics/lipics-vol290-icdt2024/LIPIcs.ICDT.2024.7/LIPIcs.ICDT.2024.7.pdf). In clinical text, Kim et al. break overlap ties using votes. Their voting scores worsened when models were added [05](https://pmc.ncbi.nlm.nih.gov/articles/PMC8075417/). pyDeid first prunes ambiguous candidates and later combines partial overlaps [06](https://academic.oup.com/jamiaopen/article/8/1/ooae152/7966802). These are different mechanisms. A dropped label may still be covered by another span.

### Strongest objection

**A bad greedy rule makes this inevitable.** A detector ensemble or threshold change can also alter scores and ordering, so adding a model is weak evidence for the effect of adding a prediction.

### Decisive test

Freeze the exact scored multiset, provenance, order of existing ties, parser state, rules and replacement map. Insert one authentic withheld candidate at the original stage. Separate exact required hits, partial hits, benign hits and bridge spans. Compare priority, greedy-longest, component winner, maximum-length nonoverlap, overlap union and a fixed protected core. Add a pinned [Presidio](https://presidio.dataprivacystack.org/api/anonymizer_python/) anonymizer as an external resolver. Supply the same mapped candidates directly and record the conflict strategy. Use SDLog-derived fixtures [47](https://arxiv.org/pdf/2505.14976) and independently authored multi-field bundles.

For example, two required spans [0,5) and [15,20) are covered by one overwide [0,20) candidate. Adding a higher-priority exact [0,5) raises raw exact precision and recall from zero to one half, yet a winner-only mask exposes [15,20). With flat, disjoint gold and only exact predictions this local mechanism disappears.

**Report** any loss, net coverage, affected identities per 1,000 additions and affected documents per routine update. Pair by family and report must-keep damage. A natural frequency requires ordinary updates, separately from stress enumeration.

---

**06 / Observation 02 / Propagation**

## When correcting an error has a cost

_The narrowest promising claim is a remote loss after deleting a single benign prediction. This effect can occur in a system that is perfectly monotone under additions._

### What prior work already explains

Some clinical tools rescan documents using previously detected names [07](https://link.springer.com/article/10.1186/1472-6947-8-32). Collective extraction couples distant decisions [08](https://aclanthology.org/P05-1045.pdf). SystemT shows that deleting a dictionary entry to remove false matches also removes correct matches elsewhere [09](https://www.vldb.org/pvldb/vol3/R52.pdf). Scrub documents propagation of repeated values [12](https://huggingface.co/SporeLabs/scrub). Deleting one instance while the dictionary, text and all other predictions remain fixed is a different intervention.

### Strongest objection

**The prediction might be mislabeled, a legitimate alias, or merely a predictable seed for string matching.** Deleger et al. found ten apparent false positives missed by both annotators [11](https://academic.oup.com/jamia/article/20/1/84/2909298). Start with gold-disjoint candidates, then independently verify benign role, policy, identity links and boundary adequacy while blinded to the observed effect. Exclude ambiguous cases from the primary analysis.

### Separate the two decisions

In the artificial example service=Jordan and user=Jordan, policy protects only the user. An incorrect service prediction seeds repeat masking. Delete it and the missed user becomes visible. Run all four combinations below without changing the source text.

| Mask service | Seed repeats | What the recipient sees in this example                               |
| ------------ | ------------ | --------------------------------------------------------------------- |
| Yes          | Yes          | Both occurrences masked                                               |
| Yes          | No           | The user occurrence survives                                          |
| No           | Yes          | The user is masked, but the same literal remains in the service field |
| No           | No           | Both occurrences survive                                              |

Require a separate field outside the seed’s original overlap component. A resolver acting independently on disconnected components cannot cause this remote effect by itself. Compare propagation off, exact repeat, normalized alias, typed links and oracle links. Hold replacement randomness fixed by identity. Test unrelated deletions matched for type, length and score. Inspect global quotas and order changes. If deletion matters with propagation disabled, trace another mechanism.

**Report** harmful deletions per adjudicated candidate and affected families, gains in utility, value survival and changes in linkage. Cluster by source family. Check joint deletions for redundant support [10](https://www.vldb.org/pvldb/vol4/p34-meliou.pdf). An effect confined to homographs supports a narrower claim.

---

**07 / Observation 03 / Context**

## What an unrelated suffix can change

_Fresh inference is necessary. A change to the original prefix can arise before the model, inside the model, in decoding, or during propagation and rendering._

### Closest evidence

Extra context often improves NER [22](https://aclanthology.org/2020.coling-main.78.pdf). FLERT studies enforcing document boundaries [23](https://arxiv.org/pdf/2011.06993). Yang et al. show that inserting a surname at sentence start can undo recognition of a full name later in the sentence [24](https://aclanthology.org/2024.lrec-main.153.pdf). CheckList adds an irrelevant sentence in machine comprehension [25](https://aclanthology.org/2020.acl-main.442.pdf). [Xu et al.](https://ietresearch.onlinelibrary.wiley.com/doi/10.1049/sfw2.12058) extend entity names in an industrial NER test. TIN transforms sentences to test and repair NER [64](https://arxiv.org/abs/2308.07937). None of these comparisons identifies the exposure rate from a lexically disjoint suffix in a fixed redaction system.

The PII-TRACE preprint reports multi-mention consistency of 0.794 with truncation, 0.894 with disjoint windows and 0.954 with overlapping windows for the same checkpoint [26](https://arxiv.org/pdf/2609.22200). A change in the window policy alone can dominate apparent contextual effects.

### Strongest objection

**You measured truncation, retokenization or a legitimate change in meaning.** A repeated name, a new policy hint or a later correction can justify changing the prefix. A document-level decoder can change a label even when prefix logits are identical.

### Decisive test

Pair fixed prefixes from log bundles and PII-TRACE [27](https://huggingface.co/datasets/perplexity-ai/PII-TRACE) with a fixed closing delimiter. Append a separate, independently reviewed record, with no shared identities or policy cues. Compare equal-token-count neutral padding, shuffled records, a lexical echo, and a useful disambiguator. Vary suffix length and distance. No suffix may change which prefix labels are required in the invariant arm.

Log prefix token IDs, offsets, attention masks, positions, chunk IDs, logits if exposed and pre/post-resolution spans. Run a short fixed-window arm with ample remaining capacity, then a deliberate boundary-crossing arm. Include repeated identical inputs, fixed batch composition, record isolation, overlapping windows and full-document inference.

**Report** both directions of prefix change, conditional new exposures, net change and useful-context gains. Keep suffix occurrences out of denominators. Pair at the base-event level and bootstrap families. If the effect vanishes within a fixed window, attribute it to orchestration until a more specific cause is shown.

---

**08 / Observation 04 / Updates**

## Better totals can conceal new exposures

_Regression after a model update is a named problem in NLP. Tracking who becomes exposed is the first step. Testing a better release decision is a stronger contribution._

### Closest evidence

On QQP, Xie et al. report a gain of 0.35 percentage points in accuracy alongside 2.82% negative flips [15](https://aclanthology.org/2021.acl-long.515.pdf). Cai et al. track regressions within already incorrect structures [16](https://papers.neurips.cc/paper_files/paper/2022/file/7af8e3dfefe6e3141144197b8fa44f79-Paper-Conference.pdf). TAB already counts a nominal entity as protected only when all its mentions are masked [14](https://aclanthology.org/2022.cl-4.19.pdf). LeakageBench evaluates groups and whole document images [18](https://aclanthology.org/2026.findings-emnlp.2350.pdf).

Weatherhead et al. report up to 98.9% character recall but at most 67 completely covered notes out of 100, averaged and rounded across repeated runs [17](https://pmc.ncbi.nlm.nih.gov/articles/PMC13851892/). This is a difference between levels of aggregation. It does not show which individual cases got worse during an update.

### Strongest objection

**Any average permits offsetting gains and losses.** In an artificial set of 100 documents with one required item each, suppose misses move from {0,1,2,3} to {3,4}, and false positives fall from ten to five. Precision rises from 90.6% to 95.1%, recall and document success from 96% to 98%. Document 4 is newly exposed. A recipient retaining both versions sees five distinct exposed items.

### Decisive test

Replay ordered, frozen versions on the same IDs in a new bundle panel and an external linked dataset [44](https://huggingface.co/datasets/TonicAI/Privacy-Bench/blob/main/README.md). Report transitions at mention, identity and document level. Compare selecting releases by aggregate F1, by document success, by a per-identity regression budget and by never changing the incumbent. Apply the same utility constraints to all. [edgepii](https://raphaelmansuy.github.io/edgepii/doc-evaluation/) already documents exact and repeated-value coverage metrics. Count rejected improvements as a cost.

Let b be formerly protected identities now exposed, c recovered, d persistently exposed, and N all identities. Report b/N, b/(N−c−d), b/(b+d) and net exposure change (b−c)/N. Also show identities changing inside documents that fail in both versions.

**Inference.** Bootstrap the entire trajectory by family. Use paired discordance tests only at independent units. For repeated recipients, evaluate the union of exposed values and a separate inference test across versions [20](https://arxiv.org/pdf/0803.0032). A fix cannot retract a previous disclosure.

---

**09 / Observation 05 / Representation**

## Compare different encodings of one event

_The opportunity is directional leakage on records whose equivalence has been checked under a specified parser, consumer and privacy policy._

### Closest evidence

Privy generates protocol traces from OpenAPI definitions [32](https://huggingface.co/datasets/beki/privy). REDACT contains 13,427 records, includes JSON, logs and key-value forms, and supports paired variation with fixed entity content. Its limitations explicitly defer paired effect estimates [28](https://aclanthology.org/2026.emnlp-industry.204.pdf). The OpenAI Privacy Filter card reports stress-slice recall of 0.631 for spacing and 0.812 for line breaks [29](https://cdn.openai.com/pdf/c66281ed-b638-456a-8ce1-97e9f5264a90/OpenAI-Privacy-Filter-Model-Card.pdf). Neither number is a within-event loss.

AdvPIIBench groups variants by source input. Its authors report that applying NFKC without updating positions invalidates offsets in 21,989 rows [30](https://huggingface.co/datasets/roei-ar/AdvPIIBench/blob/main/README.md). That count measures a scoring hazard. Zafar and Nowaczyk also describe natural distribution shifts for PII detectors [63](https://arxiv.org/abs/2609.03464).

### Strongest objection

**Your transforms changed semantics or broke the scorer.** Key order, escaping, duplicate keys, type coercion, whitespace in strings, paths and signed values may matter. Canonically equivalent Unicode strings can be different keys under a byte-level contract [31](https://unicode.org/standard/reports/tr15/). An edited display name and a transformed credential need different treatment.

### Decisive test

Generate a typed event with stable field IDs and required subvalues. Render compact and indented JSON, safe key permutations, escaped and literal characters and a separately specified lossless key-value grammar. Parse each back and check typed equality, policy equality and source-to-decoded maps. Check offsets against the surface value before every run. Compare NFC and NFD only where the consumer treats them equally.

Run whole-text NER, rules, a pinned hybrid, parse-first value detection and normalization with reversible offsets. Add a perfect detector at the field level as a renderer control. Include deliberate corruptions and homoglyphs as a distinct stress suite, outside the semantic equivalence claim.

**Report** paired new exposures versus a predeclared reference, bidirectional disagreements, proportion protected in every variant at a fixed number of variants, clean-field damage and diagnosis success. Count invalid renders explicitly. Bootstrap families with all formats together. Stable failure is still failure.

---

**10 / Observation 06 / Ambiguity**

## When the missing fact is outside the text

_Separate confusion over a word, disagreement over what to protect and genuine missing information. They imply different remedies._

### Closest evidence

AmBench tests over 12,000 ambiguous real human names. Both humans and models struggle [34](https://arxiv.org/pdf/2505.14549). Datadog discusses technologies named Cassandra and Jenkins in log scanning [36](https://www.datadoghq.com/blog/human-name-detection/). In 200 English annotation disagreements studied by Peng et al., 160 involved guideline changes and 19 text ambiguity [35](https://aclanthology.org/2024.unimplicit-1.7.pdf). Those are selected disagreements, not population frequencies.

RedactionBench reports much less agreement on contextual cases than on mandatory or safe cases [37](https://arxiv.org/abs/2606.18782). Selective prediction and uncertainty-based clinical redaction already address deferral [38](https://aclanthology.org/2021.acl-long.84.pdf) [39](https://link.springer.com/article/10.1007/s41666-026-00262-8). Source-aware log redaction can use information unavailable in the pasted text [33](https://arxiv.org/pdf/2409.17535).

### Strongest objection

**Disagreement cannot prove a text-only limit.** Under one policy, let the entire visible input be identical in two verified situations, one requiring mask and one requiring keep. Any forced binary text-only decision errs once per balanced pair, in expectation for randomized decisions. Always masking prevents a literal miss but destroys utility in one case. This is not a 50% privacy floor.

### Decisive test

Build three panels. First, keep the string and vary a local role cue, such as a service label versus a person label. Second, hold every visible byte fixed and use a trusted schema or application fixture to establish opposite roles. Third, hold facts fixed and vary the authorized recipient. Only the second panel tests missing information under fixed policy.

Compare a string dictionary, rules, contextual NER, an offline hybrid, mask-all, explicit review and a metadata-aware system. Give blinded annotators the same evidence, then a second panel the hidden metadata. Use Scrub look-alikes [13](https://huggingface.co/datasets/SporeLabs/scrub-benchmark) for screening. Obtain native examples from owner-verified fixtures to estimate frequency.

**Report** false exposure, safe edits, review rate, response time and error versus automated coverage. Estimate the improvement from metadata with paired intervals by project and name-disjoint splits. At real class prior p and costs for missing and overmasking, the minimum binary expected loss at that input is min(p × miss cost, (1−p) × overmask cost).

---

**11 / Observation 07 / System choice**

## The best detector may lose in the pipeline

_A rank reversal is only surprising after fixing the endpoint, ontology, calibration effort, utility constraint and data. A union of masks alone can reverse a ranking._

### Closest evidence

Katz-Brown et al. report 84.75 versus 69.17 parsing accuracy alongside 0.768 versus 0.779 downstream reordering scores [40](https://aclanthology.org/D11-1017.pdf). Clinical systems already combine rules, overlap priorities and consistent surrogates [41](https://arxiv.org/pdf/2312.08495). In synthetic Java, LLM filtering rejects 17.5–31.6% of baseline true positives under value-level scoring [42](https://link.springer.com/article/10.1007/s10664-026-10919-y).

HelveticPII reports nine verifier configurations with lower leakage, four also lowering F2 [43](https://arxiv.org/pdf/2612.20774). Tonic’s card shows an ordering reversal between NER recall and a combined synthesis metric [44](https://huggingface.co/datasets/TonicAI/Privacy-Bench/blob/main/README.md). The two measures differ and the gap in combined scores is small. Neither demonstrates a statistically stable same-endpoint reversal.

### Strongest objection

**The comparison switched objectives or rewarded complementarity.** Suppose rules already cover 80 of 100 required items. Detector A covers the same 80. B covers just the remaining 20. A wins alone, B wins in union. No resolver defect is needed.

### Decisive test

Cross the 11 frozen models with standalone rendering, fixed rules plus union, priority resolution, and resolution with propagation. Include rules alone. Map a common supported label subset and separately publish full-policy results including unsupported types. Use the same required-identity endpoint and safe-edit ceiling in all cells. Compare frozen defaults and equally tuned development operating points.

Use representative logs, new developer-authored bundles and a separate external challenge panel [13](https://huggingface.co/datasets/SporeLabs/scrub-benchmark) [47](https://arxiv.org/pdf/2505.14976). For every model record redundant hits, residual misses uniquely recovered, formerly covered characters lost after resolution and damage from propagation. Use a held-out family panel to compare the two preselected winners.

**Report** paired exposure differences, model-by-pipeline interactions, rank correlation with ties, top-choice stability, technical utility, latency and memory. Resample whole families and recompute all ranks together. Report uncertainty for close pairs. Claim equivalence only if the interval fits inside a prespecified margin.

---

**12 / Observation 08 / Synthetic evidence**

## What a large synthetic corpus can prove

_Related examples can improve controlled comparisons. They become a problem when presented as independent evidence of generalization to new systems._

### Closest evidence

Babl et al. study repeated entities across supervised NER splits [48](https://aclanthology.org/2025.findings-acl.504.pdf). Linjordet and Balog find poorer generalization to held-out templates in synthetic QA [49](https://krisztianbalog.com/files/ictir2020-synthetic.pdf). A Basque PII model card reports 0.974 F1 in-template and 0.905 on a held-out-template test [52](https://huggingface.co/tknika/gliner2-PII-basque-v2). Other differences between those sets preclude attributing the gap solely to templates.

Ailem et al. find model ranks can move up to five places among fourteen after changing benchmark weighting [50](https://aclanthology.org/2024.acl-long.560.pdf). Miller reports a clustered standard error 3.05 times the naive one on DROP [51](https://arxiv.org/pdf/2411.00640). SDLog documents 1,363 templates across 32,000 real log lines [47](https://arxiv.org/pdf/2505.14976). Burkin reports a hybrid advantage concentrated on generated untyped names [53](https://arxiv.org/pdf/2611.12709).

### Strongest objection

**Correlation alone need not bias the mean.** Repeated templates can reflect real traffic. Four questions must be distinguished. Does tuning see related cases? Do weights match the deployment target? Are intervals too narrow? Was a supposedly independent set consulted repeatedly [57](https://arxiv.org/pdf/1506.02629)?

### Decisive test

Keep the same frozen candidate systems. Allocate an equal number of scored documents to many templates with few variants versus few templates with many variants. Cross seen versus unseen templates with seen versus unseen identity pools. Hold out generator lineages and projects too. Compare winners once on an external panel that played no role in construction or tuning.

Use recorded ancestry as ground truth for families. For missing ancestry, cluster delexicalized syntax trees or token shingles and manually audit near the cutoff. Test sensitivity to grouping. Preserve variation within a family as paired evidence. Duplicate all rows uniformly as a negative control.

**Report** micro, equal-family and plausible traffic-weighted performance, naive and clustered uncertainty, selection stability, excess exposure of the selected system and external utility. Disagreement across weights is useful information. If only interval widths change, publish the uncertainty result without claiming inflated accuracy.

---

**13 / Observation 09 / Optimization**

## Does the agent add value?

_Agent-guided rule repair for anonymization already exists. The open question is which part of the optimization procedure generalizes under a fixed budget._

### Closest evidence

SystemT used provenance to recommend extraction-rule refinements [09](https://www.vldb.org/pvldb/vol3/R52.pdf). RuleChef uses LLM feedback to edit executable rules and evaluates on TAB [54](https://aclanthology.org/2026.groundlm-1.41.pdf). Its preliminary ablation separates formatted and semantic entity groups.

| RuleChef, Table 3                | Format F1 | Semantic F1 | Calls |
| -------------------------------- | --------- | ----------- | ----- |
| Holdout acceptance               | 83.5      | 44.4        | 14    |
| Agent coordination, 3 iterations | 80.9      | 35.9        | 19    |
| Agent coordination, 8 iterations | 81.7      | 47.8        | 33    |

These runs vary in cost and are nondeterministic. They do not establish an agent effect. MAC updates natural-language PII rules [55](https://arxiv.org/html/2603.15968v1). AlphaEvolve uses staged evaluators for code search [56](https://arxiv.org/pdf/2506.13131). Automated repair and recent SWE-bench studies document overfitting to visible tests [58](https://squareslab.github.io/materials/SmithOverfitting2015.pdf) [59](https://arxiv.org/pdf/2511.16858).

### Strongest objection

**The agent had a stronger evaluator, more attempts, hidden human help or repeat access to the test set.** Caching accelerates search. It can also silently evaluate stale features. A historical sequence of successful patches cannot isolate optimizer quality.

### Decisive test

Compare non-LLM local search, a scripted LLM repair loop and an autonomous coding agent in the same edit space. Cross each with aggregate-only acceptance versus a paired regression constraint. Match evaluator calls, data access, initial code, tools and cost ceilings. Include the unchanged baseline, rejected candidates and failed runs. Separately label an unrestricted engineering comparison.

Use synthetic developer fixtures and an independent external collection [13](https://huggingface.co/datasets/SporeLabs/scrub-benchmark). Run a five-seed pilot per cell, then size confirmation from run variability. Optimize on development families. Select once on a distinct inner panel. Open the fresh outer panel once for the prespecified analysis. Replay each winner from clean inputs. Audit random rejected edits too. Compare the same proposals under both gates to isolate acceptance from adaptive search.

**Report** unseen exposures, recoveries, safe edits, task success, calls, money, time, invalid edits and variability across independent search runs. Pair runs by initial conditions. Treat families and optimizer runs as distinct uncertainty sources. One trajectory is a case study.

---

**14 / Data / External checks**

## What the public datasets can support

_Use technical data for relevance, a linked corpus for propagation and newly authored fixtures for controlled interventions. No one resource supplies all three._

| Resource                                                                                                                                                                                              | What is available                                                                                                        | Use and limitation                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDLog [47](https://arxiv.org/pdf/2505.14976) [repository](https://github.com/mooselab/SDLog)                                                                                                          | 32,000 lines, 16 LogHub datasets, 1,363 templates. Apache has 6 templates, Mac 341.                                      | Audit token-to-character mapping and which IDs or paths are in scope. Group by system and template. Add links manually. Keep training overlap visible.         |
| Scrub [12](https://huggingface.co/SporeLabs/scrub) [13](https://huggingface.co/datasets/SporeLabs/scrub-benchmark)                                                                                    | Synthetic terminal and agent sessions, logs, code and config. Card lists 100 headline documents and 710 used for tuning. | Test benign look-alikes and role collisions. Strip markup first. Reannotate identities and score full content. The authors’ split is specific to their system. |
| Privy [32](https://huggingface.co/datasets/beki/privy) and [Pixie](https://blog.px.dev/detect-pii/)                                                                                                   | OpenAPI-derived JSON, SQL, XML and HTML. Example includes template ID.                                                   | Build comparable events from the same schema. Different files in the release need not be paired. Check loader and template provenance.                         |
| PII-TRACE [26](https://arxiv.org/pdf/2609.22200) [27](https://huggingface.co/datasets/perplexity-ai/PII-TRACE)                                                                                        | Paper describes 13,148 reconstructed conversations. Public card lists 500, with 50 negatives.                            | Test long-range context. Recover or add links before identity evaluation. Keep turns together.                                                                 |
| Tonic PrivacyBench [44](https://huggingface.co/datasets/TonicAI/Privacy-Bench/blob/main/README.md)                                                                                                    | 21 synthetic workspaces with rosters. Human labels cover subsets of six workspaces.                                      | Test consistent substitution across files. Sample workspaces intact. Generated labels are incomplete for estimating precision.                                 |
| TAB [14](https://aclanthology.org/2022.cl-4.19.pdf) and RedactionBench [37](https://arxiv.org/abs/2606.18782) [62](https://huggingface.co/datasets/RedactionBench/RedactionBench/blob/main/README.md) | Legal coreference and risk labels, plus a separate contextual benchmark covering 200 documents.                          | Use as transfer checks. Do not copy the latter’s all-document threshold fitting into a confirmation protocol. Check redistribution rights.                     |
| REDACT [28](https://aclanthology.org/2026.emnlp-industry.204.pdf) and AdvPIIBench [30](https://huggingface.co/datasets/roei-ar/AdvPIIBench/blob/main/README.md)                                       | Controlled generation and grouped variants. The latter lists 80,936 positives including 1,208 baselines.                 | Use shared inputs as blocks. Verify availability of paired output versus generator support. Validate offsets and separate hostile from ordinary variants.      |

**Highest-value addition.** Ask independent maintainers to reproduce familiar faults using invented identities and real serialization code. Retain the expected diagnosis. Describe these as reconstructed incidents. Estimating field incidence requires authorized logs sampled from the target workload.

---

**15 / Methods / Statistics**

## Count independent evidence

_The comparison is paired. The sampling unit depends on the claim. Ten thousand mutations of one event remain one event for generalization to new events._

### Define the population before the interval

A family contains the generating schema, base scenario and related descendants. For project transfer, the project is the top unit. Register the target as random event, random project or fixed software suite. A convenience panel cannot identify a universal deployment rate. Give per-project estimates and leave-one-project-out sensitivity when projects are few.

Build a lineage ledger before splitting. If templates and identity pools cross, assign pools disjointly in advance or use connected components of a leakage graph. Report giant components. Run crossed seen/unseen panels as separate estimands. Do not randomly scatter siblings, translations or counterfactuals across partitions.

### A practicable analysis

Resample whole families with replacement, keeping systems, updates and all variants paired. For each of 5,000 or more replicates recompute ratios, utility, winners and differences from raw counts. Show 95% intervals, number of independent groups, dispersion and event counts. Never treat undefined conditional ratios as zero. For stratified designs resample within strata and restore the target weights [51](https://arxiv.org/pdf/2411.00640) [60](https://aclanthology.org/P18-1128.pdf).

Exact McNemar tests use discordant independent binary pairs and address directional imbalance, not whether any regression exists. For bundles use one prespecified outcome per independent family or a justified cluster procedure. Predeclare one primary contrast per study. Use Holm adjustment for a small secondary family, label broad searches exploratory, and report effect sizes even for null results.

### Can a small project see rare events?

With zero failures in n independent, comparable Bernoulli trials, the one-sided 95% upper limit is 1 − 0.05^(1/n). At 100 trials it is 2.95%, at 300 about 0.99%, and at 3,000 about 0.10%. A family-level bound concerns the chance of any failure in a family of the specified size. A zero-event bootstrap cannot supply this bound.

**Plan with a pilot.** Estimate discordant counts, within-family dependence and utility variation. Simulate the intended clustered comparison under a minimum worthwhile effect and expand independent families until precision is useful. If infeasible, report witnesses and bounds. Do not promise safety from a passing suite.

---

**16 / Rank 1 / Primary study**

## When one prediction exposes another identity

_Contribution potential high. Feasibility high with cached candidates. Publication potential highest if the causal effect transfers beyond Leshy or a fix survives a demanding utility comparison._

### Minimum convincing design

**Question.** How often does removing an adjudicated benign prediction change a separate identity from fully suppressed to exposed? Predeclare the at-risk identity set under the original full run. Use all adjudicated benign deletions in the ordinary panel as the denominator, even where no remote match exists. Count those causing any remote loss. Give the rate per sampled bundle too, including bundles with no eligible deletion.

**Sample.** Pilot on 30 independent families. For confirmation, aim initially for 100–150 new families drawn from at least three source types, including human-built records from external projects. Estimate event yield in the pilot before fixing the confirmation size. Keep a second enriched suite for bridges and repeated-value collisions. Never pool its frequency with the ordinary panel.

**Systems.** Freeze Leshy, one independently maintained pipeline with a verified repeat mechanism such as Scrub [12](https://huggingface.co/SporeLabs/scrub), and transparent controls. Run at least two distinct detector families. If the second pipeline cannot be instrumented, report its black-box behavior separately. A wrapper with Leshy’s resolver is no independent replication.

**Interventions.** Delete one candidate from a frozen run. Reinsert it as a reversibility check. Cross its local and propagation roles. Match sham deletions. Separately insert exact, partial and bridge spans. Delta-debug minimal witnesses [61](https://www.st.cs.uni-saarland.de/publications/details/zeller-tse-2002/), preserving validity and corroborating them on original full inputs. Audit all harmful cases and a blinded random sample of unaffected controls.

### What makes the paper more than a bug report

Compare a fixed admitted mask union with independent typed rendering, a high-confidence protected core, and typed propagation with separate seed and mask eligibility. Score alias precision, technical damage, abstention and actual diagnosis. The baseline that masks everything must lose on utility.

**Decision rule.** Seek reproducible traces in independent families and a reduction in held-out newly exposed identities at a prespecified utility margin. For example, require the upper 95% bound on added must-keep damage to stay below an agreed one-point margin. If only a known bridge bug survives, submit a regression suite or engineering note. If no remote case survives, report the upper bound and the conditions excluding it.

---

**17 / Rank 2 / Paired benchmark**

## Same debugging event, different protection

_Contribution potential high with a validated equivalence oracle. Feasibility medium to high. Publication potential high for an open benchmark spanning independent software stacks._

### Minimum convincing design

**Question.** Holding the policy and underlying event fixed, how often does a valid reserialization expose an originally protected identity? Make one ubiquitous transformation primary, such as compact to indented JSON with keys and values unchanged. Predeclare one unrelated-suffix contrast separately. Do not choose the most damaging variant after running the benchmark.

**Sample.** Start with 120 separately sourced event families across three stacks, for example Rails exception reports, JVM stack traces and Python API logs with equivalent JSON envelopes. Include valid negative events, repeated identities and technical look-alikes. Build six rendering conditions in total, then add three suffix controls to the reference. This is 1,080 inputs per system before repeats. Split by family and reserve a new serializer or project for transfer.

**Systems.** Run rules alone, [GLiNER2-PII](https://huggingface.co/fastino/gliner2-privacy-filter-PII-multi) or [OpenAI Privacy Filter](https://huggingface.co/openai/privacy-filter), [Presidio](https://presidio.dataprivacystack.org/api/anonymizer_python/) with a pinned local NLP engine, Leshy and a parser-first ablation. Freeze score thresholds on development data. Include field-oracle rendering on cases with exact maps. Recompute inference for every altered byte sequence. Audit repeats on a fixed sample of identical inputs and all discordant cases.

**Mechanism.** Identify the first divergence using the original-to-decoded maps, tokenization, window coverage, scores, resolver and output. Replay downstream stages with equivalently projected oracle candidates to test whether a model-level change is necessary. A change at one stage need not be sufficient for the loss.

### Success and failure criteria

Compare full-text, per-record and two-channel processing that sends both raw structure and decoded values to detection. Ensure all candidates return to original coordinates. Restore relevant context deliberately and measure cases where isolation hurts. Plot regression and recovery by distance and format, with family-paired intervals.

**Decision rule.** Require reviewed equivalence, a held-out format or stack and a mitigation evaluated against a real diagnostic task. If only offsets fail, publish a measurement audit or parser test set. If only synthetic outliers fail, label it a stress benchmark. Neither outcome supports a general NER instability claim.

---

**18 / Rank 3 / Model selection**

## Which benchmark picks the safer system?

_Contribution potential medium to high. Feasibility high with 11 frozen models. Publication potential depends on showing a downstream decision changes on independent data._

### Minimum convincing design

**Question.** At equal labeling cost, does sampling more independent families and evaluating the full pipeline select a redactor with fewer exposed identities on unseen projects? The primary contrast is the paired difference between winners chosen by two prespecified policies, deployed in the same full pipeline.

**Cross two factors.** Select using standalone or full-system coverage. Independently sample many variants of few families or few variants of many families. For example, compare 20 families × 12 variants with 80 × 3, both 240 examples. Also report actual authoring and review minutes. Keep calibration and scoring budgets equal. As a sensitivity check, hold cost in minutes fixed instead of row count. Include rules alone, residual coverage after rules and a default model fixed in advance.

**Design.** Precompute all 11 models on a shared development bank. Repeatedly draw matched selection panels, keeping case mix comparable. Freeze the resulting choices and the analysis before scoring the external data. An initial external target is 100 or more fresh families, including independently created cases and distinct project sources. Do not allow the outer outcomes back into the selector.

**Analysis.** Show standalone versus hybrid rank matrices, pairwise reversals, frequency of selecting each model, paired absolute losses per 1,000 identities, and safe-content loss. Resample development and confirmation families separately and rerun selection inside each replicate. Reusing the same outer panel does not create independent trials.

### Guard against the winner’s curse

The empirical best on the outer panel is an optimistically selected comparator. Label regret to that oracle descriptive. For causal comparisons prioritize the frozen selectors, or use separate outer folds for oracle selection and evaluation. Report ties within a utility and privacy margin chosen before measurement.

**Decision rule.** If the same candidate wins under all credible sampling plans, report robustness and savings from a smaller panel. If only the ranking changes within noise, fold this result into paper 1. Add agents only after the simple selection experiment works, with the factorial controls on page 13.

---

**19 / Further experiments**

## Five experiments worth the extra effort

_Each design distinguishes explanations that can look identical in a benchmark average. The first two need little new model inference._

### 1 A release history the recipient keeps

Replay historical updates on the same fixtures, then give a simulated recipient one output, two successive outputs, or the whole history. Fix recipient knowledge. Count accumulated exposed values, new identity links and joint recovery of fragments. Compare stable versus per-share aliases. Prior disclosures cannot be undone. Composition is well known in tabular privacy [20](https://arxiv.org/pdf/0803.0032), and trace evidence can become more identifying after competing matches disappear [45](https://arxiv.org/pdf/2611.20389).

### 2 A stronger test for a beneficial error

Find two individually redundant benign seeds, neither harmful to remove alone. Delete both, then restore each independently. Block edges in the propagation trace and verify which restore masking. Compare same-value homographs, normalized variants, genuine aliases and lexically disjoint seeds. Enumerate pairs only within small influence neighborhoods. Report how many candidates were screened. This uses database causality ideas [10](https://www.vldb.org/pvldb/vol4/p34-meliou.pdf) without asserting a new causality theory.

### 3 A runtime crossover with the model frozen

On a small balanced panel, hold model weights, tokenizer, precision, batching and decoder constant across two runtimes where possible. Vary one factor at a time. Compare raw scores, decision margins, accepted spans and newly exposed identities. Swap each runtime’s score tensor into a shared decoder. Put quantization in a separate arm. If precision or graph conversion cannot be matched, call it a deployment comparison.

### 4 Can a developer still locate the fault?

Plant a wrong-user join, a case-sensitive path mismatch and a missing-versus-null error. Ask blinded reviewers to select the cause and supporting field. Randomize clean, typed, numbered and realistic outputs across reviewers. Include unbroken controls. Hold the detection mask fixed, then vary detector quality. Existing trace work already shows that links between full and partial values matter [45](https://arxiv.org/pdf/2611.20389) [46](https://arxiv.org/html/2612.23685v1). Generalize to standard stack traces and structured payloads.

### 5 A deliberately misleading benchmark

Duplicate every row equally and confirm that scores stay fixed while naive uncertainty shrinks. Next oversample only one easy schema and check whether the selected model flips. Restore family weights. This distinguishes mistaken precision from changed target weights without any additional inference.

---

**20 / Publication strategy**

## Where each result belongs

_These rankings reflect scientific leverage, feasibility for a small team and fit with established audiences. They are judgments, not acceptance probabilities or live calls._

| Study                     | Scientific contribution                      | Feasibility                                               | Publication case                                            |
| ------------------------- | -------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| 1. Candidate interactions | Highest if the remote mechanism replicates   | High for replay, medium for an independent implementation | Strong with a usable intervention protocol and a tested fix |
| 2. Equivalent events      | High if equivalence and stage are verified   | Medium to high, fresh inference needed                    | Strong with a reusable cross-stack benchmark                |
| 3. System selection       | Medium to high if development choices change | High for cached scoring, medium for external validation   | Moderate, stronger with evidence of costly wrong choices    |

### Match the venue to the evidence

**Software testing.** [ISSTA](https://conf.researchr.org/track/issta-2026/issta-2026-research-papers) fits a general intervention or metamorphic testing method with independent replications. [ASE](https://conf.researchr.org/track/ase-2026/ase-2026-research-track) fits an automated test generator or a convincing optimizer comparison. The [MET workshop](https://ieeecompsac.computer.org/2026/met-2026/) is a practical target for validated relations and reduced examples.

**Language and privacy.** [EMNLP](https://2026.emnlp.org/calls/main_conference_papers/) fits a broadly useful evaluation resource or robust NLP result. [PrivateNLP](https://aclanthology.org/events/privatenlp-2026/) and [CALD-pseudo](https://aclanthology.org/events/caldpseudo-2026/) fit targeted masking and pseudonymization studies. [PoPETs](https://petsymposium.org/cfp27.php) is a stretch target if a credible recipient model, linkage evidence and a meaningful defense accompany the engineering results.

**Applied tracks.** [ACL Industry](https://2026.aclweb.org/calls/industry_track/), [EMNLP Industry](https://2026.emnlp.org/calls/industry_track/) and [ICSE SEIP](https://conf.researchr.org/track/icse-2026/icse-2026-software-engineering-in-practice) become stronger with real users, release decisions and measured debugging outcomes. ACL’s 2026 call explicitly allowed noncommercial developers. A synthetic-only benchmark needs a research or workshop case. Check the next edition’s eligibility and publication rules.

### Weak standalone submissions

Eleven models on a private synthetic leaderboard, a single regex collision, one dramatic suffix, a list of ambiguous words, faster cached inference, or a before/after agent success story would be weak alone. So would a claim that realistic replacements ensure privacy. Publish these as ablations, artifacts or release notes. Split papers only for independent questions and evidence.

---

**21 / Execution plan**

## A low-compute research program

_Spend the first budget on tracing and annotation. A cheaper model sweep cannot tell you that the scoring script exposed the wrong occurrence._

### First pass / existing work

Inventory the 11 models, their exact revisions, tokenizers, runtimes, quantization, decoder settings, label maps and benchmark access history. Classify data as exploration, selection, confirmation or external test according to actual access. If an agent, prompt writer or developer saw scores that influenced a later change, mark that set as development for that claim.

Create an immutable replay bundle per document. Record original offsets, fixed candidates before and after each filter, scores, evidence sources, overlap edges, alias links, winners, rendered edits and reason codes. Keep raw logs, maps and identifiable traces offline with limited retention. Publish only deliberately safe fixtures, aggregate results and reproduction commands.

### Second pass / cheap falsification

Start with two different models and 30 families. Exhaust single deletions, replay genuine additions and run the four seed conditions. Count unique families and inspect every remote case. Have an independent adjudicator check a blinded mix of positive cases and matched controls. If the result disappears, move to paired representation testing before buying more inference.

Cache only stages whose full inputs are unchanged. Include source bytes, model and tokenizer revision, preprocessing, context windows, runtime, precision and decoding in the relevant keys. Keep a clean execution path. Recompute winners from raw inputs and audit a random replay sample. A stale cache invalidates affected contrasts.

### Third pass / independent confirmation

Preregister the policy, primary comparison, stopping rule, utility margins, exclusion rules and group split manifest. Have a separate maintainer or locked runner hold the new data. Compare a frozen baseline and fix on fresh sources. If a serious issue requires a patch, record the failed attempt and obtain new confirmation data for the revised claim.

**Release package.** Include a small human-readable witness suite, generator, lineage manifest, scoring tests, per-family paired tables, trial logs and dependency lockfiles. Provide a CPU path with public weights where licensing permits. Report setup time, CPU time, memory, wall time and agent costs separately. Never send private diagnostics to external agents for convenience.

---

**22 / Scope and verification**

## How the evidence was checked

_Targeted scoping review through 19 December 2026. The aim was to find prior examples that would defeat broad novelty claims and to identify experiments that distinguish remaining explanations._

### Retrieval and screening

Searched web and full-text arXiv indexes for work in clinical de-identification, PII masking, information extraction, model updates, software testing, synthetic evaluation and code improvement. Followed leads to ACL Anthology, proceedings, publisher articles, author manuscripts, repositories and dataset or model cards. Included nonacademic artifacts when they documented prior behavior or a reusable control. Excluded generic recommendations without a specific method or observation.

| Search family            | Representative search terms                                                                                                             |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Resolution and influence | PII overlap merge, non-monotonic redaction, propagation, collective extraction, spanner consolidation, tuple causality, rule refinement |
| Stability and privacy    | NER append unrelated sentence, metamorphic testing, repeated identifiers, character containment, negative flips, subject inference      |
| Debugging and ambiguity  | PII logs, trace redaction, OpenAPI, structured sanitization, Unicode offsets, name bias, selective prediction, diagnostic utility       |
| Evaluation and search    | Template-disjoint NER, correlated prompts, cluster errors, adaptive holdouts, test overfitting, agents refining anonymization rules     |

### Limits on the conclusions

The register links 64 items. Entries distinguish papers, preprints, authored technical documentation and abstracts. I checked the indicated passages or tables for the claims used. For [21](https://pubmed.ncbi.nlm.nih.gov/31390016/) [37](https://arxiv.org/abs/2606.18782) [63](https://arxiv.org/abs/2609.03464) I rely on abstracts and for [61](https://www.st.cs.uni-saarland.de/publications/details/zeller-tse-2002/) the authors’ summary. Sources linked separately in the text provide supplemental software, venue or background information.

This is a qualitative assessment, without a preregistered search protocol, exhaustive database export, formal risk-of-bias score or independent reproduction of published results. Recent manuscripts and mutable cards can change. Verify revisions and refresh the closest searches before submission. No publication priority or real-world leak rate can be inferred from silence in this search.

**Use the register.** Bracketed numbers and source titles are clickable. The CSV includes observation mappings and verification limits. Where a claim rests on engineering documentation, cite it as documented behavior and independently reproduce the effect before reporting a performance result.

---

## Annotated primary sources

**01 · edgepii · 2026** · Design record\
[ADR 0005. Resolve direct conflicts without discarding disjoint spans](https://raphaelmansuy.github.io/edgepii/doc-overlap-policy/)\
Problem and decision, Nov 5. A losing bridge suppressed a disjoint identifier in an injected case. No incidence estimate.

**02 · fa-redact** · Software docs\
[fa-redact package documentation](https://pypi.org/project/fa-redact/)\
§9, explicit type priority. A nested card can win and leave an email suffix exposed. This policy is opt-in.

**03 · Sikkema · 2026** · Engineering study\
[Benchmarking Open-Source PII Detection Across Domains (1/2)](https://www.albertsikkema.com/python/security/privacy/2026/06/01/benchmarking-open-source-pii-detection.html)\
Does Regex Help? and scoring. Attributes F1 loss to displacement. Relaxed span scoring cannot establish final exposure.

**04 · Amarilli et al. · 2024** · ICDT\
[Skyline Operators for Document Spanners](https://drops.dagstuhl.de/storage/00lipics/lipics-vol290-icdt2024/LIPIcs.ICDT.2024.7/LIPIcs.ICDT.2024.7.pdf)\
Introduction and definitions. Consolidation removes dominated extractions. Loss of a tuple need not uncover text.

**05 · Kim, Heider & Meystre · 2020 proceedings** · AMIA\
[Comparative Study of Various Approaches for Ensemble-based De-identification of Electronic Health Record Narratives](https://pmc.ncbi.nlm.nih.gov/articles/PMC8075417/)\
Voting methods and Table 5. Voting resolves overlaps and can deteriorate with added models. Thresholds are fitted by configuration.

**06 · Sundrelingam et al. · 2025** · JAMIA Open\
[pyDeid: an improved, fast, flexible, and generalizable rule-based approach for deidentification of free-text medical records](https://academic.oup.com/jamiaopen/article/8/1/ooae152/7966802)\
Step 2, Prune PII. Ambiguity pruning precedes containment and partial-overlap union. No global proof.

**07 · Neamatullah et al. · 2008** · BMC Med Inform Decis Mak\
[Automated de-identification of free-text medical records](https://link.springer.com/article/10.1186/1472-6947-8-32)\
Names, fourth mechanism. Rescans notes with names found for that patient. A mechanism for remote dependence.

**08 · Finkel, Grenager & Manning · 2005** · ACL\
[Incorporating Non-local Information into Information Extraction Systems by Gibbs Sampling](https://aclanthology.org/P05-1045.pdf)\
§§5–7, Tables 5–6. Distant predictions interact via nonlocal constraints. No redaction endpoint.

**09 · Liu et al. · 2010** · PVLDB\
[Automatic Rule Refinement for Information Extraction](https://www.vldb.org/pvldb/vol3/R52.pdf)\
§§4–6, example on p. 591. Provenance predicts collateral losses from removing a dictionary entry, a shared change.

**10 · Meliou et al. · 2010** · PVLDB\
[The Complexity of Causality and Responsibility for Query Answers and non-Answers](https://www.vldb.org/pvldb/vol4/p34-meliou.pdf)\
Definition 2.1. Tuple deletion and contingency sets formalize dependence. Used here as an analogy.

**11 · Deleger et al. · 2013** · JAMIA\
[Large-scale evaluation of automated clinical note de-identification and its impact on information extraction](https://academic.oup.com/jamia/article/20/1/84/2909298)\
Discussion, error analysis. Both annotators had missed ten apparent false positives. Gold disjointness needs review.

**12 · SporeLabs** · Model card\
[SporeLabs/scrub](https://huggingface.co/SporeLabs/scrub)\
Model and rules. Documents a small model with rule precedence and repeat propagation. Verify pinned code.

**13 · SporeLabs** · Dataset card\
[SporeLabs/scrub-benchmark](https://huggingface.co/datasets/SporeLabs/scrub-benchmark)\
Sets, metrics and construction. 810 synthetic documents with decoys, including technical text. No independent field trial.

**14 · Pilán et al. · 2022** · Computational Linguistics\
[The Text Anonymization Benchmark (TAB): A Dedicated Corpus and Evaluation Framework for Text Anonymization](https://aclanthology.org/2022.cl-4.19.pdf)\
§§5–6, linking and evaluation. All mentions must be masked for entity recall. Direct and quasi-identifiers differ.

**15 · Xie et al. · 2021** · ACL-IJCNLP\
[Regression Bugs Are In Your Model! Measuring, Reducing and Analyzing Regressions In NLP Model Updates](https://aclanthology.org/2021.acl-long.515.pdf)\
§2, Table 1. Better aggregate scores coexist with correct-to-wrong changes. Denominator is all items.

**16 · Cai et al. · 2022** · NeurIPS\
[Measuring and Reducing Model Update Regression in Structured Prediction for NLP](https://papers.neurips.cc/paper_files/paper/2022/file/7af8e3dfefe6e3141144197b8fa44f79-Paper-Conference.pdf)\
§3.1. Tracks flips in substructures even if overall output was wrong. Applicable to identity changes.

**17 · Weatherhead et al. · 2026** · Frontiers in Digital Health\
[Clinical text de-identification with locally deployed open-weight large language models: a real-world evaluation of discharge notes](https://pmc.ncbi.nlm.nih.gov/articles/PMC13851892/)\
§§2.7, 3.2, Fig. 2. High character recall and incomplete notes coexist. Three executions share 100 notes.

**18 · Kumar et al. · 2026** · Findings of EMNLP\
[LeakageBench: Document-Level Leakage Risk for Redacting Personally Identifiable Information in Document Images](https://aclanthology.org/2026.findings-emnlp.2350.pdf)\
§3.4, Tables 3–4. Group and document leakage are established, with spatial matching in images.

**19 · Oh et al. · 2026** · ACL\
[Subject-level Inference for Realistic Text Anonymization Evaluation](https://aclanthology.org/2026.acl-long.778.pdf)\
Eqs. 1–2, §4.2, Table 4. High entity masking coexists with low protection under a specified inference evaluator.

**20 · Ganta, Kasiviswanathan & Smith · 2008** · Author manuscript\
[Composition Attacks and Auxiliary Information in Data Privacy](https://arxiv.org/pdf/0803.0032)\
§2.1. Overlapping tabular releases can interact. A literal union of leaks is a simpler risk.

**21 · Carrell et al. · 2019** · JAMIA, abstract\
[The machine giveth and the machine taketh away: a parrot attack on clinical text deidentified with hiding in plain sight](https://pubmed.ncbi.nlm.nih.gov/31390016/)\
Abstract, Results. A detector flagged both residual originals and replacements. Recognition differs from linkage.

**22 · Luoma & Pyysalo · 2020** · COLING\
[Exploring Cross-sentence Contexts for Named Entity Recognition with BERT](https://aclanthology.org/2020.coling-main.78.pdf)\
Abstract and experiments. Extra sentence context can improve NER. Blanket isolation can cost useful information.

**23 · Schweter & Akbik · 2020** · Preprint\
[FLERT: Document-Level Features for Named Entity Recognition](https://arxiv.org/pdf/2011.06993)\
§4.1, Table 3. Document-boundary ablation changes NER scores. It does not fix a model and append a suffix.

**24 · Yang, Wu & Zhao · 2024** · LREC-COLING\
[Attack Named Entity Recognition by Entity Boundary Interference](https://aclanthology.org/2024.lrec-main.153.pdf)\
§2.1, Fig. 2. Inserting a surname changes recognition of the full name elsewhere. Lexical overlap matters.

**25 · Ribeiro et al. · 2020** · ACL\
[Beyond Accuracy: Behavioral Testing of NLP Models with CheckList](https://aclanthology.org/2020.acl-main.442.pdf)\
Table 3, comprehension tests. An irrelevant sentence is an invariance test for comprehension, a methodological precedent.

**26 · Zhang et al. · 2026** · Preprint\
[PII-TRACE: A Benchmark for Context-Aware PII Detection in Multi-Turn LLM Conversations](https://arxiv.org/pdf/2609.22200)\
§§3–4, Fig. 1, Appendix D, Table 8. Repeated-identifier consistency depends strongly on window policy. It is not a suffix experiment.

**27 · Perplexity AI** · Dataset card\
[PII-TRACE public release](https://huggingface.co/datasets/perplexity-ai/PII-TRACE)\
Dataset summary and schema. Public subset has 500 conversations and 2,653 spans. Check or add identity links.

**28 · Vats et al. · 2026** · EMNLP Industry\
[REDACT: A Systematically Controlled Multilingual Benchmark for Personal Information Detection](https://aclanthology.org/2026.emnlp-industry.204.pdf)\
§3.3, Limitations, Appendix G. Seven formats and a fixed-content paired mode. Quantitative paired effects are deferred.

**29 · OpenAI · 2026** · Technical report\
[Model Card for OpenAI Privacy Filter](https://cdn.openai.com/pdf/c66281ed-b638-456a-8ce1-97e9f5264a90/OpenAI-Privacy-Filter-Model-Card.pdf)\
§7.5.4, Tables 10–11. Reports stress slices such as spacing and line breaks. Slice recall is not paired causal loss.

**30 · Arpaly & Birman** · Dataset card\
[AdvPIIBench](https://huggingface.co/datasets/roei-ar/AdvPIIBench/blob/main/README.md)\
Composition and limitations. Groups variants by base input. Unmapped normalization invalidates offsets in many rows.

**31 · Unicode Consortium** · Standard annex\
[Unicode Standard Annex #15: Unicode Normalization Forms](https://unicode.org/standard/reports/tr15/)\
§§1, 10. Canonical and compatibility equivalence differ. Software can still compare raw bytes.

**32 · beki / Privy** · Dataset card\
[Privy synthetic protocol traces](https://huggingface.co/datasets/beki/privy)\
Dataset description and example. OpenAPI-derived JSON, SQL, XML and HTML. Template IDs are a starting point for grouping.

**33 · Zhou et al. · 2023** · SSDBM\
[Privacy-Preserving Redaction of Diagnosis Data through Source Code Analysis](https://arxiv.org/pdf/2409.17535)\
§§2–3, Table 1. Links source data flow to Spark logs in three applications. Assumes privileged inputs.

**34 · Pham et al. · 2026** · FAccT\
[Can Large Language Models Really Recognize Your Name?](https://arxiv.org/pdf/2505.14549)\
§5, Tables 1–2. Ambiguous names trouble people and models. This does not establish irreducible error.

**35 · Peng et al. · 2024** · UnImplicit\
[Different Tastes of Entities: Investigating Human Label Variation in Named Entity Annotations](https://aclanthology.org/2024.unimplicit-1.7.pdf)\
§5, Table 2. Annotation revisions include guideline changes, ambiguity and mistakes. Selected disagreements only.

**36 · Chaudhuri / Datadog · 2026** · Engineering article\
[Detect human names in logs with ML in Sensitive Data Scanner](https://www.datadoghq.com/blog/human-name-detection/)\
Discussion of false positives. Cassandra and Jenkins collide with technology names. A use case, without prevalence evidence.

**37 · Brynjólfsson et al. · 2026** · Preprint, abstract\
[RedactionBench](https://arxiv.org/abs/2606.18782)\
Abstract. Mandatory, contextual and safe labels receive different agreement. This concerns policy too.

**38 · Xin et al. · 2021** · ACL-IJCNLP\
[The Art of Abstention: Selective Prediction and Error Regularization for Natural Language Processing](https://aclanthology.org/2021.acl-long.84.pdf)\
Eqs. 3–4, Fig. 2. Selective risk and coverage support review policies. Human review has its own error rate.

**39 · Kline et al. · 2026** · J Healthcare Inform Res\
[Uncertainty-Aware LLM Detection and Redaction of Private Health Information in Clinical Notes](https://link.springer.com/article/10.1007/s41666-026-00262-8)\
Methods, uncertainty and cohort. Evaluates uncertainty and over-redaction with a small held-out authentic cohort. Domain specific.

**40 · Katz-Brown et al. · 2011** · EMNLP\
[Training a Parser for Machine Translation Reordering](https://aclanthology.org/D11-1017.pdf)\
Table 4 and discussion. Higher parsing accuracy can accompany worse downstream reordering. Direct analogy.

**41 · Kocaman, Ul Haq & Talby · 2023** · ML4H Findings\
[Beyond Accuracy: Automated De-Identification of Large Real-World Clinical Text Datasets](https://arxiv.org/pdf/2312.08495)\
§§3.1.4–5, 5.3. Prioritized chunk merging, rules and consistent substitutes already coexist in a pipeline.

**42 · Falcão & Canedo · 2026** · Empirical Software Engineering\
[Evaluating foundation model integration strategies for detecting PII in java software engineering pipelines](https://link.springer.com/article/10.1007/s10664-026-10919-y)\
§§3–4, RQ2, Table 3. Judges remove baseline true positives on synthetic Java. Scoring uses normalized label-value pairs.

**43 · Uenal · 2026** · Preprint\
[Swiss-Bench PII (SBP-004): HelveticPII, a Multi-Layer Benchmark for Offline Multilingual Swiss Document Redaction Beyond Flat-Text NER](https://arxiv.org/pdf/2612.20774)\
Verifier comparison, PDF p. 24. Verifier changes can improve aggregate leakage and hurt F2. These endpoints use different scopes.

**44 · Tonic AI** · Dataset card\
[PrivacyBench for semi-structured exports](https://huggingface.co/datasets/TonicAI/Privacy-Bench/blob/main/README.md)\
Dataset overview, metrics, baseline results. Linked synthetic identities and agent pipelines. Combined scoring includes judged synthesis quality.

**45 · Xu et al. · 2026** · Preprint\
[Where the Evidence Lives: Measuring Privacy and Diagnosability of Exported AI-Agent Traces](https://arxiv.org/pdf/2611.20389)\
Table I, §IV.B–C. Removing competing matches can make a surviving trace more linkable. This is inference risk.

**46 · Anne, Anantaneni & Chalavadi · 2026** · Preprint v1\
[When Redaction Breaks Debugging: Measuring and Mitigating Diagnostic Information Loss in LLM Agent Traces](https://arxiv.org/html/2612.23685v1)\
§§5.3–5.4, Table 6, Fig. 3. Diagnostic gains from fragment links depend on detector quality in a synthetic task.

**47 · Aghili et al. · 2025** · Preprint version\
[SDLog: A Deep Learning Framework for Detecting Sensitive Information in Software Logs](https://arxiv.org/pdf/2505.14976)\
§§3.1–3.3, Table 2, §4. 32,000 lines but 1,363 templates. Token labels need a policy crosswalk and identity annotation.

**48 · Babl et al. · 2025** · Findings of ACL\
[Random Splitting Negatively Impacts NER Evaluation: Quantifying and Eliminating the Overestimation of NER Performance](https://aclanthology.org/2025.findings-acl.504.pdf)\
§§4–7, Fig. 6. Entity overlap affects supervised evaluation. Frozen model selection differs from training.

**49 · Linjordet & Balog · 2020** · ICTIR\
[Sanitizing Synthetic Training Data Generation for Question Answering over Knowledge Graphs](https://krisztianbalog.com/files/ictir2020-synthetic.pdf)\
§5.1, Table 4. Novel template splits reduce synthetic QA performance. Domain and task differ.

**50 · Ailem et al. · 2024** · ACL\
[Examining the robustness of LLM evaluation to the distributional assumptions of benchmarks](https://aclanthology.org/2024.acl-long.560.pdf)\
pp. 10406–7 and experiments. Reweighting correlated prompts changes ranks. Weighting changes the question being answered.

**51 · Miller · 2024** · Preprint\
[Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations](https://arxiv.org/pdf/2411.00640)\
§2.2, Table 4. Empirical clustered errors differ from naive ones. The illustrative table before it is fictional.

**52 · TKNIKA & Ezpeleta Mendikute · 2026** · Model card\
[gliner2-PII-basque-v2](https://huggingface.co/tknika/gliner2-PII-basque-v2)\
Evaluation and in-template comparison. In-template and unseen-template F1 differ. Several distribution changes coincide.

**53 · Burkin · 2026** · Preprint\
[A local language model layered with rule-based and neural detectors for clinical text de-identification: an open-source toolkit and evaluation](https://arxiv.org/pdf/2611.12709)\
Abstract and reporting protocol. Paired patient bootstrap and an advantage concentrated on generated untyped names.

**54 · Kovács, Verdha & Recski · 2026** · GroundLM\
[RuleChef: Grounding LLM Task Knowledge in Human-Editable Rules](https://aclanthology.org/2026.groundlm-1.41.pdf)\
§§3, 4.1, 5.2, Table 3. Iterative executable rule repair on TAB, with nondeterminism and unequal model-call budgets.

**55 · Thareja et al. · 2026** · Preprint v1\
[MAC: Multi-Agent Constitution Learning](https://arxiv.org/html/2603.15968v1)\
§§3.2–3.3, Algorithm 1, §4.1. Agents update natural-language rules for private-span tagging. Small per-domain test sets.

**56 · Novikov et al. · 2025** · Technical report\
[AlphaEvolve: A coding agent for scientific and algorithmic discovery](https://arxiv.org/pdf/2506.13131)\
§2.4. Evaluator-guided code search supports multiple metrics and staged tests. No privacy guarantee.

**57 · Dwork et al. · 2015** · Author manuscript\
[Generalization in Adaptive Data Analysis and Holdout Reuse](https://arxiv.org/pdf/1506.02629)\
§5, Fig. 2. Adaptive access can overfit an ordinary holdout. This does not diagnose a particular test set.

**58 · Smith et al. · 2015** · ESEC/FSE\
[Is the Cure Worse Than the Disease? Overfitting in Automated Program Repair](https://squareslab.github.io/materials/SmithOverfitting2015.pdf)\
§4. Patches can overfit visible tests and regress elsewhere. A precursor to agent evaluation.

**59 · Ahmed et al. · 2026** · FSE Companion\
[Investigating Test Overfitting on SWE-bench](https://arxiv.org/pdf/2511.16858)\
§§4.2–4.3, Table 2. Patches passing generated tests can fail hidden tests. Findings concern software issue repair.

**60 · Dror et al. · 2018** · ACL\
[The Hitchhiker’s Guide to Testing Statistical Significance in Natural Language Processing](https://aclanthology.org/P18-1128.pdf)\
McNemar and paired bootstrap sections. Paired testing guidance. Dependent variants require a higher resampling unit.

**61 · Zeller & Hildebrandt · 2002** · IEEE TSE, author summary\
[Simplifying and Isolating Failure-Inducing Input](https://www.st.cs.uni-saarland.de/publications/details/zeller-tse-2002/)\
Authors’ publication page. Delta debugging reduces failure-inducing inputs. A reduced witness does not estimate frequency.

**62 · RedactionBench authors** · Dataset card\
[RedactionBench evaluation data](https://huggingface.co/datasets/RedactionBench/RedactionBench/blob/main/README.md)\
Threshold tuning, provenance and limitations. Leaderboard tunes on benchmark documents. Check original licensing and avoid tuning there.

**63 · Zafar & Nowaczyk · 2026** · Preprint, abstract\
[Mind the Gap: Robustness Risks in PII Detection Systems](https://arxiv.org/abs/2609.03464)\
Abstract. Seven natural-shift categories, three detector families and an iterative mitigation proposal.

**64 · Yu et al. · 2023** · ESEC/FSE\
[Automated Testing and Improvement of Named Entity Recognition Systems](https://arxiv.org/abs/2308.07937)\
TIN method and transformations. Transformed examples and prediction comparisons support NER testing and repair. Privacy is unscored.
