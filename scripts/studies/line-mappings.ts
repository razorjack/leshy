/// <reference types="node" />
import { detect, scrub } from "../../src/core/engine.ts";
import type { Replacement, Span } from "../../src/core/types.ts";
import { nymSmall } from "../climb/predict.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { localReading } from "./local-reading.ts";
import { desktopNym } from "./nym-config.ts";

type Mapping = Pick<Replacement, "sourceStart" | "sourceEnd" | "type" | "fake">;
const counts = () => ({
  oldRanges: 0,
  sameRange: 0,
  sameRangeChanged: 0,
  expanded: 0,
  resegmented: 0,
  lostCoverage: 0,
  newRanges: 0,
});

export const compareMappings = (before: Mapping[], after: Mapping[]) => {
  const result = counts();
  result.oldRanges = before.length;
  for (const original of before) {
    const { sourceStart, sourceEnd } = original;
    const overlapping = after.filter((r) => r.sourceStart < sourceEnd && r.sourceEnd > sourceStart);
    const first = overlapping[0];
    if (first && first.sourceStart === sourceStart && first.sourceEnd === sourceEnd) {
      result.sameRange++;
      if (first.fake !== original.fake || first.type !== original.type) result.sameRangeChanged++;
      continue;
    }
    const covered = overlapping.reduce(
      (n, r) => n + Math.min(sourceEnd, r.sourceEnd) - Math.max(sourceStart, r.sourceStart),
      0,
    );
    if (covered < sourceEnd - sourceStart) result.lostCoverage++;
    else if (overlapping.length === 1) result.expanded++;
    else result.resegmented++;
  }
  result.newRanges = after.filter(
    (r) => !before.some((b) => r.sourceStart < b.sourceEnd && r.sourceEnd > b.sourceStart),
  ).length;
  return result;
};

const explain = async (input: string, spans: Span[], mappings: Mapping[]) => {
  const { config } = desktopNym({});
  const owners = await detect(input, { config, semantic: async () => spans });
  return mappings.map((mapping, i) => {
    const { name } = owners[i]!;
    return { ...mapping, owner: name?.of, part: name?.part };
  });
};

type Linked = Awaited<ReturnType<typeof explain>>;
const reportDifferences = (id: string, before: Linked, after: Linked) => {
  for (const a of before) {
    const b = after.find((m) => m.sourceStart === a.sourceStart && m.sourceEnd === a.sourceEnd);
    if (!b || (a.type === b.type && a.fake === b.fake)) continue;
    console.error(
      JSON.stringify({
        id,
        start: a.sourceStart,
        end: a.sourceEnd,
        typeChanged: a.type !== b.type,
        ownerChanged: a.owner !== b.owner,
        beforePart: a.part,
        afterPart: b.part,
        beforeOwnerLength: a.owner?.length,
        afterOwnerLength: b.owner?.length,
        ownersStartWithM: a.owner?.startsWith("m") && b.owner?.startsWith("m"),
      }),
    );
  }
};

const audit = async (
  left: string,
  right: string,
  predict: Awaited<ReturnType<typeof nymSmall>>,
) => {
  const a = readDesktopPass(left),
    b = readDesktopPass(right);
  if (!["nym", "nym-cache"].includes(a.model) || b.model !== "nym-line")
    throw Error("Expected Nym and Nym line");
  const rows = desktopCases(a.suite);
  const { delta } = desktopReport(rows, a, b);
  if (delta.validPairs !== rows.length) throw Error("Incomplete comparison");
  const { config, select } = desktopNym({});
  const totals = counts();
  const keys = Object.keys(totals) as (keyof typeof totals)[];
  const infer = async (text: string) => select(text, await predict(text));
  for (const [i, row] of rows.entries()) {
    if (a.records[i]!.output === b.records[i]!.output) continue;
    const input = row.input;
    const spans = await infer(input);
    const read = async (text: string) => (text === input ? spans : infer(text));
    const extra = await localReading(read, {
      support: "either",
      minimum: 0.8,
      unconditional: 0.98,
    })(input);
    const replay = async (proposals: Span[], pass: typeof a) => {
      const result = await scrub(input, { config, semantic: async () => proposals });
      if (digest(desktopOutcome(row, result)) !== digest(pass.records[i]))
        throw Error("Different mapping replay on " + pass.model + " " + row.id);
      return result.replacements;
    };
    const before = await replay(spans, a);
    const after = await replay(extra, b);
    const changes = compareMappings(before, after);
    if (changes.sameRangeChanged)
      reportDifferences(
        row.id,
        await explain(input, spans, before),
        await explain(input, extra, after),
      );
    for (const key of keys) totals[key] += changes[key];
  }
  return {
    suite: a.suite,
    documents: rows.length,
    changed: delta.changedResults,
    ...totals,
    before: a.outputs,
    after: b.outputs,
  };
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 2) throw Error("Supply baseline and line worker pairs");
  await verifyWeights("nym-small");
  const predict = await nymSmall(1);
  for (let i = 0; i < files.length; i += 2) {
    const row = await audit(files[i]!, files[i + 1]!, predict);
    if (!i) console.log(Object.keys(row).join(","));
    console.log(Object.values(row).join(","));
  }
}
