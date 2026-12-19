import type { PrecisionCase } from "./precision.ts";

const readings = {
  explore: [
    ["Max Power", "12 kW"],
    ["Max Speed", "62 km/h"],
    ["Max Price", "48 EUR"],
    ["Max Watts", "600 W"],
    ["Min Price", "12 USD"],
    ["Min Height", "48 px"],
    ["Grace Period", "15 min"],
    ["Bill Rate", "82 USD/h"],
    ["Page Size", "64 KiB"],
    ["Mark Price", "714 USD"],
    ["Max Age", "30 s"],
    ["Max Load", "130 kg"],
  ],
  confirm: [
    ["Max Height", "1440 px"],
    ["Max Weight", "85 kg"],
    ["Max Rate", "15 kHz"],
    ["Max Volume", "36 dB"],
    ["Min Power", "15 W"],
    ["Min Speed", "5 m/s"],
    ["Grace Time", "60 s"],
    ["Bill Amount", "64 EUR"],
    ["Page Width", "1280 px"],
    ["Peak Power", "612 W"],
    ["Max Time", "100 ms"],
    ["Max Length", "23 cm"],
  ],
} as const;

type Split = keyof typeof readings;

const clocks = {
  explore: ["19:23 ", "[08:14:52.504] ", "2026-03-14T20:01:47Z ", "12:04 INFO "],
  confirm: ["[09:15:03] ", "14:25:30,891 ", "[2025-11-07 04:32:19] ", "08:43:29 WARN "],
};

// The grammatical role changes even when the words and time are identical.
// Handles here are invented display names, including unlikely surnames.
const contrasts = (label: string, value: string, split: Split) => {
  const request = split === "explore" ? "Can you help me?" : "I need a copy.";
  const contact = split === "explore" ? "Lena Stone" : "Dalia Rose";
  const reply = split === "explore" ? "Agent: checking" : "Support: one moment";
  return [
    { body: value },
    { body: value + "\r\n" + reply },
    { body: value + '\nfull_name="' + contact + '"', contact },
    { body: request + "\r\n" + reply, person: true },
    { body: request, person: true },
    { body: value + '\nfull_name="' + label + '"', person: true, repeat: label },
    { body: value + '\ncompany="' + label + '"', repeat: label },
    {
      body: value + '\ncompany="' + label.toLowerCase() + ' Ltd"',
      repeat: label.toLowerCase() + " Ltd",
    },
  ];
};

const group = (split: Split, index: number, caps: boolean, format: number) => {
  const [name, value] = readings[split][index]!;
  const label = caps ? name.toUpperCase() : name;
  const prefix = clocks[split][format]!;
  const rows: PrecisionCase[] = [];
  for (const [i, entry] of contrasts(label, value, split).entries()) {
    const input = prefix + label + ": " + entry.body;
    const id = [split, index, Number(caps), format, i].join("/");
    const heading = { start: prefix.length, end: prefix.length + label.length };
    const gold = [];
    const controls = [];
    const type = entry.person || entry.contact ? "person" : "org";
    if (entry.person || entry.repeat) gold.push({ ...heading, type });
    else controls.push(heading);
    const second = entry.contact ?? entry.repeat;
    if (second) {
      const start = input.lastIndexOf(second);
      gold.push({ start, end: start + second.length, type });
    }
    rows.push({
      id,
      input,
      format: ["short", "fraction", "date", "level"][format]!,
      gold,
      controls,
    });
  }
  return rows;
};

export const readingCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const index of readings[split].keys())
    for (const caps of [false, true])
      for (const format of clocks[split].keys()) rows.push(...group(split, index, caps, format));
  return rows;
};
