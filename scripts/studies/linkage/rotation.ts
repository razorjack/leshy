import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { salts } from "./panel.ts";
import { view } from "./score.ts";
import { search, surrounding } from "./search.ts";
import { transferCapture } from "./transfer-capture.ts";
import { transferPanel } from "./transfer.ts";

const cards = (root: string, salt: string) => {
  const { index } = transferCapture(root, salt);
  const labels = new Map<string, string[]>();
  for (const g of transferPanel()) {
    const values = g.cards.map((t) => {
      const result = index.get(t.input)!;
      const { coverage, values } = view(t, result);
      assert.equal(coverage, "1");
      assert(values[0]);
      return values[0];
    });
    const earlier = labels.get(g.style) ?? [];
    assert.equal(earlier.length, g.group * 32);
    labels.set(g.style, [...earlier, ...values]);
  }
  return labels;
};

// Send all matching card positions to the scorer, including ties across directories.
const reader = (labels: string[]) => {
  assert.equal(labels.length, 1024);
  const groups = new Map<string, number>();
  const owners: number[][] = [];
  for (const [actor, display] of labels.entries()) {
    if (!groups.has(display)) {
      groups.set(display, groups.size);
      owners.push([]);
    }
    owners[groups.get(display)!]!.push(actor);
  }
  return (parts: string[]) => {
    const values = search(parts, groups);
    if (values === "-") return values;
    return values
      .split("+")
      .flatMap((key) => owners[parseInt(key, 36)]!)
      .join(".");
  };
};

const [desktop, demo, out] = process.argv.slice(2);
assert(desktop && demo && out);
const lines = [
  "salt,style,group,actor,format,desktop,desktopOther,desktopContext,demo,demoOther,demoContext",
];
const directories = salts.map((salt) => {
  const a = cards(desktop, salt);
  assert.deepEqual(a, cards(demo, salt));
  return a;
});
for (const [i, salt] of salts.entries()) {
  const sources = [desktop, demo].map((dir) => transferCapture(dir, salt).index);
  for (const g of transferPanel()) {
    const original = reader(directories[i]!.get(g.style)!);
    const rotated = reader(directories[(i + 1) % salts.length]!.get(g.style)!);
    for (const [actor, row] of g.queries.entries()) {
      for (const { format, input, mark } of row) {
        const choices = sources.flatMap((index) => {
          const release = index.get(input)!;
          const parts = [release.output];
          return [original(parts), rotated(parts), original(surrounding(mark, release))];
        });
        lines.push([i, g.style, g.group, actor, format, ...choices].join(","));
      }
    }
  }
}
writeFileSync(out + "/rotations.csv", lines.join("\n") + "\n", { flag: "wx" });
