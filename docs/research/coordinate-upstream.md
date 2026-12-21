# A skipped word shifts the same span in two upstream decoders

Moving ESC from the end of `Owner Ada Lovelace` to the beginning
leaves all six GLiNER inputs identical in this example. The two
[upstream implementations](../../src/core/detect/semantic/gliner/types.ts)
both return `Ada Lovelace` with the trailing marker and `Owner Ada`
with the leading marker. Looking up offsets among words that emitted
tokens gives `Ada Lovelace` both times.

This is a test of specific processor and decoder classes. It uses
the same local tokenizer, tensors and scores in both implementations.
It does not establish how often upstream applications encounter this
condition, or how their own tokenizer versions behave.

## What disagrees

The [GLiNER.js processor](https://github.com/Knowledgator/GLiNER.js/blob/cdb10b122afb45fdb29053d74503018e46b4bb9d/src/lib/processor.ts#L98-L126)
increments the word counter on the first token of each non-prompt
word. ESC encodes as just the two special tokens, which the processor
strips. The splitter still counts ESC and records its position. The
[decoder](https://github.com/Knowledgator/GLiNER.js/blob/cdb10b122afb45fdb29053d74503018e46b4bb9d/src/lib/decoder.ts#L103-L130)
indexes the complete offset arrays. The GLiNER1 processor and decoder
in [@lmoe/gliner-onnx 0.1.0](https://registry.npmjs.org/@lmoe/gliner-onnx/-/gliner-onnx-0.1.0.tgz)
do the same. Leshy adapted the latter implementation.

| Leading ESC                   | Split index 0 | 1     | 2        | 3        |
| ----------------------------- | ------------- | ----- | -------- | -------- |
| Split words                   | ESC           | Owner | Ada      | Lovelace |
| Words with tokens, zero-based | Owner         | Ada   | Lovelace |          |

The inclusive score indices 1 and 2 therefore select the wrong pair.
The trailing marker sits past both endpoints. A leading exclamation
mark emits tokens, changes the word mask and requires no remapping.

## What we ran

The [probe](../../scripts/studies/coordinate-upstream.ts) checks the
hashes of both pairs of source files before loading them. It runs their
actual splitters, processors and decoders. It uses the repository's
pinned Multi PII mDeBERTa tokenizer through `@huggingface/tokenizers`
because both expect an encoder with leading and trailing special
tokens. The prepared batches agree exactly with each other and with
Leshy's processor on these ASCII fixtures. This is a separate check
from the desktop X-Small replay, which uses mT5.

First we set the two-word name span's logit to 10 and all others to
−10. Then we fed the same six tensors to the quantized Multi PII
model through Node WebAssembly, once per pair. For the single label
`person`, both examples fell below the default decoder threshold of
0.5. We added the second phrase after the first produced no detection,
then checked both at Leshy's X-Small person threshold of 0.35. This
exploratory threshold check says nothing about optimal calibration.

| Phrase before the name | Maximum logit | Trailing ESC at 0.35 | Leading ESC at 0.35 | Aligned, either position |
| ---------------------- | ------------: | -------------------- | ------------------- | ------------------------ |
| Owner                  |      −0.22893 | Ada Lovelace         | Owner Ada           | Ada Lovelace             |
| My name is             |      −0.24016 | Ada Lovelace         | is Ada              | Ada Lovelace             |

Both decoders produced the same spans on each test. Other tokenizers,
the upstream runtimes, GLiNER2, and the Python implementation remain
untested. No upstream change or disclosure was submitted.

## Reproduction

Use the repository's Node version, root install and local
[benchmark assets](../evaluation/v1/models.sha256) for
`onnx-community/gliner_multi_pii-v1`. The two TypeScript sources are
transpiled locally. No upstream package install is needed.

```sh
dir=.benchmark/coordinate-upstream
mkdir -p "$dir"
base=https://raw.githubusercontent.com/Knowledgator/GLiNER.js/cdb10b122afb45fdb29053d74503018e46b4bb9d/src/lib
curl -fsSL 'https://registry.npmjs.org/@lmoe/gliner-onnx/-/gliner-onnx-0.1.0.tgz' -o "$dir/lmoe.tgz"
for name in processor decoder; do
  curl -fsSL "$base/$name.ts" -o "$dir/$name.ts"
  tar -xOzf "$dir/lmoe.tgz" "package/dist/gliner1/$name.js" > "$dir/lmoe-$name.js"
done
LESHY_LOAD=shared LESHY_RUN=upstream-probe node --import ./scripts/record-timing.ts \
  scripts/studies/coordinate-upstream.ts "$dir"
```
