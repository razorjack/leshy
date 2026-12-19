import { sortMerged, type Range } from "./ranges.ts";

// Only the literal part of a diagnostic is predictable. Branch names,
// filenames and quoted property names may themselves identify a person.
const literals = [
  /^On branch (?=\S)|^Switched to (?:a new )?branch (?=['"])/gm,
  /^Your branch is (?:up to date with|ahead of|behind) (?=['"])/gm,
  /^Changes (?:not staged for commit|to be committed):$/gm,
  /^(?:nothing to commit, working tree clean|No commits yet)$/gm,
  /^no changes added to commit (?=\(use "git )/gm,
  /^TypeError: Cannot (?:read|set) properties of (?:undefined|null)(?: \((?:reading|setting) (?=['"])|$)/gm,
  /^TypeError: Cannot convert (?:undefined or null to object|a Symbol value to (?:a string|a number))$/gm,
  /^TypeError: Converting circular structure to JSON$/gm,
  /^RangeError: (?:Maximum call stack size exceeded$|Invalid (?:array length$|code point (?=-?\d)))/gm,
  /^(?:Type|Range)Error \[ERR_[A-Z_]+\]: The (?:value of|first argument must be of type) /gm,
];

export const diagnosticText = (input: string): Range[] => {
  const ranges: Range[] = [];
  if (!input.includes("branch") && !input.includes("commit") && !input.includes("Error"))
    return ranges;
  for (const pattern of literals) {
    for (const match of input.matchAll(pattern)) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  return sortMerged(ranges);
};
