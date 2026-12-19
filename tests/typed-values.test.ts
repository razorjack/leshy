import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const masked = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map(({ sourceStart, sourceEnd }) =>
    input.slice(sourceStart, sourceEnd),
  );
};

it("keeps typed fields intact while redacting the actual value on either side", async () => {
  for (const declaration of [
    "interface Metadata { readonly username?: string; }",
    "type Person = { username: string | null, active: boolean }",
    "TS2345: Argument of type '{ username: string; }' failed",
    "type Owner { username: String! id: ID! }",
    "struct Data { pub username: Option<String> }",
    "class Actor(BaseModel):\r\n    username: Optional[str] = None",
    "@dataclass\nclass Member:\n    username: str",
    "function submit(username: string, phone: number) {}",
  ]) {
    const input = "username: forest27\n" + declaration + '\n{"username":"steel41"}';
    expect(await masked(input), declaration).toEqual(["forest27", "steel41"]);
  }
});

it("attributes literals to the declared key, including after a multibyte prefix", async () => {
  for (const [input, value] of [
    ['🔧 const username: string = "cupcake27";', "cupcake27"],
    ["let mut token: &str = 'spice364';", "spice364"],
    ['val city: String? = "Monterrey"', "Monterrey"],
    ['class Party(BaseModel):\n    full_name: str = "Elva Roy"', "Elva Roy"],
    ['function call(user: string = "stella22", retries: number = 3) {}', "stella22"],
    ["input Filter { phone: Int = 5483817 }", "5483817"],
    ['const password: string = "string";', "string"],
    ["user%3A%20string%20%3D%20%22robin45%22", "robin45"],
  ] as const) {
    expect(await masked(input), input).toEqual([value]);
  }
});

it("does not suppress ordinary data or a value containing an entire declaration", async () => {
  for (const [input, value] of [
    ["username: String", "String"],
    ['{"password":"Optional[str]"}', "Optional[str]"],
    ['password="interface A { username: string; }"', "interface A { username: string; }"],
    ["type Profile { username: Stringer }", "Stringer"],
    ["type Profile { username: forest21 }", "forest21"],
    ['type Profile { username: "string" }', "string"],
  ] as const) {
    expect(await masked(input), input).toEqual([value]);
  }
});
