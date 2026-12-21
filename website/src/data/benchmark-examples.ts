import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { digest } from "../../../scripts/climb/score.ts";
import { render, sides } from "../../../scripts/edition2/panel/input.ts";
import a from "../../../scripts/edition2/panel/fixtures/a.json";
import b from "../../../scripts/edition2/panel/fixtures/b.json";
import c from "../../../scripts/edition2/panel/fixtures/c.json";
import manifest from "../../../scripts/edition2/panel/manifest.json";
import { score, views, workers } from "./evaluation.ts";

interface Panel {
  view: string;
  rows: { targets: { after: string }[] }[];
}
interface Archive {
  report: { tracks: { model: string; panel: Panel[] }[] };
  checksum: string;
}
const { report, checksum }: Archive = JSON.parse(
  gunzipSync(readFileSync("../docs/evaluation/v2/application.json.gz")).toString(),
);
assert.equal(digest(report), checksum);

const incidents = [...a, ...b, ...c];
const plain = incidents.flatMap((incident) => sides.map((side) => render(incident, side, "plain")));
assert.equal(digest(plain), manifest.rendered[0]);

// The archive includes ambiguous targets. Keep their indices when selecting clear ones.
export const examples = incidents.flatMap(({ id, locale }, index) => {
  const row = index * 2;
  const { input, marks } = plain[row]!;
  return marks
    .filter((mark) => mark.role !== "tech")
    .flatMap(({ start, end, ambiguous, role }, target) =>
      ambiguous
        ? []
        : [
            {
              row,
              target,
              role,
              id,
              locale,
              before: input.slice(0, start),
              value: input.slice(start, end),
              after: input.slice(end),
            },
          ],
    );
});
assert.equal(examples.length, 139);

export const series = workers.map(({ id }) => {
  const track = report.tracks.find((track) => track.model === id)!;
  return views.map((view) => {
    const panel = track.panel.find((p) => p.view === view.id)!;
    const masks = examples.map(({ row, target, value }) => {
      const bits = panel.rows[row]!.targets[target]!.after;
      assert.match(bits, /^[01]+$/);
      assert.equal(bits.length, value.match(/[\p{L}\p{N}]/gu)!.length);
      return bits;
    });
    const counts = score(id, view.id);
    assert.equal(masks.filter((m) => !m.includes("0")).length, counts.full);
    assert.equal(masks.filter((m) => !m.includes("1")).length, counts.missed);
    return { masks, counts };
  });
});
