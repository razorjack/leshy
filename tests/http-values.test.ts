import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();

const masked = async (input: string, ...guesses: string[]) => {
  const semantic = async (): Promise<Span[]> =>
    guesses.map((text) => {
      const start = input.indexOf(text);
      expect(start).toBeGreaterThanOrEqual(0);
      return {
        text,
        start,
        end: start + text.length,
        type: "person",
        detector: "person",
        score: 0.98,
        source: "semantic",
      };
    });
  const result = await scrub(input, { config, semantic });
  return result.replacements.map(({ sourceStart, sourceEnd }) =>
    input.slice(sourceStart, sourceEnd),
  );
};

it("keeps status, connection options and cookie flags without losing the cookie", async () => {
  const input = [
    "HTTP/1.1 502 Bad Gateway",
    "Connection: keep-alive",
    "Server: nginx/1.26.2",
    "X-Frame-Options: DENY",
    "Set-Cookie: session=twig0942; HttpOnly; Secure; SameSite=Lax",
    "",
    'username="copper83"',
  ].join("\r\n");
  expect(
    await masked(
      input,
      "Bad Gateway",
      "keep-alive",
      "nginx",
      "DENY",
      "HttpOnly",
      "Secure",
      "SameSite",
    ),
  ).toEqual(["twig0942", "copper83"]);
});

it.each([
  ["Server: internal.ops.test", "internal.ops.test"],
  ["Server: nginx/1.2.3.internal.example", "nginx/1.2.3.internal.example"],
  ["Server: Ivory Coastline GmbH", "Ivory Coastline GmbH"],
  ["X-Owner: Marta Stone", "Marta Stone"],
  ["X-Trace: username=hazel47", "hazel47"],
  ['X-Note: full_name="Chloé Roy"', "Chloé Roy"],
  ["X-Context: token=ash1245", "ash1245"],
])("detects data within %s without model evidence", async (header, value) => {
  const input =
    "🔌\nHTTP/2 200 OK\nContent-Type: application/json\n" + header + "\nConnection: close";
  expect(await masked(input)).toEqual([value]);
});

it("limits version syntax to a complete known product inside a response", async () => {
  for (const prefix of ["", "HTTP/1.1 200 OK\r\n\r\n", "HTTP/2 200 OK\nmessage\n"]) {
    expect(await masked(prefix + "Server: nginx/1.26.2")).toEqual(["nginx/1.26.2"]);
  }
  expect(await masked("HTTP/2 200 OK\nServer: Apache/2.4.61")).toEqual([]);
});

it("leaves custom status text and unrecognized header values available to the model", async () => {
  const input = "HTTP/1.1 400 Lena Frost\nX-Office: Elliot Fox\nServer: Robin Cross";
  expect(await masked(input, "Lena Frost", "Elliot Fox", "Robin Cross")).toEqual([
    "Lena Frost",
    "Elliot Fox",
    "Robin Cross",
  ]);
});
