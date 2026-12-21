import type { Tokenizer } from "@huggingface/tokenizers";
import { classifyWindows } from "../../src/core/detect/semantic/classifier.ts";
import { nymUnits } from "../climb/nym.ts";

export type TokenVote = [
  start: number,
  end: number,
  winner: number,
  probability: number,
  person: number,
  org: number,
];
export const tokenVote = (labels: string[], scores: Float32Array) => {
  if (scores.length !== labels.length || !scores.length) throw Error("Incomplete scores");
  const max = Math.max(...scores);
  let total = 0,
    person = 0,
    org = 0;
  for (const [j, label] of labels.entries()) {
    const weight = Math.exp(scores[j]! - max);
    total += weight;
    if (/^[BI]-(GIVEN_NAME|SURNAME)$/.test(label)) person += weight;
    if (/^[BI]-COMPANY_NAME$/.test(label)) org += weight;
  }
  if (!Number.isFinite(total)) throw Error("Nonfinite token scores");
  return [scores.indexOf(max), 1 / total, person / total, org / total] as const;
};

// Keep every primary window until decoding finishes. A cross-document cache
// can evict an early hit when a later window misses.
export const voteCollector = (infer: (ids: number[]) => Promise<Float32Array>) => {
  const current = new Map<string, Float32Array>();
  const capture = async (ids: number[]) => {
    const key = ids.join(",");
    const logits = current.get(key) ?? (await infer(ids));
    current.set(key, logits);
    return logits;
  };
  const extract = async (input: string, tokenizer: Tokenizer, labels: string[]) => {
    const { ids, tokens } = tokenizer.encode(input);
    const reuse = async (window: number[]) => {
      const logits = current.get(window.join(","));
      if (!logits) throw Error("Missing primary window");
      return logits;
    };
    const logits = await classifyWindows(ids, labels.length, reuse, async () => {});
    const votes: TokenVote[] = [];
    for (const { start, end, position } of nymUnits(input, tokens)) {
      if (!/\p{L}/u.test(input.slice(start, end))) continue;
      const offset = position * labels.length;
      const scores = logits.subarray(offset, offset + labels.length);
      votes.push([start, end, ...tokenVote(labels, scores)]);
    }
    return votes;
  };
  return { capture, extract };
};
