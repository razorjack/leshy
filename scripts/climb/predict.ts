import { isGivenName } from "../../src/core/generate/givenNames.ts";
import { isEverydayWord } from "../../src/core/detect/everydayWords.ts";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import { classifyWindows, decode, type Unit } from "../../src/core/detect/semantic/classifier.ts";
import { backends, directory } from "../benchmark/v1/models.ts";
import type { Span } from "../../src/core/types.ts";
import type { Inference } from "../benchmark/v1/inference.ts";

export const models = ["rules", "gliner-x-small", "nym-small", "nym"] as const;
export type Model = (typeof models)[number];

const byteToken = /^<0x([0-9A-F]{2})>$/;

// A byte fallback sequence represents one scalar, which may occupy two UTF-16
// units. Use its first token for classification and never split the scalar.
const fallback = (tokens: string[], position: number) => {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  for (let offset = 0; offset < 4; offset++) {
    const byte = byteToken.exec(tokens[position + offset] ?? "");
    if (!byte) break;
    const text = decoder.decode(Uint8Array.of(Number.parseInt(byte[1]!, 16)), { stream: true });
    if (text) return { text, count: offset + 1 };
  }
  throw new Error("Incomplete UTF-8 token");
};

export const nymUnits = (input: string, tokens: string[]) => {
  const units: Unit[] = [];
  let cursor = 0;
  for (let position = 1; position < tokens.length - 1; position++) {
    const token = tokens[position]!;
    const { text, count } = byteToken.test(token)
      ? fallback(tokens, position)
      : { text: token.replaceAll("▁", " "), count: 1 };
    const piece = text.trim();
    if (piece) {
      while (/\s/.test(input.charAt(cursor))) cursor++;
      if (!input.startsWith(piece, cursor)) throw new Error("Nym token mismatch");
      units.push({ position, start: cursor, end: cursor + piece.length });
      cursor += piece.length;
    }
    position += count - 1;
  }
  if (input.slice(cursor).trim()) throw new Error("Nym truncation");
  return units;
};

const labelFor = (tag: string) => {
  const name = tag.slice(2);
  if (["GIVEN_NAME", "SURNAME"].includes(name)) return tag.slice(0, 2) + "PERSON";
  if (name === "COMPANY_NAME") return tag.slice(0, 2) + "ORG";
  if (
    [
      "BUILDING_NUMBER",
      "CITY",
      "COUNTRY",
      "STATE",
      "STREET_ADDRESS",
      "STREET_NAME",
      "SECONDARY_ADDRESS",
      "ZIP_CODE",
    ].includes(name)
  )
    return tag.slice(0, 2) + "ADDRESS";
  return tag;
};

export const nymSpans = async (
  input: string,
  encoded: { ids: number[]; tokens: string[] },
  labels: string[],
  infer: (ids: number[]) => Promise<Float32Array>,
) => {
  const { ids, tokens } = encoded;
  const units = nymUnits(input, tokens);
  const logits =
    ids.length > 256
      ? await classifyWindows(ids, labels.length, infer, async () => {})
      : await infer(ids);
  return decode(input, units, logits, labels);
};

// Nym may include a closing quote, or just its escape, in the last
// subtoken. Keep the entire delimiter outside the replacement.
export const trimDelimiter = (span: Span, input: string): Span => {
  let text = span.text.replace(/(?:\\?")+[\]}]*,?$/, "");
  if (text.endsWith("\\") && input[span.end] === '"') text = text.slice(0, -1);
  if (!text || text === span.text) return span;
  return { ...span, text, end: span.start + text.length };
};

// A classifier can end a surname in the middle of a word. Avoid
// expanding lone tokens, camelCase identifiers and alphanumeric suffixes.
export const completeSurname = (span: Span, input: string): Span => {
  if (span.type !== "person" || !/\p{L}[ \t]+\p{Lu}[\p{Ll}\p{M}]+$/u.test(span.text)) return span;
  const suffix = /^[\p{Ll}\p{M}]{1,32}(?![\p{L}\p{M}\p{N}_])/u.exec(
    input.slice(span.end, span.end + 34),
  );
  if (!suffix) return span;
  return { ...span, end: span.end + suffix[0].length, text: span.text + suffix[0] };
};

const irregularNames =
  /(?<![\p{L}\p{M}\p{N}_])(?:\p{Lu}[\p{Lu}\p{M}'’-]+(?:[ \t]+\p{Lu}[\p{Lu}\p{M}'’-]+){1,3}|\p{L}[\p{L}\p{M}'’-]+(?: {2,}\p{L}[\p{L}\p{M}'’-]+){1,3})(?![\p{L}\p{M}\p{N}_])/gu;

const titleCase = (text: string) =>
  text
    .toLowerCase()
    .replace(/ +/g, " ")
    .replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => {
      const first = String.fromCodePoint(word.codePointAt(0)!);
      return first.toUpperCase() + word.slice(first.length);
    });

interface NameEdit {
  start: number;
  end: number;
  sourceStart: number;
  sourceEnd: number;
}

