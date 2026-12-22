/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

type Row = Record<string, string>;
const figure = (lines: string[]) => [...lines, "</g>", "</svg>", ""].join("\n");
const pairs = ["AA", "AB", "BA", "BB"];
const styles = new Map([
  ["none", ["Visible", "#f7e6df", "#823721"]],
  ["address", ["Address", "#d9eeea", "#005449"]],
  ["org|address", ["Split", "#07665c", "#ffffff"]],
]);

const invoicePanel = (entries: Map<string, Row>, first: string, offset: number) => {
  const panel = [...entries.values()].filter((r) => r.order!.startsWith(first));
  assert.equal(panel.length, 16);
  const covered = panel.filter((r) => /^1+$/.test(r.person!)).length;
  const lines = [
    `<text x="${offset + 28}" y="111" font-size="18" font-weight="bold">${first} on invoice.created</text>`,
    `<text x="${offset + 425}" y="111" text-anchor="end" fill="#3c5566">${covered} of 16 covered</text>`,
  ];
  for (const [col, prefix] of pairs.entries()) {
    const x = offset + 76 + 89 * col;
    lines.push(
      `<text x="${x + 43}" y="146" text-anchor="middle" font-family="Menlo, monospace">${prefix}</text>`,
      `<text x="${offset + 45}" y="${182 + 51 * col}" text-anchor="middle" font-family="Menlo, monospace">${prefix}</text>`,
    );
    for (const [row, suffix] of pairs.entries()) {
      const order = first + prefix + suffix;
      const item = entries.get(order);
      assert(item, order);
      const style = styles.get(item.types!);
      assert(style, item.types);
      assert.match(item.person!, item.types === "none" ? /^0+$/ : /^1+$/);
      const [label, fill, ink] = style;
      const y = 155 + 51 * row;
      lines.push(
        `<g><title>${order} · ${label}</title><rect x="${x}" y="${y}" width="85" height="46" rx="4" fill="${fill}"/>`,
        `<text x="${x + 42.5}" y="${y + 29}" text-anchor="middle" fill="${ink}" font-weight="bold">${label}</text>`,
        "</g>",
      );
    }
  }
  return lines;
};

export const invoiceFigure = (rows: Row[]) => {
  const desktop = rows.filter((r) => r.track === "original");
  const entries = new Map(desktop.map((r) => [r.order!, r]));
  assert.equal(desktop.length, 32);
  assert.equal(entries.size, 32);
  return figure([
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="462" viewBox="0 0 900 462" role="img" aria-labelledby="title desc">',
    '<title id="title">One invoice, 32 equivalent styles</title>',
    '<desc id="desc">With bold first on the opening event the name stayed visible in all 16 cases. With magenta first it stayed visible in four, became an address in four and split into two replacements in eight.</desc>',
    '<rect width="900" height="462" fill="white"/>',
    '<g font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#16293a">',
    '<text x="24" y="33" font-size="22" font-weight="bold">What happened to Una Lakewell?</text>',
    '<text x="24" y="60">Each cell is one way of styling the same invoice. A puts bold first. B puts magenta first.</text>',
    '<path d="M24 79H876 M450 99V364 M24 386H876" stroke="#cfdbde"/>',
    ...invoicePanel(entries, "A", 0),
    ...invoicePanel(entries, "B", 440),
    '<text x="24" y="412">Columns give the orders on the first payer and the second event. Rows give the second payer and the name.</text>',
    '<text x="24" y="438">Split means an organization and an address. No cell used a person replacement.</text>',
  ]);
};

const contrasts = [
  ["Desktop baseline", "before", false, "off", 162],
  ["Desktop correction", "after", true, "on", 212],
  ["Withhold evidence", "withheld", false, "on", 268],
  ["Return evidence", "supplied", true, "off", 318],
] as const;

export const keepFigure = (rows: Row[]) => {
  const losses = rows.filter((r) => r.relation !== "exact" && r.before !== r.after);
  assert.equal(losses.length, 11);
  assert.equal(new Set(losses.map((r) => r.id)).size, 7);
  assert(losses.every((r) => r.localHidden === "1" && r.localKept === "1" && r.crossing === "0"));
  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="425" viewBox="0 0 900 425" role="img" aria-labelledby="title desc">',
    '<title id="title">What decides whether the other spelling is visible?</title>',
    '<desc id="desc">In 11 trials across 7 source cases the technical label was restored whenever Keep was on. The other spelling stayed covered whenever repeat detection received evidence from the technical label, even with Keep on.</desc>',
    '<rect width="900" height="425" fill="white"/>',
    '<g font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#16293a">',
    '<text x="24" y="36" font-size="22" font-weight="bold">What decides whether the other spelling is visible?</text>',
    '<text x="24" y="64">All 11 trials with a loss on a different spelling behaved the same way across 7 source cases.</text>',
    '<path d="M24 86H876 M24 131H876 M24 237H876 M24 347H876" stroke="#cfdbde"/>',
    '<text x="24" y="115" font-weight="bold">Run</text>',
    '<text x="238" y="115" font-weight="bold">Keep</text>',
    '<text x="330" y="115" font-weight="bold">Label used for repeats</text>',
    '<text x="550" y="115" font-weight="bold">Selected label</text>',
    '<text x="726" y="115" font-weight="bold">Other spelling</text>',
  ];
  for (const [label, arm, keep, source, y] of contrasts) {
    const evidence = source === "off";
    assert(losses.every((r) => r[source] === (evidence ? "1" : "0")));
    assert(losses.every((r) => (evidence ? /^1+$/ : /^0+$/).test(r[arm]!)));
    lines.push(
      `<text x="24" y="${y}">${label}</text>`,
      `<text x="238" y="${y}">${keep ? "On" : "Off"}</text>`,
      `<text x="330" y="${y}">${evidence ? "Yes" : "No"}</text>`,
      `<text x="550" y="${y}">${keep ? "Restored" : "Replaced"}</text>`,
      `<rect x="712" y="${y - 23}" width="149" height="34" fill="${evidence ? "#d9eeea" : "#f7e6df"}" rx="4"/>`,
      `<text x="726" y="${y}" fill="${evidence ? "#005449" : "#823721"}" font-weight="bold">${evidence ? "Covered" : "Visible"}</text>`,
    );
  }
  lines.push(
    '<text x="24" y="378">Only the last two rows change the information passed to repeat detection. The input and model predictions</text>',
    '<text x="24" y="400">stay fixed. Keep still decides whether the selected label is restored.</text>',
  );
  return figure(lines);
};

if (import.meta.main) {
  const out = process.argv[2];
  for (const [source, name, render] of [
    ["invoice", "invoice-orders", invoiceFigure],
    ["exchange", "keep-evidence", keepFigure],
  ] as const) {
    const [header, ...lines] = readFileSync("docs/research/transfer/" + source + ".csv", "utf8")
      .trimEnd()
      .split("\n");
    const keys = header!.split(",");
    const svg = render(
      lines.map((line) => {
        const values = line.split(",");
        assert.equal(values.length, keys.length);
        return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
      }),
    );
    if (out) writeFileSync(out + "/" + name + ".svg", svg, { flag: "wx" });
    else assert.equal(readFileSync("docs/research/drafts/" + name + ".svg", "utf8"), svg);
  }
}
