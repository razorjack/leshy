import type { Tokenizer } from "@huggingface/tokenizers";
import type { Span } from "../../types.ts";

export interface Unit {
  position: number;
  start: number;
  end: number;
}

const align = (input: string, tokens: string[]): Unit[] | undefined => {
  const units: Unit[] = [];
  let cursor = 0;
  for (let position = 1; position < tokens.length - 1; position++) {
    const piece = tokens[position]!.replace(/^▁/, "");
    if (!piece) continue;
    while (/\s/.test(input.charAt(cursor))) cursor++;
    if (!input.startsWith(piece, cursor)) return undefined;
    units.push({ position, start: cursor, end: cursor + piece.length });
    cursor += piece.length;
  }
  return input.slice(cursor).trim() ? undefined : units;
};

// The tokenizer can compose accents or expand a ligature. Each normalized
// code unit maps back to the full original grapheme, including combining marks.
const alignNormalized = (input: string, tokens: string[], tokenizer: Tokenizer) => {
  const starts: number[] = [];
  const ends: number[] = [];
  let normalized = "";
  for (const { segment, index } of new Intl.Segmenter().segment(input)) {
    const text = tokenizer.normalizer?.normalize(segment) ?? segment;
    normalized += text;
    for (let i = 0; i < text.length; i++) {
      starts.push(index);
      ends.push(index + segment.length);
    }
  }
  const units = align(normalized, tokens);
  if (!units) throw new Error("Unable to align model tokens with the original text.");
  return units.map(({ position, start, end }) => ({
    position,
    start: starts[start]!,
    end: ends[end - 1]!,
  }));
};

export const newmeanTokens = (input: string, tokenizer: Tokenizer) => {
  const { ids, tokens } = tokenizer.encode(input);
  const units = align(input, tokens) ?? alignNormalized(input, tokens, tokenizer);
  return { ids, units };
};

const owners = new Map([
  ["PERSON", "person"],
  ["PERSON_L2", "person"],
  ["NAME", "person"],
  ["ORG", "org"],
  ["ADDRESS", "address"],
]);

const classify = (logits: Float32Array, labels: string[], position: number) => {
  const scores = logits.subarray(position * labels.length, (position + 1) * labels.length);
  const best = Math.max(...scores);
  const tag = labels[scores.indexOf(best)]!;
  const probability = 1 / scores.reduce((sum, score) => sum + Math.exp(score - best), 0);
  return { tag, probability };
};

export const decode = (input: string, units: Unit[], logits: Float32Array, labels: string[]) => {
  const spans: Span[] = [];
  let active: Span | undefined;
  for (const { position, start, end } of units) {
    const { tag, probability } = classify(logits, labels, position);
    const type = owners.get(tag.slice(2));
    if (!type) {
      active = undefined;
      continue;
    }
    if (tag.startsWith("I-") && active?.type === type) {
      active.end = end;
      active.text = input.slice(active.start, end);
      active.score = Math.min(active.score, probability);
      continue;
    }
    active = {
      start,
      end,
      text: input.slice(start, end),
      type,
      detector: type,
      source: "semantic",
      score: probability,
    };
    spans.push(active);
  }
  return spans;
};

// Each window reserves two positions for the start and end tokens. Keep the
// prediction with more context on either side, then join BIO tags across cuts.
const capacity = 254;
const overlap = 64;
const step = capacity - overlap;

export const classifyWindows = async (
  ids: number[],
  classes: number,
  infer: (window: number[]) => Promise<Float32Array>,
  onWindow: (done: number, total: number) => Promise<void>,
): Promise<Float32Array> => {
  const count = ids.length - 2;
  const total = Math.max(1, Math.ceil((count - overlap) / step));
  const result = new Float32Array(ids.length * classes);
  for (let index = 0; index < total; index++) {
    await onWindow(index, total);
    const start = index * step + 1;
    const end = Math.min(start + capacity, count + 1);
    const window = [ids[0]!, ...ids.slice(start, end), ids.at(-1)!];
    const logits = await infer(window);
    if (logits.length !== window.length * classes) throw new Error("Unexpected classifier output");
    const left = index === 0 ? 0 : overlap / 2;
    const right = index === total - 1 ? 0 : overlap / 2;
    const selected = logits.subarray((1 + left) * classes, (window.length - 1 - right) * classes);
    result.set(selected, (start + left) * classes);
  }
  return result;
};
