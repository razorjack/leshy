# Nym Small and GLiNER X-Small on new debugging documents

**Keep GLiNER X-Small as the desktop default.** The two pipelines left
identifying text in almost the same number of documents. Nym Small left
more names and organizations entirely exposed. GLiNER was faster, but
replaced much more unrelated text.

The December 17, 2026 run used the implementation at `4c1d97f`, after both
Nym campaigns. The [method and reproduction steps](method.md) describe
the frozen corpus, the third diagnostic pipeline and the limits of this
synthetic study. The [summary](summary.json) and [per-document scores](cases.csv.gz)
include all three pipelines. Neither campaign holdout was used.

## Privacy and preservation

| Outcome                                                 | Desktop GLiNER |   Tuned Nym |
| ------------------------------------------------------- | -------------: | ----------: |
| Positive documents with identifying text left, of 1,728 |     128 (7.4%) |  126 (7.3%) |
| Documents with at least one whole value exposed         |             58 |          95 |
| Documents with fragments only                           |             70 |          31 |
| Whole occurrences exposed, of 3,840                     |             58 |         103 |
| Whole person names exposed, of 1,824                    |             52 |          84 |
| Whole organizations exposed, of 864                     |              6 |          19 |
| Partial occurrences retaining letters or numbers        |             71 |          33 |
| Identifying letters and numbers exposed                 |            859 |       1,290 |
| Valid outputs with a clean control changed, of 576      |    259 (45.0%) | 112 (19.4%) |
| Excess UTF-16 units on positive documents               |          3,629 |         566 |
| Excess UTF-16 units on clean controls                   |          4,126 |         644 |
| Scan errors or integrity failures                       |              0 |           0 |

Repeated mentions count separately in occurrence totals. Of the 1,728
positive documents, 1,523 passed for both pipelines, 49 failed for both,
79 failed only for GLiNER and 77 only for Nym. The two-document gap changes
direction depending on the formats included. Removing any one of the 18
positive families leaves GLiNER ahead on whole occurrences by 33 to 55.
This is a sensitivity check on the observed examples, not a population
estimate. No complete addresses, email addresses or IPs were missed here.

| Language of generated cases | GLiNER documents with leaks / 576 | Nym documents with leaks / 576 | GLiNER whole occurrences | Nym whole occurrences |
| --------------------------- | --------------------------------: | -----------------------------: | -----------------------: | --------------------: |
| English                     |                                23 |                             49 |                       19 |                    38 |
| Polish                      |                                59 |                             47 |                       22 |                    41 |
| German                      |                                46 |                             30 |                       17 |                    24 |

Some formats use the same technical text with localized values. Nym exposed
fewer documents in the Polish and German groups, while GLiNER left fewer
whole occurrences exposed in all three groups.

## Where the difference comes from

- Nym did better on markup (0 documents with leaks against 8) and JSON
  containing another serialized event (4 against 13). For example, in
  `en/envelope/7`, GLiNER left a company name in a notification array.
- GLiNER did better on Markdown tables (3 against 17) and batch logs
  (0 against 6). In `en/markdown/1`, Nym replaced the email address but left
  the person's name. GLiNER covered both and also replaced the header
  `Email`. All 12 long batch documents passed for both.
- Both pipelines failed on the same 24 calendar documents. In
  `en/calendar/1`, irregular spacing left the whole attendee name exposed
  with GLiNER and part of it with Nym.
- Repetition matters for the clean controls. One SQL template with varying
  job numbers accounted for 96 of Nym's 112 alarms and 87 of GLiNER's 259.
  In `en/cleanDb/0`, GLiNER replaced `READY` as an organization and Nym
  replaced `READ` as an address. GLiNER also treated `Permission Denied` as a
  person in `en/cleanError/1`. The control rates reflect this particular mix.

Adding the portable Nym context rules to GLiNER produced the same full
output digest as stock GLiNER. That result applies to this corpus. Other
Nym-specific changes, including its second inference pass, were not
transferred. The comparison cannot isolate the effect of weights alone.

## Local cost and next decision

| Two warm Node passes |   GLiNER |      Nym |
| -------------------- | -------: | -------: |
| Median per document  |  9.24 ms | 14.80 ms |
| 95th percentile      | 21.86 ms | 34.52 ms |
| Peak process RSS     |  971 MiB |  929 MiB |

Each main pipeline reproduced its full result digest and scores on the
repeat pass. The absence of integrity failures here does not resolve the
violation seen during Nym validation. Before reconsidering the default,
prioritize whole-name recovery and investigate that violation on independent
reproductions. For GLiNER, prioritize preserving technical labels and
unrelated markup. Reserve new cases for the next independent comparison.
