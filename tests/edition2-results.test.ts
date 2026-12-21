import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect, it } from "vite-plus/test";

const base = "docs/evaluation/v2/";
const csv = (name: string) => {
  const [header, ...lines] = readFileSync(base + name + ".csv", "utf8")
    .trim()
    .split("\n");
  const fields = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    return Object.fromEntries(fields.map((field, i) => [field, values[i]!]));
  });
};
const scores = csv("scores");
const summary = (track: string, view = "plain", support = "all") =>
  scores.find((row) => row.track === track && row.view === view && row.support === support)!;
const markdown = readFileSync(base + "README.md", "utf8")
  .split("\n")
  .filter((line) => line.startsWith("| "))
  .map((line) =>
    line
      .split("|")
      .slice(1, -1)
      .map((text) => text.trim()),
  )
  .filter((cells) => /^\d+$/.test(cells[1]!));

it("checks the transferred archive, frozen sources, request denominators and CSVs", () => {
  const hash = createHash("sha256")
    .update(readFileSync(base + "ryzen.json.gz"))
    .digest("hex");
  expect(hash).toEqual("5578e178302f9e0ef3b1bf83c28f895df522b07e73270e191c0edcb81072d159");
  const output = execFileSync(process.execPath, ["scripts/edition2/panel-export.ts", "--check"], {
    encoding: "utf8",
  });
  expect(output.trim()).toBe(
    "Verified 86adad1c3fab855683abdfe6866498cb45c359a888438863355b7bce2f8829dc",
  );
  const all = scores.filter((row) => row.support === "all");
  expect(all.reduce((n, r) => n + 2 * Number(r.scheduledPairs), 0)).toEqual(11136);
  expect(all.reduce((n, r) => n + Number(r.positives) + Number(r.controls), 0)).toEqual(10362);
  for (const view of ["target", "block"]) {
    for (const id of ["nym", "nym-small"])
      expect(summary(id, view)).toMatchObject({ positives: "0", controls: "0", wholeUpper: "139" });
    expect(summary("rules", view, "common").scheduledPairs).toEqual("0");
  }
});

it("reconciles the displayed common and complete-pair tables with the correct denominators", () => {
  const shared = scores.filter(
    (row) => row.support === "common" && row.view === "plain" && !row.track!.startsWith("wasm-"),
  );
  expect(shared).toHaveLength(12);
  for (const row of shared)
    expect(row).toMatchObject({ positives: "94", controls: "94", mentions: "136" });
  const table = shared.map((r) => [r.rawWhole, r.whole, r.partial, r.full, r.alarms, r.damaged]);
  for (const id of ["gliner-x-small", "wasm-gliner-x-small"]) {
    for (const view of ["plain", "block", "target", "early", "late"]) {
      const r = summary(id, view);
      expect(r).toMatchObject({ positives: "96", controls: "96", mentions: "139" });
      table.push([r.whole, r.partial, r.full, r.unsafe]);
    }
  }
  expect(markdown.map((row) => row.slice(1))).toEqual(table);
  expect(summary("gliner-x-small")).toMatchObject({
    rawWhole: "2",
    whole: "1",
    alarms: "68",
    full: "137",
  });
  expect(summary("nym-small")).toMatchObject({
    rawWhole: "0",
    whole: "2",
    alarms: "3",
    full: "134",
  });
  const flips = csv("transitions").filter(
    (r) => r.group === "role" && r.view === "plain" && r.value === "org",
  );
  for (const [id, n] of [
    ["gliner-x-small", "1"],
    ["nym-small", "2"],
  ])
    expect(flips.find((r) => r.track === id)).toMatchObject({ fw: n, whole: n });
  const main = csv("contrasts").filter((r) => r.reference === "gliner-x-small");
  expect(main).toHaveLength(2);
  for (const r of main)
    expect(r).toMatchObject({
      pairs: "96",
      harmed: "3",
      helped: "0",
      unchanged: "93",
      gained: "0",
      lost: "31",
    });
});
