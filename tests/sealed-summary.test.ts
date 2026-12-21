import { expect, it } from "vite-plus/test";
import { flows, summarizeEdits } from "../scripts/studies/sealed-summary.ts";

const edit = {
  i: 1,
  index: 0,
  kind: "partial",
  strict: true,
  proposals: "hash",
  incident: "pair",
} as const;
const outcome = {
  atRisk: true,
  changed: true,
  targetFull: true,
  targetLoss: false,
  otherLoss: true,
  otherLetter: true,
  remoteLoss: true,
  remoteLetter: true,
  lostLetter: true,
  exposed: true,
  gained: true,
  lost: true,
  damaged: false,
  lostUnits: 2,
  gainedUnits: 5,
  damagedUnits: 0,
  newUnsafe: false,
  nowSafe: false,
  aloneOther: false,
};
const unaffected = {
  ...outcome,
  otherLoss: false,
  otherLetter: false,
  remoteLoss: false,
  remoteLetter: false,
  lostLetter: false,
  exposed: false,
  gained: false,
  lost: false,
  lostUnits: 0,
  gainedUnits: 0,
  changed: false,
};
const header = Object.keys({ ...edit, ...outcome }).join(",");
const next = { ...edit, i: 7 };
const other = { ...edit, i: 19, incident: "other" };
const partial = { ...other, i: 25, strict: false };
const plan = [
  edit,
  next,
  { ...edit, i: 13, kind: "exact", strict: false } as const,
  other,
  partial,
];
const csv = [
  header,
  ...[edit, next].map((row) => Object.values({ ...row, ...outcome }).join(",")),
  ...[other, partial].map((row) => Object.values({ ...row, ...unaffected }).join(",")),
].join("\n");

it("counts repeated losses once per incident and retains unchanged interventions", () => {
  const groups = summarizeEdits("gliner", plan, csv);
  expect(groups.find((row) => row.group === "strict")).toMatchObject({
    edits: 3,
    incidents: 2,
    otherLetter: 2,
    otherLetterIncidents: 1,
    remoteLetterIncidents: 1,
    changed: 2,
    lostUnits: 4,
  });
  expect(groups.find((row) => row.group === "all")).toMatchObject({ edits: 4, incidents: 2 });
  expect(groups.find((row) => row.group === "partial")).toMatchObject({ edits: 1, changed: 0 });
  expect(groups.find((row) => row.group === "disjoint")).toMatchObject({ edits: 0, incidents: 0 });
});

it("rejects incomplete, mismatched and malformed effect ledgers", () => {
  expect(() => summarizeEdits("gliner", plan.slice(1), csv)).toThrow();
  expect(() => summarizeEdits("gliner", [edit, ...plan], csv)).toThrow("Duplicate target");
  expect(() => summarizeEdits("gliner", plan, csv.replace("hash", "different"))).toThrow();
  expect(() => summarizeEdits("gliner", plan, csv.replace("pair,true", "pair,unknown"))).toThrow();
});

it("counts opposite shifts in whole misses even if the total stays constant", () => {
  const lost = { adapter: "partial", policy: "partial", final: "whole" } as const;
  const gained = { adapter: "whole", policy: "whole", final: "partial" } as const;
  const steady = { adapter: "covered", policy: "covered", final: "partial" } as const;
  expect(flows({ g: [lost, gained], n: [steady, steady] })).toEqual({
    gLost: 1,
    gGained: 1,
    nLost: 0,
    nGained: 0,
  });
});
