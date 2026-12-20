/// <reference types="node" />
import { styles } from "../../src/core/detect/terminal.ts";
import { digest } from "../climb/score.ts";
import { desktopCases } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

const parent = readDesktopPass(process.argv[2]!);
const control = readDesktopPass(process.argv[3]!);
if (
  control.suite !== "styled-" + parent.suite ||
  !(
    (parent.model === "gliner" && control.model === "gliner-control") ||
    (parent.model === "nym" && control.model === "nym")
  )
)
  throw Error("Expected paired original and style control");
const rows = desktopCases(parent.suite);
if (desktopReport(rows, parent, parent).delta.validPairs !== rows.length)
  throw Error("Invalid original controls");
const subset = desktopCases(control.suite);
const records = parent.records.filter((_, i) => styles(rows[i]!.input));
if (
  desktopReport(subset, control, control).delta.validPairs !== records.length ||
  digest(records) !== digest(control.records)
)
  throw Error("Control differs from original");
console.log(control.model, control.suite, records.length, control.outputs);
