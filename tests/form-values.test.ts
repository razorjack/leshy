import { it, expect } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

const config = resolveConfig();
const clean = async (text: string) => (await scrub(text, { config })).output;

it("maps form spaces to the same person as literal or percent-encoded spaces", async () => {
  for (const value of ["alice klein", "Søren Lund", "محمد عبد", "O'Neil Díaz", "楊 玉"]) {
    const plain = JSON.parse(await clean(JSON.stringify({ reviewer: value }))).reviewer;
    expect(plain).not.toBe(value);
    const form = new URLSearchParams({ reviewer: value, state: "ok" }).toString();
    for (const input of [form, form.replaceAll("+", "%20")]) {
      const output = await clean(input);
      expect(output).toMatch(/^reviewer=[^& ]+&state=ok$/);
      expect(new URLSearchParams(output).get("reviewer")).toBe(plain);
      const nested = JSON.parse(await clean(JSON.stringify({ body: input }))).body;
      expect(nested).toBe(output);
    }
  }
});

it("keeps literal pluses, ampersands and apostrophes inside the right parameter", async () => {
  for (const value of ["Kohl & Co. KG", "Jaya+Mira Ltd.", "L'Arc SARL"]) {
    const plain = JSON.parse(await clean(JSON.stringify({ company: value }))).company;
    for (const token of [
      encodeURIComponent(value),
      new URLSearchParams({ v: value }).toString().slice(2),
    ]) {
      const row = "ref=ok&company=" + token + "&state=sent";
      const output = JSON.parse(await clean(JSON.stringify({ body: row }))).body;
      expect(output).toMatch(/^ref=ok&company=[^& ]+&state=sent$/);
      expect(new URLSearchParams(output).get("company")).toEqual(plain);
    }
  }
});

it("leaves plus signs in unrelated fields and doesn't reinterpret mail aliases", async () => {
  expect(await clean("expr=A+B&kind=C++")).toBe("expr=A+B&kind=C++");
  const address = "pickup+alerts@demo.test";
  const plain = JSON.parse(await clean(JSON.stringify({ email: address }))).email;
  const query = await clean("email=" + encodeURIComponent(address) + "&topic=support");
  expect(new URLSearchParams(query).get("email")).toEqual(plain);
});

it("ends a form parameter before a closing quote, URL fragment or next field", async () => {
  const plain = JSON.parse(await clean('{"reviewer":"Ana Xu"}')).reviewer;
  for (const [prefix, suffix] of [
    ["body='mode=sync&", "'"],
    ["?", "#keep"],
    ["", "&state=sent"],
    ["", ""],
    ["trace: ", ";done"],
  ] as const) {
    const value = await clean(prefix + "reviewer=Ana+Xu" + suffix);
    expect(value).toBe(
      prefix + "reviewer=" + new URLSearchParams({ v: plain }).toString().slice(2) + suffix,
    );
  }
});
