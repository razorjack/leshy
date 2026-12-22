import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { digest } from "../../climb/score.ts";
import { variant } from "../style-order.ts";
import { emissions, codes } from "./programs.ts";
import { raw } from "./raw.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const tmux = (...args: string[]) =>
  execFileSync("tmux", args, { encoding: "utf8", timeout: 10000, maxBuffer: 8 * 1024 * 1024 });
const display = (documents: string[]) => {
  const lines = documents.flatMap((text) => text.split("\n"));
  assert(lines.every((line) => line.length < 550));
  const scratch = mkdtempDisposableSync("/tmp/leshy-pane-");
  const prefix = ["-S", join(scratch.path, "socket"), "-f", "/dev/null"];
  const file = join(scratch.path, "input");
  assert(/^\/tmp\/leshy-pane-[a-zA-Z0-9]+\/input$/.test(file));
  const marker = "end-of-transfer-fixtures";
  const height = lines.length + 3;
  try {
    writeFileSync(file, documents.map((text) => text + "\x1b[0m\n").join("") + marker + "\n");
    tmux(
      ...prefix,
      "new-session",
      "-d",
      "-x",
      "640",
      "-y",
      String(height),
      "/bin/cat " + file + "; read _",
    );
    try {
      const deadline = Date.now() + 15000;
      do {
        const result = tmux(...prefix, "capture-pane", "-ep").split("\n");
        if (result.includes(marker)) {
          assert.equal(result.indexOf(marker), lines.length);
          return result.slice(0, lines.length);
        }
      } while (Date.now() < deadline);
      throw Error("Incomplete terminal capture");
    } finally {
      tmux(...prefix, "kill-server");
    }
  } finally {
    scratch.remove();
  }
};
const totals: object[] = [];
const compare = (source: string, pairs: readonly (readonly string[])[]) => {
  const lines = pairs.map((pair) => {
    const chunks = pair.map((text) => text.split("\n"));
    assert(chunks.every((c) => c.length === chunks[0]!.length));
    return chunks;
  });
  const result = display(pairs.flat());
  let i = 0;
  for (const group of lines) {
    const screens = group.map((chunk) => {
      const start = i;
      i += chunk.length;
      return result.slice(start, i);
    });
    for (const screen of screens) assert.deepEqual(screen, screens[0]);
  }
  totals.push({
    source,
    groups: pairs.length,
    documents: pairs.flat().length,
    lines: i,
    screen: digest(result),
  });
};
const pub = (code: string) => variant(code).filter((r) => r.panel === "public" && !r.clean);
const aa = pub(codes[0]),
  bb = pub(codes[1]),
  technical = variant("technical"),
  sensitive = variant("sensitive");
compare(
  "individual",
  aa.map((r, i) => [r.input, bb[i]!.input, technical[i]!.input, sensitive[i]!.input]),
);
const controls = codes.map((code) => variant(code).filter((r) => r.panel === "public" && r.clean));
compare(
  "individual controls",
  controls[0]!.map((r, i) => [r.input, controls[1]![i]!.input]),
);
const invoice = aa.find(
  (r) => r.input.includes("Ridgepetal Labs") && r.input.includes("invoice.created"),
)!.input;
assert.equal(invoice.split("\x1b[1;35m").length, 6);
compare("invoice", [
  Array.from({ length: 32 }, (_, index) => {
    let bit = 4;
    return invoice.replaceAll("\x1b[1;35m", () =>
      index & (1 << bit--) ? "\x1b[35;1m" : "\x1b[1;35m",
    );
  }),
]);
const block = ["A", "B", "AA", "AB", "BA", "BB"].map(variant);
compare(
  "block",
  block[0]!.map((_, i) => block.map((group) => group[i]!.input)),
);
const keys = emissions("jq");
compare(
  "jq",
  keys[0]!.map((r, i) => [r.input, keys[1]![i]!.input]),
);
const grep = emissions("grep");
compare(
  "grep",
  grep[0]!.map((_, i) =>
    grep.flatMap((rows, j) => {
      const input = rows[i]!.input;
      const opening = "\x1b[" + codes[j] + "m";
      const erase = "\x1b[K",
        reset = "\x1b[m";
      return [
        input,
        input.replaceAll(opening + erase, reset + opening).replaceAll(erase, reset),
        input.replaceAll(erase, ""),
      ];
    }),
  ),
);
compare(
  "original messages",
  raw().map(([a, b]) => [a.input, b.input]),
);
// Accept only the published synthetic worker outputs for the display probe.
const verified = JSON.parse(readFileSync("docs/research/transfer/worker.json", "utf8")) as {
  name: string;
  outputs: string;
}[];
const { results } = JSON.parse(readFileSync(dir + "/worker-grep.json", "utf8")) as {
  results: { output: string }[];
};
assert.equal(digest(results), verified.find((r) => r.name === "grep")!.outputs);
// Isolate each damaged record. A cursor command could affect earlier lines.
const rows = grep.flat();
const sentinel = "previous record";
const intact = new RegExp("\x1b" + String.raw`\[[\d;]*m|\x1b\[K`, "g");
const fragment = new RegExp("\x1b" + String.raw`\[(S|975 K|274 K)`);
const fragments = results.flatMap(({ output }, index) => {
  const stripped = output.replaceAll(intact, "");
  if (!stripped.includes("\x1b")) return [];
  const match = fragment.exec(stripped);
  assert(match);
  const control = output.replace(match[0]!, match[1]!);
  assert(!control.replaceAll(intact, "").includes("\x1b"));
  const [before, after] = display([sentinel, output]).map(stripVTControlCharacters);
  const [prior, expected] = display([sentinel, control]).map(stripVTControlCharacters);
  assert.equal(prior, sentinel);
  return [
    {
      index,
      id: rows[index]!.id,
      side: rows[index]!.clean ? "clean" : "positive",
      order: index < 192 ? "A" : "B",
      suffix: match[1],
      priorChanged: before !== prior,
      lineChanged: after !== expected,
    },
  ];
});
const report = { version: tmux("-V").trim(), totals, fragments };
writeFileSync(out + "/display.json", JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
console.log(totals, fragments.length);
