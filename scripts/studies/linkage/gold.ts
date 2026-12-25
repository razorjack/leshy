import assert from "node:assert/strict";
import { makeContext } from "../../../src/core/generate/context.ts";
import { generators } from "../../../src/core/generate/generators.ts";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { namespace, type Policy, type Ticket } from "./panel.ts";

type Mark = Ticket["marks"][number];
const person = async (mark: Mark, salt: string, retry: number) => {
  const name = mark.short ? { of: mark.full, part: "last" as const } : undefined;
  const context = await makeContext({ original: mark.text, type: "person", name, salt, retry });
  return generators.person(context);
};

export const fixed = async (ticket: Ticket, policy: Policy, salt: string): Promise<ScrubResult> => {
  const originals = new Set(ticket.marks.map((m) => m.text));
  const owners = new Map<string, string>();
  const replacements = [];
  let cursor = 0,
    output = "";
  for (const [index, mark] of ticket.marks.entries()) {
    const scoped = namespace(salt, policy, ticket.role, index);
    const key = mark.full.normalize("NFC").toLowerCase();
    let fake = "";
    if (policy === "mask") fake = "[person]";
    else if (policy === "opaque" || policy === "opaqueIncident")
      fake = "P" + digest([scoped, key]).slice(0, 16);
    else
      for (let retry = 0; retry <= 8; retry++) {
        const candidate = await person(mark, scoped, retry);
        if (!candidate || originals.has(candidate) || /["'\\\n\r]/.test(candidate)) continue;
        if (!mark.short) {
          const owner = owners.get(candidate);
          if (owner && owner !== key) continue;
          owners.set(candidate, key);
        }
        fake = candidate;
        break;
      }
    assert(fake, "No safe candidate");
    output += ticket.input.slice(cursor, mark.start);
    const start = output.length;
    output += fake;
    replacements.push({
      start,
      end: output.length,
      sourceStart: mark.start,
      sourceEnd: mark.end,
      fake,
      type: "person",
      detector: "fixed",
      label: "Person",
    });
    cursor = mark.end;
  }
  output += ticket.input.slice(cursor);
  return { output, replacements, leftovers: [] };
};
