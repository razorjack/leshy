import { describe, expect, it } from "vite-plus/test";
import { classifyWindows, decode } from "../src/core/detect/semantic/classifier.ts";

describe("Newmean demo inference", () => {
  it.each([1, 254, 255, 444, 445, 1000])(
    "keeps all %i tokens through overlapping windows",
    async (length) => {
      const ids = Array.from({ length }, (_, index) => index + 10);
      const windows: number[] = [];
      const result = await classifyWindows(
        [0, ...ids, 2],
        1,
        async (tokens) => {
          expect(tokens.length).toBeLessThanOrEqual(256);
          expect(tokens[0]).toBe(0);
          expect(tokens.at(-1)).toBe(2);
          return Float32Array.from(tokens);
        },
        async (done, total) => {
          expect(done).toBe(windows.length);
          windows.push(total);
        },
      );
      expect(windows).toEqual(Array(windows.length).fill(windows.length));
      expect(Array.from(result.slice(1, -1))).toEqual(ids);
    },
  );

  it("joins a name across the midpoint of the overlap, preserving surrounding text", async () => {
    const logits = await classifyWindows(
      Array(300).fill(0),
      3,
      async (tokens) => {
        const result = new Float32Array(tokens.length * 3);
        if (tokens.length === 256) result[222 * 3 + 1] = 10;
        else result[33 * 3 + 2] = 10;
        return result;
      },
      async () => {},
    );
    const input = "📦 Maya Bennett!";
    const units = [
      { position: 222, start: 3, end: 7 },
      { position: 223, start: 8, end: 15 },
    ];
    expect(decode(input, units, logits, ["O", "B-PERSON", "I-PERSON"])).toMatchObject([
      { type: "person", text: "Maya Bennett", start: 3, end: 15 },
    ]);
  });

  it("rejects incomplete output instead of treating absent predictions as clean text", async () => {
    await expect(
      classifyWindows(
        [0, 5, 2],
        2,
        async () => new Float32Array(2),
        async () => {},
      ),
    ).rejects.toThrow("Unexpected classifier output");
  });
});
