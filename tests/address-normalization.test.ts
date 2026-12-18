import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
for (const address of [
  "ogród Dębowy 7c 33-170 Tarnów",
  "ul. Gęsta 42, 97-230 Brzeźno",
  "Piękna 38 54-271 Dębica",
  "Mühlenstraße 52, 50667 Köln",
  "Am Bärenplatz 5, 80000 München",
  "74 José Street, San José, CA 95113",
  "221 Peña Road",
]) {
  it("covers both Unicode forms of " + address + " at the original offsets", async () => {
    const first = address.normalize("NFC");
    const second = address.normalize("NFD");
    const input = '📦 "' + first + '"\r\n| "' + second + '" | ok';
    const result = await scrub(input, { config });
    expect(result.replacements.map((x) => input.slice(x.sourceStart, x.sourceEnd))).toEqual([
      first,
      second,
    ]);
    const fake = result.replacements[0]!.fake;
    expect(result.output).toBe('📦 "' + fake + '"\r\n| "' + fake + '" | ok');
  });
}
