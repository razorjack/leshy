import type { KeyValue } from "../keyContext.ts";
import type { Range } from "../ranges.ts";

/**
 * Values whose field is named somewhere else in the record: a column header, a
 * sibling `name`, an enclosing tag. Scanners append to one shared result.
 */
export interface Records {
  fields: KeyValue[];
  /** Headers and statement text the model must not read as names. */
  syntax: Range[];
  /** Printed delimiters and labels that may still supply evidence for repeats. */
  printedSyntax: Range[];
  /** A matching cell may still supply a name elsewhere through repeats. */
  captions: Range[];
  /** Field names that sit in value position, as in `{"name":"phone"}`. */
  labels: Range[];
  /** Positions where the key scanner would read syntax as an unquoted value. */
  syntaxStarts: Set<number>;
}

/** True when an enabled detector claims the name as a field. */
export type IsField = (name: string) => boolean;

export interface Cell {
  value: string;
  start: number;
}
