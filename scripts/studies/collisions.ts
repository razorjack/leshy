import type { PrecisionCase } from "./precision.ts";

const events = [
  ["Max Power", "3.5 kW"],
  ["Grace Period", "90 s"],
  ["Page Size", "64 KiB"],
  ["Average Speed", "35 mph"],
  ["Mark Price", "51 GBP"],
  ["Peak Load", "60 kg"],
  ["Sample Rate", "16 kHz"],
  ["Window Height", "180 px"],
  ["Transfer Started", "queue 3"],
  ["Backup Completed", "ok"],
  ["Connection Closed", "timeout"],
  ["Access Denied", "retry"],
  ["Session Expired", "sign in"],
  ["File Uploaded", "ok"],
  ["Request Failed", "timeout"],
  ["Update Available", "pending"],
] as const;

const clocks = ["11:16 ", "[15:26:10.272] ", "2026-03-19T23:11:04Z "];

const gap = Array.from({ length: 8 }, (_, i) => "[10:2" + i + "] DEBUG tick=" + i).join("\n");

type Reading = "rotated" | "shared" | "alias";

// "shared" marks only the declared company. "alias" gives the very
// same bytes the alternative reading that the company sent the line.
// Rotate the business names to keep their marginal distribution fixed.
const group = (reading: Reading, index: number, clock: string, caps: boolean) => {
  const [name, detail] = events[index]!;
  const other = (index + events.length / 2) % events.length;
  const company = events[reading === "rotated" ? other : index]![0] + " LLC";
  const label = caps ? name.toUpperCase() : name;
  const message = clock + label + ": " + detail;
  const field = 'company="' + company + '"';
  const rows: PrecisionCase[] = [];
  for (const distance of ["near", "far"]) {
    const delimiter = distance === "near" ? "\n" : "\n" + gap + "\n";
    for (const first of [true, false]) {
      const input = first ? field + delimiter + message : message + delimiter + field;
      const start = input.indexOf(company);
      const gold = [{ start, end: start + company.length, type: "org" }];
      const offset = (first ? field.length + delimiter.length : 0) + clock.length;
      const heading = { start: offset, end: offset + label.length };
      const controls = [];
      if (reading === "alias") gold.push({ ...heading, type: "org" });
      else controls.push(heading);
      const id = [
        reading,
        index,
        clocks.indexOf(clock),
        Number(caps),
        distance,
        Number(first),
      ].join("/");
      gold.sort((left, right) => left.start - right.start);
      rows.push({ id, input, format: distance, gold, controls });
    }
  }
  return rows;
};

export const collisionCases = (reading: Reading) => {
  const cases: PrecisionCase[] = [];
  for (const index of events.keys())
    for (const clock of clocks)
      for (const caps of [false, true]) cases.push(...group(reading, index, clock, caps));
  return cases;
};
