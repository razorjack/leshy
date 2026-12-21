import { expect, it, vi } from "vite-plus/test";
import { resolveConfig, type ConfigOverrides } from "../src/core/config.ts";
import { detect, scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";
import { session } from "../src/state/session.svelte.ts";
import { copyScrubbed, copyAndClear } from "../src/lib/commands.svelte.ts";
import { tabulate } from "../src/lib/table.ts";
import { correct, project, effects } from "../scripts/studies/separator-measures.ts";
import { separatorCases } from "../scripts/studies/separator-cases.ts";
import { digest } from "../scripts/climb/score.ts";

const { scan, copy } = vi.hoisted(() => ({ scan: vi.fn(), copy: vi.fn() }));
vi.mock("../src/worker/client.ts", () => ({
  ScrubWorker: class {
    warmup() {}
    forget() {}
    cancel() {}
    scrub = scan;
  },
}));
vi.mock("../src/state/clipboard.svelte.ts", () => ({ clipboard: { copy } }));

const prediction = (input: string, text: string): Span => {
  const start = input.indexOf(text);
  expect(start).toBeGreaterThanOrEqual(0);
  return {
    start,
    end: start + text.length,
    type: "person",
    detector: "person",
    text,
    source: "semantic",
    score: 0.91,
  };
};

it("freezes both independent panels with distinct raw inputs", () => {
  const infra = separatorCases("infra"),
    product = separatorCases("product");
  expect(digest(infra)).toBe("c6b55800da07ceebeac4c25193e7a3d134c96356221f84693ec4ee5990df4a7b");
  expect(digest(product)).toBe("be6a43d83822c193d3deefd9f22b255eabc08b74991b8b006dc3827d86c84e6c");
  expect(new Set([...infra, ...product].map((row) => row.input)).size).toBe(18432);
});

it("exports the projected text and reproduces the ineffective Keep action on its shorter highlight", async () => {
  const row = separatorCases("infra").find((r) => r.id === "rollout-shell/0/person/block")!;
  const hit = prediction(row.input, ": Idra");
  const result = await correct(row.input, [hit], {});
  scan.mockImplementation(
    async (input: string, overrides: ConfigOverrides) =>
      (await correct(input, [hit], overrides)).candidate,
  );
  session.setInput(row.input, true);
  copyScrubbed();
  expect(copy).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(session.stage).toBe("done"));
  expect(session.output).toBe(result.candidate.output);
  expect(session.output).toContain("Approved by: ");
  copyScrubbed();
  expect(copy).toHaveBeenCalledExactlyOnceWith(result.candidate.output);
  const table = tabulate(row.input, session.replacements, {
    filter: "",
    sortBy: "original",
    descending: false,
  });
  const name = table.find((r) => r.original === "Idra")!;
  expect(name.fake).toBe(result.original.replacements[0]!.fake);
  session.keep(name.original);
  expect(session.canExport).toBe(false);
  await vi.waitFor(() => expect(session.stage).toBe("done"));
  expect(session.output).toBe(result.candidate.output);
  session.setInput(row.input, true);
  await vi.waitFor(() => expect(session.stage).toBe("done"));
  session.keep(hit.text);
  await vi.waitFor(() => expect(session.stage).toBe("done"));
  expect(session.output).toBe(row.input);
  session.redact(name.original);
  await vi.waitFor(() => expect(session.stage).toBe("done"));
  expect(session.output).not.toContain("Idra");
  expect(session.replacements.some((r) => r.type === "manual")).toBe(true);
  const final = session.output;
  copy.mockResolvedValueOnce(true);
  await copyAndClear();
  expect(copy).toHaveBeenLastCalledWith(final);
  expect(session.input).toBe("");
});

it("can reverse Keep with a second prediction while both initial results stay identical", async () => {
  const { input } = separatorCases("infra").find((r) => r.id === "rollout-shell/0/person/block")!;
  const one = [prediction(input, ": Idra")];
  const two = [...one, prediction(input, "Idra")];
  const initial = await correct(input, one, {});
  expect(await correct(input, two, {})).toEqual(initial);
  const keep = { keep: ["Idra"] };
  expect((await correct(input, one, keep)).candidate).toEqual(initial.candidate);
  expect((await correct(input, two, keep)).candidate.output).toBe(input);
});

it("counts lost punctuation inside one identity even if no letter is exposed", async () => {
  const input = "\x1b[36mreview | Rivera, Nadia | idle\x1b[0m";
  const mark = prediction(input, "Rivera, Nadia");
  const { original, candidate } = await correct(input, [prediction(input, ", Nadia")], {});
  expect(
    effects({ input, id: "inverted", format: "block", gold: [mark] }, original, candidate),
  ).toMatchObject({ internal: 1, lost: 2, letters: 0, newWhole: 0 });
});

it("can show two fakes for the same name when the original separators differ", async () => {
  const input = "\x1b[36mreview | Marta Kowalska | ready\nassigned: Marta Kowalska\x1b[0m";
  const hits = ["| Marta", ": Marta"].map((text) => prediction(input, text));
  const { original, candidate } = await correct(input, hits, {});
  const view = { filter: "", sortBy: "original" as const, descending: false };
  const rows = tabulate(input, candidate.replacements, view);
  expect(rows.map((r) => r.original)).toEqual(["Marta", "Marta"]);
  expect(new Set(rows.map((r) => r.fake)).size).toBe(2);
  expect(candidate.replacements.map((r) => r.fake)).toEqual(
    original.replacements.map((r) => r.fake),
  );
  const shown = await correct(input, hits, { keep: ["Marta"] });
  expect(shown.candidate).toEqual(candidate);
  const full = await correct(input, hits, { keep: hits.map((s) => s.text) });
  expect(full.candidate.output).toBe(input);
});

it("rejects a custom fake identical to the newly highlighted text", async () => {
  const input = "\x1b[36mreview | Elsa | idle\x1b[0m";
  const custom = {
    kind: "semantic" as const,
    id: "local-name",
    type: "person",
    label: "Display name",
    labels: ["local-name"],
    enabled: true,
    generate: () => "Elsa",
  };
  const context = {
    config: resolveConfig({ detectors: [custom] }),
    semantic: async () => [{ ...prediction(input, "| Elsa"), detector: custom.id }],
  };
  const spans = await detect(input, context);
  const original = await scrub(input, context);
  expect(original.replacements[0]?.fake).toBe("Elsa");
  expect(() => project(input, spans, original, [])).toThrow();
});
