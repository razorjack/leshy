/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { build } from "vite";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { extensionCases } from "./extension-cases.ts";

const [study, captures] = process.argv.slice(2);
assert(study && /^[a-z0-9-]+$/.test(study) && captures);
const dir = resolve(".benchmark", study);
const outDir = join(dir, "desktop/dist");
assert(existsSync(outDir + "/index.html") && !existsSync(outDir + "/assets/extension.worker.js"));
const read = (file: string) => readFileSync(file, "utf8").trim().split("\n");
if (captures !== "--worker-only")
  for (const suite of ["incidents", "clients"]) {
    const rows = extensionCases(suite);
    const entries = read(join(captures, suite + ".jsonl"));
    const selected = new Set<number>();
    const changes = new Map<number, string[]>();
    for (const line of read(join(dir, "display/names-" + suite + "-changes.csv")).slice(1)) {
      const fields = line.split(",");
      if (fields[2] !== "display" || fields[3] !== "0") continue;
      const i = Number(fields[1]);
      changes.set(i, fields);
      selected.add(i);
      if (rows[i]!.format === "edit") selected.add(i - 1);
      if (rows[i]!.format === "block") selected.add(i + 1);
    }
    const subset = [];
    for (const i of Array.from(selected).sort((a, b) => a - b)) {
      const row = rows[i]!;
      const entry = JSON.parse(entries[i]!) as { i: number; input: string; original: Prediction[] };
      assert.equal(entry.i, i);
      assert.equal(entry.input, digest(row.input));
      const original = digest(
        await scrub(row.input, {
          config: resolveConfig(),
          semantic: async () => restore(row.input, entry.original),
        }),
      );
      const change = changes.get(i);
      if (change) assert.equal(change.at(-2), original);
      subset.push({ i, original, candidate: change?.at(-1) ?? original, changed: !!change });
    }
    assert(subset.length);
    writeFileSync(
      join(dir, suite + ".check.json"),
      JSON.stringify({ suite, corpus: digest(rows), subset }),
      { flag: "wx" },
    );
  }

// Independently implement the projection in the output loop. The generator
// and collision table still see the complete original spans.
let injected = false;
const transform = (source: string, id: string) => {
  if (!id.endsWith("/core/engine.ts")) return;
  const anchor = "output += input.slice(sourceCursor, span.start);";
  assert.equal(source.split(anchor).length, 2);
  injected = true;
  return source
    .replace(
      "let sourceCursor = 0;",
      "let sourceCursor = 0; const styled = unstyled(input) !== input;",
    )
    .replace(
      anchor,
      `
  const allowed = styled && span.source === "semantic" && span.type === "person" && !span.name && !span.validated;
  const prefix = allowed ? /^[|│,;:][ \\t]+(?=\\p{L})/u.exec(span.text) : null;
  const sourceStart = span.start + (prefix?.[0].length ?? 0);
  output += input.slice(sourceCursor, sourceStart);`,
    )
    .replace("sourceStart: span.start,", "sourceStart,");
};
await build({
  configFile: false,
  mode: "desktop",
  publicDir: false,
  plugins: [{ name: "study-crossing", enforce: "pre", transform }],
  build: {
    outDir,
    emptyOutDir: false,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: resolve("src/worker/detect.worker.ts"),
      output: { entryFileNames: "assets/extension.worker.js" },
    },
  },
});
assert(injected);
