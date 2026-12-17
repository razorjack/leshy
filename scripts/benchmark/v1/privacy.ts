import type { Span } from "../../../src/core/types.ts";

// The pinned operating point assigns zero bias to every legal BIOES transition.
const allowed = (from: string, to: string) => {
  if (from.startsWith("B-") || from.startsWith("I-"))
    return (to.startsWith("I-") || to.startsWith("E-")) && from.slice(2) === to.slice(2);
  return to === "O" || to.startsWith("B-") || to.startsWith("S-");
};

export const viterbi = (labels: string[], logits: Float32Array) => {
  const size = labels.length;
  const edges = labels.map((to) => labels.flatMap((from, i) => (allowed(from, to) ? [i] : [])));
  const links: number[][] = [];
  let scores = labels.map((label) => (label === "O" ? 0 : -Infinity));
  for (let offset = 0; offset < logits.length; offset += size) {
    const sources = edges.map((options) =>
      options.reduce((a, b) => (scores[a]! >= scores[b]! ? a : b)),
    );
    links.push(sources);
    scores = sources.map((source, i) => scores[source]! + logits[offset + i]!);
  }
  let current = edges[labels.indexOf("O")]!.reduce((a, b) => (scores[a]! >= scores[b]! ? a : b));
  const path: number[] = [];
  for (const sources of links.reverse()) {
    path.push(current);
    current = sources[current]!;
  }
  return path.reverse();
};

// ByteLevel maps each source byte to one token character. Tokens can split a code point.
export const byteOffsets = (input: string, tokens: string[]) => {
  const offsets: number[] = [];
  let cursor = 0;
  for (const char of input) {
    for (let i = 0; i < Buffer.byteLength(char); i++) offsets.push(cursor);
    cursor += char.length;
  }
  let byte = 0;
  const starts = tokens.map((token) => {
    const start = offsets[byte]!;
    byte += token.length;
    return start;
  });
  if (byte !== offsets.length) throw new Error("Byte alignment mismatch");
  return [...starts, input.length];
};

export const privacySpans = (
  input: string,
  tokens: string[],
  labels: string[],
  logits: Float32Array,
) => {
  const offsets = byteOffsets(input, tokens);
  const spans: Span[] = [];
  let start = 0;
  let score = 1;
  for (const [i, index] of viterbi(labels, logits).entries()) {
    const tag = labels[index]!;
    if (tag === "O") continue;
    if (/^[BS]/.test(tag)) {
      start = offsets[i]!;
      score = 1;
    }
    const row = logits.subarray(i * labels.length, (i + 1) * labels.length);
    const probability = 1 / row.reduce((sum, value) => sum + Math.exp(value - row[index]!), 0);
    score = Math.min(score, probability);
    if (!/^[ES]/.test(tag)) continue;
    const type = tag.slice(2).replace(/^private_/, "");
    if (type !== "address" && type !== "person") continue;
    const raw = input.slice(start, offsets[i + 1]);
    const text = raw.trim();
    if (!text) continue;
    start += raw.indexOf(text);
    spans.push({
      start,
      end: start + text.length,
      text,
      type,
      detector: type,
      source: "semantic",
      score,
    });
  }
  return spans;
};
