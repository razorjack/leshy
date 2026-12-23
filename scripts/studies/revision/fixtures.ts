/// <reference types="node" />
import assert from "node:assert/strict";
import { open, render, readPanel, type Incident, type Row } from "../../edition2/panel/input.ts";
import { unstyled } from "../../../src/core/detect/terminal.ts";

const names = [
  "Iris Ternvale",
  "Marek Zimnicki",
  "Zofia Bursztyn",
  "Callum Reedwell",
  "Anita Wrzośnik",
  "Elliot Rainford",
  "Hanna Księżyc",
  "Matilda Valehurst",
  "Bartosz Smolny",
  "Ansel Riverly",
  "Nadia Ławnicka",
  "Nora Bellmere",
];
const layouts = [
  ["event=Purge.Index", "owner=", "zdarzenie=Purge.Index", "właściciel="],
  ["job:Refresh List", "operator:", "zadanie:Refresh List", "operator:"],
  ["route=/catalog/reload", "contact=", "trasa=/catalog/reload", "kontakt="],
  ["button:Export CSV", "clicked by:", "przycisk:Export CSV", "kliknięty przez:"],
  ["task=Sync Orders", "requested by=", "zadanie=Sync Orders", "zlecenie od="],
  ["status:Pending Upload", "assignee:", "stan:Pending Upload", "przypisano:"],
  ["service=Account Queue", "on call=", "usługa=Account Queue", "dyżur="],
  ["action:close.dialog", "reported by:", "akcja:close.dialog", "zgłasza:"],
] as const;
const fresh = () => {
  const cases: Incident[] = [];
  for (const [layout, fields] of layouts.entries())
    for (const [n, name] of names.entries())
      for (const locale of ["en", "pl"])
        for (const separator of ["=", ":"])
          for (const first of ["tech", "person"]) {
            const offset = locale === "en" ? 0 : 2;
            const [key, value] = fields[offset]!.split(/[=:]/u);
            const tech = key + separator + "{{tech:t1|" + value + "}}";
            const who = fields[offset + 1]!.slice(0, -1) + separator + "{{person:p1|" + name + "}}";
            const id = ["new", layout, n, locale, separator === "=" ? "eq" : "colon", first].join(
              "-",
            );
            cases.push({
              id,
              locale,
              family: layout,
              positive: (first === "tech" ? [tech, who] : [who, tech]).join("\n"),
              clean: "",
              note: "",
            });
          }
  return cases;
};
const substitutions = () => {
  const examples = [
    ["a11", "Łucja Wrzosiecka", "Marta Brzezinska", "arkusza:", "arkusza,"],
    ["b20", "Róża Płomnicka", "Lena Jabłonska", "dyżur?", "dyżur!"],
    ["c16", "Rumiankowe Żagle SA", "Kasztanowe Drogi SA", "kolumnę:", "kolumnę,"],
    ["b10", "Alva Dornklee", "Mira Westfeld", "0.", "0!"],
    ["b21", "Una Lakewell", "Eva Sandmere", "by=", "by:"],
    ["a31", "Rdestal Serwis", "Wikliny Serwis", ". API", "! API"],
    ["a01", "Nola Wexgrove", "Evan Moonvale", "commits?", "commits!"],
    ["b25", "Kit Reedwater", "Leo Brookhill", ". Tenant", "! Tenant"],
  ] as const;
  const panel = readPanel().incidents;
  return examples.flatMap(([id, name, other, punctuation, change]) => {
    const row = render(panel.find((item) => item.id === id)!, "positive", "target");
    const swap = (input: string, a: string, b: string) => {
      assert.equal(a.length, b.length);
      assert.equal(input.split(a).length, 2);
      return input.replace(a, b);
    };
    const renamed = swap(row.input, name, other);
    return [renamed, swap(row.input, punctuation, change), swap(renamed, punctuation, change)].map(
      (input, i) => ({
        id: id + "-" + ["name", "punctuation", "both"][i],
        row: { ...row, input },
      }),
    );
  });
};
export const scenarios = (suite: string) => {
  if (suite === "substitutions") return substitutions();
  assert(["old", "new"].includes(suite));
  const incidents = suite === "old" ? readPanel().incidents : fresh();
  return incidents.map((incident) => ({
    id: incident.id,
    row: render(incident, "positive", "target"),
  }));
};
export const settings = (row: Row) => {
  const sites = row.marks.filter((m) => m.role === "tech");
  const order = (technical: number, sensitive: boolean) => {
    let input = row.input;
    for (const mark of row.marks) {
      const change =
        mark.role === "tech" ? technical === -1 || sites.indexOf(mark) === technical : sensitive;
      if (!change) continue;
      assert.equal(input.slice(mark.start - open.length, mark.start), open);
      input = input.slice(0, mark.start - open.length) + "\x1b[35;1m" + input.slice(mark.start);
    }
    assert.equal(input.length, row.input.length);
    assert.equal(unstyled(input), unstyled(row.input));
    return input;
  };
  const singles = sites.length > 1 ? sites.map((_, i) => [order(i, false), order(i, true)]) : [];
  return { cells: [row.input, order(-1, false), order(-2, true), order(-1, true)], singles };
};
