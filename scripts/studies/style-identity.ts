import { resolveConfig } from "../../src/core/config.ts";
import { makeContext } from "../../src/core/generate/context.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { accentExamples } from "./accents.ts";
import { desktopOutcome } from "./desktop-choice.ts";

const forms = ["plain", "exact", "preceding"] as const;
type Form = (typeof forms)[number];
export const repeatedName = async (
  name: string,
  form: Form,
  salt: string,
  engine = { detect, scrub },
) => {
  const display = form === "plain" ? name : "\x1b[35m" + name + "\x1b[0m";
  const input = "with " + display + "\nrequested by " + display;
  const gold = [input.indexOf(name), input.lastIndexOf(name)].map((start) => ({
    start,
    end: start + name.length,
    type: "person",
  }));
  const { start, end } = gold[1]!;
  const left = start - Number(form === "preceding");
  const proposal: Span = {
    text: input.slice(left, end),
    start: left,
    end,
    detector: "person",
    type: "person",
    score: 0.99,
    source: "semantic",
  };
  const context = {
    config: resolveConfig({ salt, locale: "en" }),
    semantic: async () => [proposal],
  };
  const spans = await engine.detect(input, context);
  const owners = spans.filter((s) => s.end <= gold[0]!.end && s.name).map((s) => s.name!.of);
  const result = await engine.scrub(input, context);
  const record = desktopOutcome({ id: "pair", input, format: form, gold }, result);
  if (record.violations || styles(input) !== styles(result.output)) throw Error("Invalid output");
  const [first, second] = unstyled(result.output).split("\n");
  if (!first?.startsWith("with ") || !second?.startsWith("requested by "))
    throw Error("Damaged surrounding text");
  const original = first.slice("with ".length);
  const repeated = second.slice("requested by ".length);
  const person = context.config.detectors.find((d) => d.id === "person")!;
  const draw = async (retry: number) =>
    person.generate(
      await makeContext({
        original: name,
        type: "person",
        salt,
        locale: "en",
        retry,
      }),
    );
  const initial = await draw(0);
  const retry = initial.includes("'") && repeated === (await draw(1));
  const a = original.split(" "),
    b = repeated.split(" ");
  const linked = owners.length > 0;
  const covered = record.unsafeDocuments === 0;
  return {
    covered: Number(covered),
    linked: Number(linked),
    wrongOwner: Number(linked && owners.some((o) => o !== name)),
    different: Number(covered && original !== repeated),
    apostropheRetry: Number(retry),
    differentOuter: Number(covered && (a[0] !== b[0] || a.at(-1) !== b.at(-1))),
    differentMiddleOnly: Number(
      covered && a[0] === b[0] && a.at(-1) === b.at(-1) && original !== repeated,
    ),
  };
};

if (import.meta.main) {
  let header = true;
  for (const middle of [false, true]) {
    const names = accentExamples.development.map(([name]) =>
      middle ? name.replace(" ", " Jana ") : name,
    );
    for (const salt of ["leshy-v1", "second-study-salt"]) {
      for (const form of forms) {
        const counts: Record<string, number> = {};
        for (const name of names) {
          const result = await repeatedName(name, form, salt);
          for (const [key, value] of Object.entries(result))
            counts[key] = (counts[key] ?? 0) + value;
        }
        const row = { words: middle ? 3 : 2, salt, form, documents: names.length, ...counts };
        if (header) console.log(Object.keys(row).join(","));
        header = false;
        console.log(Object.values(row).join(","));
      }
    }
  }
}
