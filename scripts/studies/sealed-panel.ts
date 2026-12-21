/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { modelView } from "./style-projection.ts";
import { renderPanel, type Incident } from "./transfer-panel.ts";

const checksum = "3f0ed544ae7fdf96c66036192605038c5b897ca6361d658086cda1c422985e2d";
const families = "axd dsz gvp kxv lhb nrc qbl rqe ufn vtw yjk ztm".split(" ");
const marks = /\{\{(person|org|tech)\|([^{}\r\n|]+)\}\}/gu;

export const validatePairs = (items: Incident[]) => {
  const documents = new Set<string>();
  const totals = { person: 0, org: 0, tech: 0 };
  for (const item of items) {
    if (
      Object.keys(item).sort().join() !== "clean,family,id,positive" ||
      Object.values(item).some((value) => typeof value !== "string")
    )
      throw Error("Invalid fields");
    const counts = [item.positive, item.clean].map((source, side) => {
      const plain = source.replace(marks, "$2");
      if (
        documents.has(plain) ||
        plain.includes("{{") ||
        plain.includes("}}") ||
        plain.includes("\x1b")
      )
        throw Error("Invalid or duplicate document");
      documents.add(plain);
      const hits = Array.from(source.matchAll(marks));
      for (const hit of hits) {
        const role = hit[1] as keyof typeof totals;
        const value = hit[2]!;
        if (
          (role === "tech") !== Boolean(side) ||
          value.trim() !== value ||
          !/[\p{L}\p{N}]/u.test(value)
        )
          throw Error("Invalid annotation");
        totals[role]++;
      }
      return hits.length;
    });
    if (!counts[0] || counts[0] !== counts[1]) throw Error("Unmatched annotations");
  }
  const rows = renderPanel(items);
  for (const [i, row] of rows.entries()) {
    const plain = rows[i - (i % 3)]!;
    if (
      modelView(row.input).text !== plain.input ||
      row.gold.some((mark, j) => {
        const ref = plain.gold[j]!;
        return row.input.slice(mark.start, mark.end) !== plain.input.slice(ref.start, ref.end);
      })
    )
      throw Error("Projection mismatch");
  }
  return { rows, totals };
};

export const sealedPanel = () => {
  const bytes = readFileSync(process.env.LESHY_SEALED_PANEL ?? "");
  if (bytes.length !== 46427 || createHash("sha256").update(bytes).digest("hex") !== checksum)
    throw Error("Panel does not match the December 21 manifest");
  const items: Incident[] = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (
    items.length !== 96 ||
    families.some((f) => items.filter((item) => item.family === f).length !== 8)
  )
    throw Error("Unexpected family counts");
  const { rows, totals } = validatePairs(items);
  if (totals.person !== 80 || totals.org !== 69 || totals.tech !== 149)
    throw Error("Unexpected roles");
  return rows;
};
