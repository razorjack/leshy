/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { digest } from "../climb/score.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { tickets, type Ticket } from "./ticket-scope.ts";
import { ticketReport, type TicketEdit, type TicketResult } from "./ticket-score.ts";

const configs = [resolveConfig(), resolveConfig({}, { salt: "tickets-second-synthetic-salt" })];

const render = async (
  input: string,
  entries: Prediction[],
  config: ReturnType<typeof resolveConfig>,
  offset: number,
) => {
  const result = await scrub(input, { config, semantic: async () => restore(input, entries) });
  return result.replacements.map(({ sourceStart, sourceEnd, fake }) => ({
    start: sourceStart + offset,
    end: sourceEnd + offset,
    fake,
  }));
};

export const ticketResult = async (
  row: Ticket,
  entries: Prediction[],
  config = configs[0]!,
): Promise<TicketResult> => {
  const { input, cut } = row;
  const whole = await render(input, entries, config, 0);
  if (entries.some((entry) => entry.start < cut && cut < entry.end)) return { raw: entries, whole };
  const left = entries.filter((entry) => entry.end <= cut);
  const right = entries
    .filter((entry) => entry.start >= cut)
    .map((entry) => ({ ...entry, start: entry.start - cut, end: entry.end - cut }));
  const split: TicketEdit[] = [
    ...(await render(input.slice(0, cut), left, config, 0)),
    ...(await render(input.slice(cut), right, config, cut)),
  ];
  return { raw: entries, whole, split };
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;

export const ticketStudy = async (rows: Ticket[], infer: Infer) => {
  const reports = configs.map(() => ticketReport());
  const predictions: string[] = [],
    outputs: string[] = [];
  const measure = async (row: Ticket) => {
    const entries = await infer(row.input, predictions.length);
    if (!entries) throw Error("Inference failed for " + row.id);
    predictions.push(digest(entries));
    const results = [];
    for (const config of configs) results.push(await ticketResult(row, entries, config));
    outputs.push(digest(results));
    return results;
  };
  for (let index = 0; index < rows.length; index += 2) {
    const row = rows[index]!,
      other = rows[index + 1]!;
    if (!row.matched || other.matched) throw Error("Expected matching and rotated declarations");
    const paired = await measure(row);
    const rotated = await measure(other);
    for (const [salt, report] of reports.entries()) {
      report.record(row, paired[salt]!, { row: other, result: rotated[salt]! });
      report.record(other, rotated[salt]!);
    }
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    salts: reports.map((report) => report.groups),
  };
};

if (import.meta.main) {
  const [backend, ...extra] = process.argv.slice(2);
  if (!backend || extra.length || !["rules", "wasm", "demo-wasm"].includes(backend))
    throw Error("Expected rules, wasm or demo-wasm");
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  try {
    const study = await ticketStudy(tickets(), async (input) =>
      runtime ? predict(input, runtime.infer) : [],
    );
    console.log(JSON.stringify({ backend, ...study }, null, 2));
  } finally {
    await runtime?.release?.();
  }
}
