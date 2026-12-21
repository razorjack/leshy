import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { sources } from "../climb/identity.ts";
import { hardware } from "../worker/plan.ts";
import { studyIdentity, type Final } from "./application.ts";
import { views, type View } from "./panel/input.ts";
import { type Pair, complete, clear, delta } from "./panel/score.ts";
import { editReport } from "../studies/worker-edits.ts";

const directory = ".benchmark/s2/checks/";
const reference = ".benchmark/edition2/independent/";
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const identity = studyIdentity();
const host = hardware();
const models = ["gliner", "nym", "demo"] as const;
type Model = (typeof models)[number];
const baseline = read(reference + "report.json");
assert.equal(
  baseline.observations,
  "da33fd8456c43a0fad9438b70341a221906f7785d1cc0e6479443956b3bf5cb3",
);
assert.equal(
  digest(baseline.report),
  "86adad1c3fab855683abdfe6866498cb45c359a888438863355b7bce2f8829dc",
);
const tracks = baseline.report.summaries
  .filter((s: { view: View }) => s.view === "plain")
  .map((s: { track: string }) => s.track) as string[];
const prior = new Map<string, Pair[]>();
const fingerprints = [];
for (const track of tracks) {
  const count = track === "rules" || track.includes("gliner") ? 5 : 1;
  for (let i = 0; i < count; i++) {
    const { result } = read(reference + track + "-" + i + ".json");
    fingerprints.push(digest(result));
    for (const [view, pairs] of Object.entries(result as Record<string, Pair[]>)) {
      const key = track + "/" + view;
      prior.set(key, [...(prior.get(key) ?? []), ...pairs]);
    }
  }
}
assert.equal(digest(fingerprints), baseline.observations);

const contrast = (scores: Final[], track: string, view: View) => {
  const pairs = prior.get(track + "/" + view);
  if (!pairs) return null;
  assert.equal(pairs.length * 2, scores.length);
  let positive = 0,
    clean = 0,
    maskChanges = 0,
    gained = 0,
    lost = 0,
    compared = 0;
  for (const [i, pair] of pairs.entries()) {
    if (!complete(pair)) continue;
    compared++;
    const app = scores[i * 2]!;
    positive += Number(pair.positive.text !== app.text);
    clean += Number(pair.clean.text !== scores[i * 2 + 1]!.text);
    const before = clear(pair.positive)
      .map((t) => t.after)
      .join("");
    const after = app.targets
      .filter((_, index) => !pair.positive.targets[index]!.ambiguous)
      .map((t) => t.after)
      .join("");
    maskChanges += Number(before !== after);
    const change = delta(before, after);
    gained += change.gained;
    lost += change.lost;
  }
  return { track, compared, positive, clean, maskChanges, gained, lost };
};

interface Result {
  version: string;
  environment: { isolated: boolean; cores: number; agent: string };
  worker: string;
  outputs: string;
  scores: Final[];
}
interface Edits {
  count: number;
  corpus: string;
  cached: string;
  reset: string;
  differences: number[];
  undoDifferences: number;
  changes: ReturnType<typeof editReport>["groups"];
}

const collect = (model: Model) => {
  const build = read(directory + model + "-plain.json").meta.build as string;
  const checkpoint = <T>(label: string): T => {
    const { meta, report, checksum } = read(directory + model + "-" + label + ".json");
    assert.equal(checksum, digest([meta, report]));
    assert.deepEqual(meta.identity, identity);
    assert.deepEqual(meta.host, host);
    assert.equal(meta.model, model);
    assert.equal(meta.label, label);
    assert.equal(meta.load, "shared");
    assert.equal(meta.build, build);
    assert.equal(meta.kernel, baseline.meta.kernel);
    return report as T;
  };
  const tracks = {
    gliner: ["wasm-gliner-x-small", "gliner-x-small"],
    nym: ["nym-small"],
    demo: ["pii-small"],
  };
  const panel = views.map((view) => {
    const { scores, ...info } = checkpoint<Result>(view);
    assert.equal(scores.length, 192);
    const adapters = tracks[model]
      .map((track) => contrast(scores, track, view))
      .filter((x) => x !== null);
    const rows = scores.map(({ text, ...row }) => {
      assert.match(text, /^[0-9a-f]{64}$/);
      return row;
    });
    return { view, ...info, adapters, rows };
  });
  const behavior = checkpoint<{ longUnits: number; stale: boolean; outputs: string }>("behavior");
  const edits = checkpoint<Edits>("edits");
  return { model, build, panel, behavior, edits };
};
const ui = read(directory + "ui.json") as { source: string; models: string[]; passed: string[] };
assert.equal(ui.source, sources(["e2e/edition2-ui.ts", "e2e/edition2-host.ts"]));
const report = {
  identity,
  host,
  kernel: baseline.meta.kernel as string,
  load: "shared",
  ui,
  ortWeb: read("node_modules/onnxruntime-web/package.json").version as string,
  playwright: read("e2e/node_modules/@playwright/test/package.json").version as string,
  observations: baseline.observations as string,
  tracks: models.map(collect),
};
export type ApplicationReport = typeof report;
writeFileSync(
  ".benchmark/s2/application.json",
  JSON.stringify({ report, checksum: digest(report) }) + "\n",
  { flag: "wx" },
);
console.log(digest(report));
