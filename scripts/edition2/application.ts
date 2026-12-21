import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { styles } from "../../src/core/detect/terminal.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import { sources } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { editCases } from "../studies/worker-edits.ts";
import { sourceHash } from "../worker/plan.ts";
import { readPanel, render, sides, views, type Row } from "./panel/input.ts";
import { score } from "./panel/score.ts";

export const applicationSource = () =>
  sources([
    "src",
    "electron/main.ts",
    "electron/menu.ts",
    "electron/window-state.ts",
    "vite.config.ts",
    "index.html",
    "e2e/nym.worker.ts",
    "scripts/studies/nym-build.ts",
    "scripts/studies/nym-config.ts",
    "scripts/studies/nym-cache.ts",
    "scripts/demo-assets.ts",
    "scripts/studies/worker-edits.ts",
  ]);

export const studyIdentity = () => {
  const panel = sources(["scripts/edition2/panel", "scripts/edition2/runtime.ts"]);
  const source = sourceHash();
  const app = applicationSource();
  assert.equal(panel, "a5ae68de603512b6b4e0e61daf696e415a0fdffc48c0f189cb0834c1fcfeacd3");
  assert.equal(source, "265dafecb16fd82dacd075773fc442d2d88dedeb067d351361b1ea87982b78ad");
  assert.equal(app, "aa1843e2cb9f6bffb9ccb39577c8ee461b6e56bebb2cc2991a2667547a9dc40a");
  const runner = sources([
    "scripts/edition2/application.ts",
    "e2e/edition2-host.ts",
    "e2e/edition2-scan.ts",
    "e2e/edition2.ts",
  ]);
  return { panel, source, app, runner };
};

export const inputs = () => {
  const { incidents, manifest } = readPanel();
  assert.deepEqual(
    manifest,
    JSON.parse(readFileSync("scripts/edition2/panel/manifest.json", "utf8")),
  );
  const panel = views.map((view, index) => {
    const rows = incidents.flatMap((incident) => sides.map((side) => render(incident, side, view)));
    assert.equal(digest(rows), manifest.rendered[index]);
    return { view, rows };
  });
  const edits = editCases();
  assert.equal(edits.length, 576);
  return { panel, edits };
};

export const verifyEdits = (input: string, result: ScrubResult) => {
  let source = 0,
    output = 0;
  for (const edit of result.replacements) {
    const { sourceStart, sourceEnd, start, end, fake } = edit;
    assert([sourceStart, sourceEnd, start, end].every(Number.isInteger));
    assert(source <= sourceStart && sourceStart < sourceEnd && sourceEnd <= input.length);
    assert(output <= start && start <= end && end <= result.output.length);
    assert.equal(input.slice(source, sourceStart), result.output.slice(output, start));
    assert.equal(fake, result.output.slice(start, end));
    source = sourceEnd;
    output = end;
  }
  assert.equal(input.slice(source), result.output.slice(output));
};

export const finalScore = (row: Row, result: ScrubResult) => {
  verifyEdits(row.input, result);
  // A shipping worker returns only the edited text and replacements. Discard proposal fields.
  const final = score(row, [], result.replacements, result.output);
  return {
    targets: final.targets.map(({ after, literal }) => ({ after, literal })),
    changed: final.changed,
    damaged: final.damaged,
    extra: final.extra,
    repeats: final.repeats,
    eligible: final.eligible,
    inconsistent: final.inconsistent,
    styleChanged: styles(row.input) !== styles(result.output),
    text: final.text,
  };
};
export type Final = ReturnType<typeof finalScore>;
