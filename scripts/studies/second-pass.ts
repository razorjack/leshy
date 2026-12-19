import { development } from "../race/corpus.ts";
import { canonicalCases } from "./canonical.ts";
import { contextProbes } from "./contexts.ts";
import { precisionCases } from "./precision.ts";
import { statusCases } from "./statuses.ts";
import { transferCases } from "./transfer.ts";
import type { ControlledCase } from "./coverage-delta.ts";

export const nfcRows = (): ControlledCase[] =>
  [
    ...development().filter((row) => row.format !== "regression"),
    ...contextProbes(),
    ...transferCases(),
    ...statusCases("explore"),
    ...precisionCases("explore"),
    ...canonicalCases("explore"),
  ].filter((row) => row.input !== row.input.normalize("NFC"));

export type Intervention = "nfc" | "initials";
export const secondPassRows = (intervention: Intervention) =>
  intervention === "nfc" ? nfcRows() : transferCases();

// Transform the whole model input, including field names and technical
// text. Skip expanding uppercase mappings so source offsets stay valid.
export const secondInput = (input: string, intervention: Intervention) => {
  if (intervention === "nfc") return input.normalize("NFC");
  return input.replace(/(?<![\p{L}\p{M}\p{N}_])\p{Ll}/gu, (letter) => {
    const upper = letter.toUpperCase();
    return upper.length === letter.length ? upper : letter;
  });
};
