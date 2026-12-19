import { it, expect } from "vite-plus/test";
import { accentCases } from "../scripts/studies/accents.ts";

it("keeps accent forms canonically equivalent and labels offsets in each actual input", () => {
  const seen = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    const rows = accentCases(split);
    expect(rows).toHaveLength(4608);
    for (const [index, row] of rows.entries()) {
      const { id, input, gold, controls } = row;
      if (seen.has(input)) throw Error("Duplicate " + id);
      seen.add(input);
      const role = id.split("/").at(-1);
      if (id.includes("/NFD/")) {
        const other = rows[index - 4]!;
        if (
          other.id !== id.replace("/NFD/", "/NFC/") ||
          other.input.normalize("NFC") !== input.normalize("NFC")
        )
          throw Error(id);
      }
      if (role === "status") {
        if (gold.length || controls.length) throw Error(id);
        continue;
      }
      const words = gold.map((mark) => input.slice(mark.start, mark.end));
      if (role === "action") {
        const action = controls[0]!;
        if (
          words[0]!.includes(" ") ||
          action.start !== gold[0]!.end + 1 ||
          !/^\p{L}[\p{M}\p{L} ]+$/u.test(input.slice(action.start, action.end))
        )
          throw Error(id);
      } else if (!words[0]?.includes(" ") || controls.length) throw Error(id);
      if (role === "repeat") {
        // Uppercasing Weiß expands ß to SS and cannot be reversed by lowercasing.
        const name = words[1]!.normalize("NFC");
        const variants = [name, name.toLowerCase(), name.toUpperCase()];
        const style = Number(id.split("/")[3]);
        if (variants[style] !== words[0]!.normalize("NFC")) throw Error(id);
      }
    }
  }
});
