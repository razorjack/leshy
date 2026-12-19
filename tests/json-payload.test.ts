import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();
const wrap = (payload: string) => JSON.stringify({ payload });
const nested = (text: string, depth: number) => {
  for (let layer = 0; layer < depth; layer++) text = wrap(text);
  return text;
};

it("keeps all JSON layers and covers the complete escaped field at its original offsets", async () => {
  for (const organization of [
    'Oak "Blue" GmbH',
    "Lake\tBlue AG",
    "Oak \\ Blue LLC",
    "Vale\nTree AG",
  ]) {
    const render = (company: string) =>
      JSON.stringify([{ icon: "🌲", organization: company, state: "ok" }]);
    for (let depth = 1; depth <= 6; depth++) {
      const input = nested(render(organization), depth);
      const { output, replacements } = await scrub(input, { config });
      expect(replacements, input).toHaveLength(1);
      const edit = replacements[0]!;
      expect(edit.detector).toBe("org");
      expect(input.slice(0, edit.sourceStart) + "@" + input.slice(edit.sourceEnd)).toBe(
        nested(render("@"), depth),
      );
      expect(output).toBe(nested(render(edit.fake), depth));
    }
  }
});

it("maps a JSON Unicode escape without moving the following field", async () => {
  const record = '{"full_name":"Jo\\u00E3o Branch","state":"ok"}';
  const input = nested(record, 4);
  const result = await scrub(input, { config });
  expect(result.replacements).toHaveLength(1);
  expect(result.output).toBe(
    nested(record.replace("Jo\\u00E3o Branch", result.replacements[0]!.fake), 4),
  );
});

it("still scans a truncated record and respects a kept value", async () => {
  const kept = resolveConfig({}, { keep: ["Nina Branch"] });
  for (const record of ['{"full_name":"Nina Branch",', '{"full_name":"Nina Branch"}']) {
    const input = wrap(record);
    expect((await scrub(input, { config })).output).toBe(
      input.replace("Nina Branch", "Muriel Kuhn"),
    );
    expect((await scrub(input, { config: kept })).output).toBe(input);
  }
});

it("preserves recognized nested schema words while leaving personal dictionary keys maskable", async () => {
  const input = wrap(JSON.stringify({ organization: "Alpha Branch", "Anna Lane": "ok" }));
  const semantic = async (): Promise<Span[]> =>
    ["organization", "Anna Lane"].map((text) => {
      const start = input.indexOf(text);
      return {
        start,
        end: start + text.length,
        text,
        detector: "org",
        type: "org",
        source: "semantic",
        score: 0.99,
      };
    });
  const result = await scrub(input, { config, semantic });
  expect(result.replacements.map((edit) => input.slice(edit.sourceStart, edit.sourceEnd))).toEqual([
    "Alpha Branch",
    "Anna Lane",
  ]);
  expect(result.output).toContain("organization");
});