// Both predictions and edits follow document order. Only project exact name
// edits and spans entirely in unchanged text, never an interior offset.
const projectNames = (input: string, spans: Span[], edits: NameEdit[], primary: Span[]) => {
  const extra: Span[] = [];
  let editIndex = 0;
  let originalIndex = 0;
  let offset = 0;
  for (const span of spans) {
    while (edits[editIndex] && edits[editIndex]!.end <= span.start) {
      const previous = edits[editIndex++]!;
      offset = previous.sourceEnd - previous.end;
    }
    const edit = edits[editIndex];
    if (edit && span.end > edit.start) {
      if (span.type === "person" && span.start === edit.start && span.end === edit.end) {
        const { sourceStart: start, sourceEnd: end } = edit;
        extra.push({ ...span, start, end, text: input.slice(start, end) });
      }
      continue;
    }
    // A changed context can complete a neighboring value. Require the
    // original prediction to agree on type and be fully contained.
    const start = span.start + offset;
    const end = span.end + offset;
    while (primary[originalIndex] && primary[originalIndex]!.end <= start) originalIndex++;
    const original = primary[originalIndex];
    if (!original || original.type !== span.type || original.start < start || original.end > end)
      continue;
    if (original.start === start && original.end === end) continue;
    if (span.score >= original.score && input.slice(start, end) === span.text)
      extra.push({ ...span, start, end });
  }
  return extra;
};

export const recoverNames = async (input: string, infer: Inference) => {
  const primary = await infer(input);
  const edits: NameEdit[] = [];
  let delta = 0;
  const lower =
    /(?<![\p{L}\p{M}\p{N}_])\p{Ll}[\p{Ll}\p{M}'’-]+ \p{Ll}[\p{Ll}\p{M}'’-]+(?![\p{L}\p{M}\p{N}_])/gu;
  // Never let an adjacent lower-case word consume a spaced name.
  const pattern = input.search(irregularNames) >= 0 ? irregularNames : lower;
  const alternative = input.replace(pattern, (text: string, sourceStart: number) => {
    if (pattern === lower) {
      const first = text.split(" ")[0]!.normalize("NFC");
      const before = input.slice(Math.max(0, sourceStart - 64), sourceStart);
      const labelled =
        /\b(?:sender|owner|author|reporter|assignee|actor|contact|kontakt|buyer|recipient|employee|customer)["']?\s*[:,=]\s*\\*["']?$/iu.test(
          before,
        );
      const quoted = /(?:^|\n)[ \t]*(?:>+|\[[^\]\n]{1,40}\])[ \t]+$/.test(before);
      const cell = before.endsWith("\t") && input[sourceStart + text.length] === "\t";
      if (!labelled && !quoted && !cell && (!isGivenName(first) || isEverydayWord(first)))
        return text;
    }
    const normalized = titleCase(text);
    if (normalized !== text) {
      const start = sourceStart + delta;
      edits.push({
        start,
        end: start + normalized.length,
        sourceStart,
        sourceEnd: sourceStart + text.length,
      });
      delta += normalized.length - text.length;
    }
    return normalized;
  });
  if (!edits.length) return primary;
  return primary.concat(projectNames(input, await infer(alternative), edits, primary));
};

// Nym occasionally tags a workflow trigger or a trace span kind as
// a person. Match the schema and the enum, never suppress an entire block.
export const technicalPredictions = (input: string, spans: Span[]) => {
  const workflow = /^jobs:[ \t]*\r?$/m.test(input) && /^[ \t]+steps:/m.test(input);
  const trace = /"trace_?id"\s*:/i.test(input) && /"span_?id"\s*:/i.test(input);
  if (!workflow && !trace) return spans;
  return spans.filter((span) => {
    if (span.type !== "person") return true;
    const prefix = input.slice(Math.max(0, span.start - 40), span.start);
    const suffix = input.slice(span.end, span.end + 8);
    if (trace && /"kind"\s*:\s*"$/.test(prefix) && suffix.startsWith('"'))
      return !/^(?:SERVER|CLIENT|INTERNAL|CONSUMER|PRODUCER)$/.test(span.text);
    if (!workflow || !(span.end === input.length || /^[ \t]*\r?\n/.test(suffix))) return true;
    if (/^on:[ \t]*$/.test(prefix.split("\n").at(-1)!))
      return !/^(?:push|pull_request|workflow_dispatch|release|schedule|fork)$/.test(span.text);
    return (
      !/^[ \t]+-[ \t]+name:[ \t]*$/.test(prefix.split("\n").at(-1)!) ||
      !/^(?:Build|Test|Install|Deploy|Checkout|Publish|Lint)$/i.test(span.text)
    );
  });
};

const nymSmall = async (): Promise<Inference> => {
  const ort = await import("onnxruntime-node");
  const { tensor } = await import("../benchmark/classifier.ts");
  const { joinParts } = await import("../benchmark/v1/inference.ts");
  const dir = directory("nym-small") + "/";
  const read = <T>(name: string): T => JSON.parse(readFileSync(dir + name + ".json", "utf8")) as T;
  const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
  const labels = Object.values(read<{ id2label: Record<string, string> }>("config").id2label).map(
    labelFor,
  );
  const weights = backends["nym-small"].files.find((file) => file.endsWith(".onnx"))!;
  const session = await ort.InferenceSession.create(dir + basename(weights));
  const infer = async (ids: number[]) => {
    if (ids.length > 256) throw new Error("Nym input exceeds one window");
    const result = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    const logits = result.logits?.data;
    if (
      !(logits instanceof Float32Array) ||
      logits.length !== ids.length * labels.length ||
      !logits.every(Number.isFinite)
    )
      throw new Error("Unexpected Nym output");
    return logits;
  };
  const inferText: Inference = async (input) => {
    const spans = await nymSpans(input, tokenizer.encode(input), labels, infer);
    return joinParts(input, spans).map((span) => trimDelimiter(span, input));
  };
  return async (input) => {
    const spans = await recoverNames(input, inferText);
    return technicalPredictions(input, spans).map((span) => completeSurname(span, input));
  };
};

export const predictor = async (model: Model): Promise<Inference> => {
  if (model === "rules") return async () => [];
  if (model === "nym-small") return nymSmall();
  const { load } = await import("../benchmark/v1/inference.ts");
  return load(model);
};
