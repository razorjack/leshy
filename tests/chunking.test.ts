import { describe, expect, it } from "vite-plus/test";
import { detectSemantic, WindowCache } from "../src/core/detect/semantic/detect.ts";
import { condense } from "../src/core/detect/semantic/repeatedLines.ts";
import { resolveConfig } from "../src/core/config.ts";
import type { Gliner } from "../src/core/detect/semantic/gliner/runtime.ts";
import type { GlinerEntity } from "../src/core/detect/semantic/gliner/types.ts";

// A model stand-in: returns every occurrence of a known name in the given chunk
// text, at chunk-relative offsets. Exercises windowing + offset remap + dedup
// without the real model (CI-safe).
const TARGETS = ["Zorluk", "Duplicaty", "Mikvane", "Perrundle", "Jan Kowalski"];
const mockGliner = {
  extractEntities: (text: string): Promise<GlinerEntity[]> => {
    const entities: GlinerEntity[] = [];
    for (const target of TARGETS) {
      for (let start = text.indexOf(target); start >= 0; start = text.indexOf(target, start + 1)) {
        entities.push({
          text: target,
          start,
          end: start + target.length,
          label: "person",
          score: 0.9,
        });
      }
    }
    return Promise.resolve(entities);
  },
} as unknown as Gliner;

const detectors = resolveConfig().detectors;

describe("semantic chunking", () => {
  it("windows a long input, remaps offsets, dedups overlaps, catches seam PII", async () => {
    const words = Array.from({ length: 600 }, () => "lorem");
    words[5] = "Zorluk"; // start window
    words[230] = "Duplicaty"; // inside the first overlap (in two windows)
    words[249] = "Jan"; // straddles the first window seam …
    words[250] = "Kowalski"; // … only whole in the second window
    words[300] = "Mikvane"; // middle
    words[595] = "Perrundle"; // end
    const input = words.join(" ");

    const spans = await detectSemantic(input, detectors, mockGliner, 0.35);
    const texts = spans.map((span) => span.text);

    for (const name of ["Zorluk", "Duplicaty", "Mikvane", "Perrundle", "Jan Kowalski"]) {
      expect(texts).toContain(name);
    }
    // Duplicaty is in two windows but must appear once (deduped)
    expect(texts.filter((text) => text === "Duplicaty")).toHaveLength(1);
    expect(spans).toHaveLength(5);
    // every remapped offset points at exactly its text in the full input
    for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
  });

  it("counts words the way the model does, so minified JSON is windowed too", async () => {
    const record = (i: number): string =>
      `{"id":${i},"email":"u${i}@corp.io","tags":["a","b"],"created_at":"2024-01-02T10:00:00Z"}`;
    const records = Array.from({ length: 120 }, (_, i) => record(i));
    records[0] = '{"assignee":"Zorluk"}';
    records[119] = '{"assignee":"Perrundle"}';
    const input = `[${records.join(",")}]`;
    expect(input.match(/\S+/g)).toHaveLength(1);

    const seen: number[] = [];
    const counting = {
      extractEntities: (text: string): Promise<GlinerEntity[]> => {
        seen.push(text.length);
        return mockGliner.extractEntities(text, [], {});
      },
    } as unknown as Gliner;
    const spans = await detectSemantic(input, detectors, counting, 0.35);
    expect(seen.length).toBeGreaterThan(1);
    expect(Math.max(...seen)).toBeLessThan(input.length);
    expect(spans.map((span) => span.text).sort()).toEqual(["Perrundle", "Zorluk"]);
  });

  it("handles a short input as a single window", async () => {
    const input = "escalate to Zorluk about the outage";
    const spans = await detectSemantic(input, detectors, mockGliner, 0.35);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe("Zorluk");
    expect(input.slice(spans[0]!.start, spans[0]!.end)).toBe("Zorluk");
  });
});

describe("semantic cutoffs", () => {
  const uncertain = {
    extractEntities: () =>
      Promise.resolve([
        { text: "Alice", label: "person", score: 0.3, start: 0, end: 5 },
        { text: "Paris", label: "location", score: 0.3, start: 6, end: 11 },
        { text: "Acme", label: "organization", score: 0.3, start: 12, end: 16 },
      ]),
  } as unknown as Gliner;

  const types = async (config: ReturnType<typeof resolveConfig>) => {
    const spans = await detectSemantic(
      "Alice Paris Acme",
      config.detectors,
      uncertain,
      config.semantic.threshold,
    );
    return spans.map((span) => span.type);
  };

  it("uses the calibrated address threshold for location predictions too", async () => {
    expect(await types(resolveConfig())).toEqual(["address"]);
    expect(await types(resolveConfig({ semantic: { model: "gliner-multi-pii" } }))).toEqual([]);
  });
  it("respects global and detector-specific configuration", async () => {
    expect(await types(resolveConfig({ semantic: { threshold: 0.35 } }))).toEqual([]);
    const semantic = { threshold: 0.5, thresholds: { person: 0.25, org: 0.3 } };
    expect(await types(resolveConfig({ semantic }))).toEqual(["person", "org"]);
  });
});

