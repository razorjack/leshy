import { last } from "./panel.ts";

const normalize = (text: string) => text.normalize("NFC").trim().toLowerCase();

export const readSlots = (templates: string[], output: string) => {
  const lines = output.split("\n");
  return templates.map((template, index) => {
    const line = lines[index];
    const [before, after] = template.split("@@");
    if (
      lines.length !== templates.length ||
      !line ||
      !line.startsWith(before!) ||
      !line.endsWith(after!)
    )
      return "";
    const value = normalize(line.slice(before!.length, line.length - after!.length));
    return value === "[person]" ? "" : value;
  });
};

export const equal = (first: string, second: string) => Boolean(first && first === second);
export const choose = (first: string, second: string, query: string) => {
  if (!first || !second || first === second || !query) return -1;
  if (query === first) return 0;
  if (query === second) return 1;
  return -1;
};

export const observe = (
  values: { anchor: string; actions: string[]; reply: string },
  short: boolean,
) => {
  const compare = short ? last : (v: string) => v;
  const [first, second, failed] = values.actions;
  const action = (reference: string) => choose(compare(first!), compare(second!), reference);
  return {
    link: equal(compare(values.anchor), failed!),
    within: action(failed!),
    across: action(values.reply),
    bridge: equal(failed!, values.reply),
  };
};
