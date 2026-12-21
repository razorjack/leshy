import { it, expect } from "vite-plus/test";
import { nearbySpans } from "../scripts/studies/context-nearby.ts";
import { cueCases } from "../scripts/studies/context-cues.ts";

it("keeps the neighboring lines as context and only returns spans from the target line", async () => {
  for (const newline of ["\n", "\r", "\r\n"]) {
    const input = ["first", "field", "Nina Hall", "next", "last"].join(newline);
    const spans = await nearbySpans(input, async (text) => {
      expect(text).toBe(["field", "Nina Hall", "next"].join(newline));
      return ["field", "Nina Hall", "next", text].map((value) => ({
        text: value,
        start: text.indexOf(value),
        end: text.indexOf(value) + value.length,
        score: 1,
        type: "person",
        detector: "person",
        source: "semantic" as const,
      }));
    });
    expect(spans.map((s) => input.slice(s.start, s.end))).toEqual(["Nina Hall"]);
  }
});

it("does not truncate large neighbors or cross blank lines", async () => {
  for (const n of [0, 384, 385, 800]) {
    const neighbor = "z".repeat(n);
    const input = [neighbor, "Nina Hall", neighbor].join("\r\n");
    const calls: string[] = [];
    await nearbySpans(input, async (text) => {
      calls.push(text);
      return [];
    });
    expect(calls).toEqual([n === 384 ? input : "Nina Hall"]);
  }
});

it("changes only an equal-length type on the new matched pairs", () => {
  const rows = cueCases(true);
  expect(rows).toHaveLength(2304);
  expect(new Set([...rows, ...cueCases()].map((r) => r.input)).size).toBe(4608);
  for (let i = 0; i < rows.length; i += 2) {
    expect(
      rows[i]!.input.replace("kind=employee", "kind=template").replace(
        "kind=supplier",
        "kind=workflow",
      ),
    ).toBe(rows[i + 1]!.input);
  }
});