describe("repeated model work", () => {
  const counting = () => {
    const texts: string[] = [];
    const gliner = {
      extractEntities: (text: string): Promise<GlinerEntity[]> => {
        texts.push(text);
        return mockGliner.extractEntities(text, [], {});
      },
    } as unknown as Gliner;
    return { texts, gliner };
  };

  it("reads one line per template and places its findings on every repeat", async () => {
    const line = (second: number, ms: number): string =>
      `2026-03-07T10:00:${second}Z level=info msg="login ok for Zorluk" took ${ms}ms`;
    const input = [line(10, 5), "other Mikvane line", line(11, 1234), line(12, 42)].join("\n");
    const { texts, gliner } = counting();
    const spans = await detectSemantic(input, detectors, gliner, 0.35);

    expect(texts.join("").match(/login ok/g)).toHaveLength(1);
    for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
    expect(spans.map((span) => span.text).sort()).toEqual([
      "Mikvane",
      "Zorluk",
      "Zorluk",
      "Zorluk",
    ]);
    expect(new Set(spans.map((span) => span.start))).toHaveLength(4);
  });

  it("keeps short repeated lines as context", async () => {
    const { texts, gliner } = counting();
    const input = '{\n  "status": "open"\n},\n{\n  "status": "open"\n}';
    await detectSemantic(input, detectors, gliner, 0.35);
    expect(texts).toEqual([input]);
  });

  it("reuses windows between runs and forgets them on request", async () => {
    const input = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const { texts, gliner } = counting();
    const cache = new WindowCache();
    const run = (text: string) => detectSemantic(text, detectors, gliner, 0.35, { cache });
    await run(input);
    const windowCount = texts.length;
    await run(input);
    expect(texts).toHaveLength(windowCount);
    await run(input + " more");
    expect(texts).toHaveLength(windowCount + 1);
    cache.clear();
    await run(input);
    expect(texts).toHaveLength(2 * windowCount + 1);
  });

  it("keeps finished windows of an abandoned run", async () => {
    const input = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const { texts, gliner } = counting();
    const cache = new WindowCache();
    const onWindow = (done: number): void => {
      if (done === 2) throw new Error("superseded");
    };
    const abandoned = detectSemantic(input, detectors, gliner, 0.35, { cache, onWindow });
    await expect(abandoned).rejects.toThrow("superseded");
    expect(texts).toHaveLength(2);
    await detectSemantic(input, detectors, gliner, 0.35, { cache });
    expect(texts).toHaveLength(3);
  });
});

describe("numeric subtokens on repeated lines", () => {
  const line = (digits: string) =>
    "batch 410 address " + digits + " Lake Road - awaiting confirmation";

  it("keeps every nonempty subtoken in bounds across changes of width", () => {
    for (let width = 1; width <= 6; width++) {
      const first = line("7".repeat(width));
      const rows = [first, ...Array.from({ length: 6 }, (_, i) => line("8".repeat(i + 1)))];
      const input = rows.join("\n");
      const condensed = condense(input);
      const offset = first.indexOf("7");
      expect(condensed.text).toBe(first + "\n");
      for (let start = 0; start < width; start++) {
        for (let end = start + 1; end <= width; end++) {
          const text = first.slice(offset + start, offset + end);
          const expanded = condensed.expand([
            {
              start: offset + start,
              end: offset + end,
              text,
              detector: "address",
              type: "address",
              source: "semantic",
              score: 0.9,
            },
          ]);
          expect(expanded[0]!.text).toBe(text);
          expect(expanded).toHaveLength(rows.length);
          for (const [index, span] of expanded.entries()) {
            expect(input.slice(span.start, span.end)).toBe(span.text);
            if (index) expect(span.text).toBe("8".repeat(index === width ? end - start : index));
          }
        }
      }
    }
  });

  it("does not copy missing trailing whitespace as an empty span", () => {
    const first = line("11");
    const condensed = condense(first + "  \r\n" + line("4"));
    const start = first.length;
    expect(
      condensed.expand([
        {
          start,
          end: start + 2,
          text: "  ",
          detector: "org",
          type: "org",
          source: "semantic",
          score: 0.9,
        },
      ]),
    ).toHaveLength(1);
  });
});
