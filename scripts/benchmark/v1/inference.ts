import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import type { Span } from "../../../src/core/types.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { detectSemantic } from "../../../src/core/detect/semantic/detect.ts";
import { decode, newmeanTokens, type Unit } from "../../../src/core/detect/semantic/classifier.ts";
import { loadGlinerNode } from "../../spike/gliner-node.ts";
import { balticTokens, tensor } from "../classifier.ts";
import { backends, directory, type Backend } from "./models.ts";
import { privacySpans } from "./privacy.ts";

export type Inference = (input: string) => Promise<Span[]>;
const mapped = (label: string) => {
  const name = label.slice(2);
  if (["GIVEN_NAME", "GIVENNAME", "SURNAME"].includes(name)) return label.slice(0, 2) + "PERSON";
  if (name === "COMPANY_NAME") return label.slice(0, 2) + "ORG";
  if (
    [
      "BUILDING_NUMBER",
      "BUILDINGNUM",
      "CITY",
      "COUNTRY",
      "STATE",
      "STREET",
      "STREET_ADDRESS",
      "STREET_NAME",
      "SECONDARY_ADDRESS",
      "ZIP_CODE",
      "ZIPCODE",
    ].includes(name)
  )
    return label.slice(0, 2) + "ADDRESS";
  return label;
};

const nymTokens = (input: string, tokenizer: Tokenizer) => {
  const { ids, tokens } = tokenizer.encode(input);
  const units: Unit[] = [];
  let cursor = 0;
  for (let position = 1; position < tokens.length - 1; position++) {
    const piece = tokens[position]!.replaceAll("▁", " ").trim();
    if (!piece) continue;
    while (/\s/.test(input.charAt(cursor))) cursor++;
    if (!input.startsWith(piece, cursor))
      throw new Error("Nym token mismatch: " + piece + " in " + input);
    units.push({ position, start: cursor, end: cursor + piece.length });
    cursor += piece.length;
  }
  if (input.slice(cursor).trim()) throw new Error("Nym truncation");
  return { ids, units };
};

export const joinParts = (input: string, spans: Span[]) => {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    if (last && span.type === last.type && /^\s*$/.test(input.slice(last.end, span.start))) {
      last.end = span.end;
      last.score = Math.min(last.score, span.score);
      last.text = input.slice(last.start, last.end);
    } else joined.push({ ...span });
  }
  return joined;
};

const tokenizerFor = (id: Backend) => {
  if (id === "baltic") return balticTokens;
  if (id.startsWith("nym")) return nymTokens;
  return newmeanTokens;
};

const classifier = async (id: Backend): Promise<Inference> => {
  const dir = directory(id) + "/";
  const json = <T>(path: string): T => JSON.parse(readFileSync(dir + path + ".json", "utf8")) as T;
  const tokenizer = new Tokenizer(json("tokenizer"), json("tokenizer_config"));
  const labels = Object.values(json<{ id2label: Record<string, string> }>("config").id2label).map(
    mapped,
  );
  const weights = backends[id].files.find((file) => file.endsWith(".onnx"))!;
  const session = await ort.InferenceSession.create(dir + basename(weights));
  const infer = async (ids: number[]) => {
    if (ids.length > 256) throw new Error("Benchmark input exceeds one window");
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
      throw new Error("Unexpected output");
    return logits;
  };
  if (id === "privacy")
    return async (input) => {
      const { ids, tokens } = tokenizer.encode(input);
      if (tokenizer.decode(ids) !== input) throw new Error("ByteLevel round trip failed");
      return privacySpans(input, tokens, labels, await infer(ids));
    };
  const tokenize = tokenizerFor(id);
  return async (input) => {
    const { ids, units } = tokenize(input, tokenizer);
    const spans = decode(input, units, await infer(ids), labels);
    if (id.startsWith("nym") || id === "multilang") return joinParts(input, spans);
    return spans;
  };
};

export const load = async (id: Backend | "rules"): Promise<Inference> => {
  if (id === "rules") return async () => [];
  if (!id.startsWith("gliner")) return classifier(id);
  const model = await loadGlinerNode(id, directory(id));
  const config = resolveConfig({ semantic: { threshold: 0.15 } });
  return (input) => detectSemantic(input, config.detectors, model, 0.15);
};
