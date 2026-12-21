/// <reference types="node" />
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymSmall } from "../climb/predict.ts";
import { digest } from "../climb/score.ts";
import { nearbySpans } from "./context-nearby.ts";
import { organizationReading } from "./context-reading.ts";
import { csv } from "./context-report.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { compareMappings } from "./line-mappings.ts";
import { localReading } from "./local-reading.ts";
import { desktopNym } from "./nym-config.ts";

const { config, select } = desktopNym({});
const policy = { support: "either", minimum: 0.8, unconditional: 0.98 } as const;
await verifyWeights("nym-small");
const predict = await nymSmall(1);

const audit = async (left: string, right: string) => {
  const a = readDesktopPass(left),
    b = readDesktopPass(right);
  const rows = desktopCases(a.suite);
  const reading = ["line", "nym-line"].includes(a.model);
  const neighboring = b.model === "nym-nearby" && a.model === "nym-context";
  if (!neighboring && !reading && !["native", "nym-cache", "nym-trace"].includes(a.model))
    throw Error("Unknown baseline");
  if (!neighboring && !["org-0.95-0-0", "nym-context"].includes(b.model))
    throw Error("Unknown candidate");
  const { baseline, candidate, delta } = desktopReport(rows, a, b);
  if (baseline.errors || candidate.errors) throw Error("Missing record");
  const totals = compareMappings([], []);
  let alternateChanges = 0;
  let changes = 0,
    newInvalid = 0;
  for (const [i, row] of rows.entries()) {
    const before = a.records[i]!,
      after = b.records[i]!;
    if (!before.violations && !before.nested && (after.violations || after.nested)) newInvalid++;
    if (before.output === after.output) continue;
    changes++;
    const cache = new Map<string, Span[]>();
    const infer = async (text: string) => {
      if (!cache.has(text)) cache.set(text, select(text, await predict(text)));
      return cache.get(text)!;
    };
    const first =
      reading || neighboring
        ? localReading(infer, policy, neighboring ? organizationReading : undefined)
        : infer;
    const second = localReading(
      infer,
      policy,
      organizationReading,
      neighboring ? nearbySpans : undefined,
    );
    const primary = await first(row.input);
    const extra = await second(row.input);
    for (const salt of [config.salt, "context-audit"]) {
      const run = (spans: Span[]) =>
        scrub(row.input, { config: { ...config, salt }, semantic: async () => spans });
      const original = await run(primary),
        updated = await run(extra);
      const comparison = compareMappings(original.replacements, updated.replacements);
      if (salt !== config.salt) {
        alternateChanges += comparison.sameRangeChanged;
        continue;
      }
      if (
        digest(desktopOutcome(row, original)) !== digest(before) ||
        digest(desktopOutcome(row, updated)) !== digest(after)
      )
        throw Error("Mapping replay failure " + row.id);
      for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += comparison[k];
    }
  }
  return {
    suite: a.suite,
    from: a.model,
    to: b.model,
    documents: rows.length,
    invalidBefore: baseline.invalid,
    invalidAfter: candidate.invalid,
    newInvalid,
    changes,
    ...delta,
    ...totals,
    alternateChanges,
  };
};
const files = process.argv.slice(2);
if (!files.length || files.length % 2) throw Error("Supply baseline and candidate pairs");
const results = [];
for (let i = 0; i < files.length; i += 2) {
  results.push(await audit(files[i]!, files[i + 1]!));
  console.error(results.at(-1)!.suite, results.at(-1)!.changes);
}
csv(results);
