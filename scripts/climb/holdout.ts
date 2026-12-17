import { generate, phrases, type Templates } from "./data.ts";

const holdout: Templates = (locale, i) => ({
  markdown: "| " + phrases[locale][2] + " | {name} | {org} |\n| --- | --- | --- |",
  audit: "BEGIN change #" + i + "\n- contact: null\n+ contact: {name} <{email}>\nEND",
  xml: '<change by="{name}"><office>{org}</office><ship>{address}</ship></change>',
  transcript:
    "[14:" + String(i % 60).padStart(2, "0") + "] {name}: " + phrases[locale][2] + " {name}",
  database: "INSERT INTO queue VALUES (" + i + ", '{org}', '{name}', '{address}');",
  clean: "PATCH /v2/queue/" + i + ' HTTP/1.1\nContent-Type: application/json\n\n{"name":null}',
  trace: "Test Suite " + i + " | Account Recovery | Timeout Error | SKIPPED",
});

export const finalCases = (seed: number) => generate(holdout, seed, "final");
