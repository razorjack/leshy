import { expect, it } from "vite-plus/test";
import { bareLines } from "../scripts/studies/bare-lines.ts";

it("keeps status and metadata outside bare values, including numeric first tokens", () => {
  const seen = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    const rows = bareLines(split);
    expect(rows).toHaveLength(2536);
    for (const { id, input, gold, controls } of rows) {
      if (seen.has(input)) throw Error(id);
      seen.add(input);
      const mark = gold[0]!;
      const text = input.slice(mark.start, mark.end);
      if (!text || text.includes("#") || text.includes("=")) throw Error(id);
      if (controls[0]!.end !== mark.start || controls[1]!.start !== mark.end) throw Error(id);
      if (id.endsWith("/next") && !input.slice(mark.end).startsWith(" trace_id=")) throw Error(id);
      if (id.endsWith("/suffix") && text.includes(" ")) throw Error(id);
    }
  }
});
