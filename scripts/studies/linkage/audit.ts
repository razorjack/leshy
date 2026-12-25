import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import { fixed } from "./gold.ts";
import { families, panel, record, requests, salts, trials, type Ticket } from "./panel.ts";
import { equal, readSlots } from "./reader.ts";
import { view } from "./score.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const references = [];
const ranges = new Map<string, string>();
const checks = [];
const seen = new Set<string>();
for (const family of families) {
  const layouts = panel(family);
  for (const [i, salt] of salts.entries()) {
    const data = JSON.parse(readFileSync(dir + "/" + family + "-" + salt + ".json", "utf8")) as {
      inputs: string;
      outputs: string;
      results: ScrubResult[];
    };
    const batch = requests(layouts, salt);
    assert.equal(digest(batch), data.inputs);
    assert.equal(digest(data.results), data.outputs);
    const index = new Map<string, ScrubResult>();
    for (const [j, row] of batch.entries()) {
      const result = data.results[j]!;
      const positions = digest(
        result.replacements.map((r) => [r.sourceStart, r.sourceEnd, r.type, r.detector]),
      );
      if (ranges.has(row.input)) assert.equal(ranges.get(row.input), positions);
      ranges.set(row.input, positions);
      if (row.overrides.salt === salt) index.set(row.input, result);
    }
    const compare = async (ticket: Ticket) => {
      const result = index.get(ticket.input)!;
      const slot = ticket.marks.at(-1)!;
      const isolated = record("C", [{ template: "@@", full: slot.text, short: false }]);
      const predicted = (await fixed(isolated, "persistent", salt)).output;
      const observed = view(ticket, result);
      const edit = result.replacements.find(
        (r) => r.sourceStart === slot.start && r.sourceEnd === slot.end,
      );
      return {
        value: observed.values.at(-1)!,
        readable: !observed.lost.includes("1"),
        covered: !/[p0]/.test(observed.coverage),
        refCovered: observed.coverage.endsWith("1"),
        type: edit?.type,
        isolated: edit?.fake === predicted,
      };
    };
    const stats = {
      family,
      salt: i,
      links: 0,
      isolated: 0,
      bothPerson: 0,
      bothPersonAndIsolated: 0,
      complete: 0,
      wrong: 0,
    };
    for (const layout of layouts)
      for (const row of trials(layout)) {
        if (row.format !== "surname") continue;
        const b = await compare(row.b);
        const c = await compare(row.c);
        if (!b.refCovered || !c.refCovered || !equal(b.value, c.value)) continue;
        const correct = row.fail === row.reply;
        if (correct) {
          stats.links++;
          const isolated = b.isolated && c.isolated;
          const bothPerson = b.type === "person" && c.type === "person";
          stats.isolated += Number(isolated);
          stats.bothPerson += Number(bothPerson);
          stats.bothPersonAndIsolated += Number(isolated && bothPerson);
          stats.complete += Number(b.covered && c.covered && b.readable && c.readable);
        } else stats.wrong++;
        const kind = family + ":" + correct;
        if (seen.has(kind)) continue;
        seen.add(kind);
        const actions = readSlots(row.b.templates, index.get(row.b.input)!.output);
        references.push({
          layout: row.id,
          salt: i,
          correct,
          order: row.order,
          fail: row.fail,
          reply: row.reply,
          actions,
          b,
          c,
        });
      }
    checks.push(stats);
  }
}
json(out, "audit", { distinctTexts: ranges.size, checks, references });
