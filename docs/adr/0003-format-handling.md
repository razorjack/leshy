# ADR-0003 · Preserve the original text between replacements

Accepted.

## Decision

A paste can start halfway through a JSON object and end in a Ruby stack trace.
Requiring a complete parse would exclude these inputs. Even for valid JSON,
serializing the result could change whitespace, escape sequences and number
formatting.

Use half-open offsets into the original JavaScript string. For every
[span](../../src/core/types.ts), `input.slice(start, end)` must equal `span.text`.
Offsets count UTF-16 code units. [`scrub`](../../src/core/engine.ts) copies the
gaps between resolved spans verbatim and inserts each replacement once. It
records both input and output ranges because replacements can change length.

## How structure helps detection

- The [field scanner](../../src/core/detect/keyContext.ts) recognizes assignments,
  object fields, query parameters, lists and printed values. In `?email=x&token=y`,
  the ampersand separates two fields and stays outside both replacements.
- [Record scanners](../../src/core/detect/records/index.ts) associate values with
  nearby labels or column positions. They also mark syntax so a model guess
  doesn't consume a header or SQL placeholder.
- The [embedded scanner](../../src/core/detect/embedded.ts) decodes common URL,
  HTML and JSON escapes for up to three passes. It maps offsets back to the
  source before replacement. The separate [Base64 detector](../../src/core/detect/detectors/encodedText.ts)
  replaces the entire encoded value when its decoded text looks sensitive.
- For [terminal colors](../../src/core/detect/terminal.ts), rules also scan
  the text without recognized SGR escape sequences. The model still reads
  the original input once. Both passes contribute coverage in source
  coordinates. An automatic replacement uses the visible value for its seed
  and emits any internal style changes in order at the end of the replacement.
  The new value can therefore have one color where the original had several.
  The next character retains its original styling. Other terminal commands
  and literal backslash escapes are outside this handling.
- The [model](../../src/core/detect/semantic/detect.ts) reads windows of 250
  words with a 40-word overlap. The splitter counts punctuation so minified
  JSON also gets divided. Predictions map back to original offsets, and exact
  duplicates from overlapping windows collapse before resolution.

## Limits

Generators may not emit either quote character, backslashes, CR or LF. The
engine retries invalid candidates and handles likely numeric literals separately.
These checks reduce syntax damage. They can't guarantee valid output in every
dialect. A manual selection can include syntax too.

The fidelity guarantee starts with the string passed to the engine. A textarea
can normalize line endings before that point. For file tests, open and save
without editing. Check untouched slices in [scrub tests](../../tests/scrub.test.ts)
and parse known-valid JSON fixtures after scrubbing.
