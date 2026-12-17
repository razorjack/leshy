import { describe, expect, it } from "vite-plus/test";
import { detectStructural } from "../src/core/detect/structural.ts";
import { resolveConfig } from "../src/core/config.ts";
import { peselChecksum, isFakePesel } from "../src/core/packs/pl/pesel.ts";
import { isSteuerId, steuerId } from "../src/core/packs/de/steuerId.ts";
import { makeContext } from "../src/core/generate/context.ts";
import { scrub } from "../src/core/engine.ts";

const all = resolveConfig().detectors;

const types = (input: string, detectors = all): string[] =>
  [...new Set(detectStructural(input, detectors).map((span) => span.type))].sort();

describe("structural detectors", () => {
  it("leaves loopback addresses alone", async () => {
    const doc = "listening on ::1 and 127.0.0.1, peer 10.0.0.5";
    const scrubResult = await scrub(doc, { config: resolveConfig() });
    expect(scrubResult.output).toContain("::1 and 127.0.0.1");
    expect(scrubResult.output).not.toContain("10.0.0.5");
  });

  it("leaves the host of a URL with credentials readable", async () => {
    const scrubResult = await scrub("upstream=postgres://appuser:tr0ub4dor@db.internal:5432/app", {
      config: resolveConfig(),
    });
    expect(scrubResult.output).toMatch(
      /^upstream=postgres:\/\/[^\s@:]+:[^\s@:]+@db\.internal:5432\/app$/,
    );
    expect(scrubResult.output).not.toContain("tr0ub4dor");
    expect(scrubResult.output).not.toContain("appuser");
  });

  it("redacts a prefixed API key even under an id-like key", async () => {
    const scrubResult = await scrub("AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE", {
      config: resolveConfig(),
    });
    expect(scrubResult.output).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(scrubResult.output).toMatch(/^AWS_ACCESS_KEY_ID=AKIA[0-9A-Z]{16}$/);
  });

  it("spans the secret path of a Slack or Discord webhook, keeps the host", async () => {
    const doc =
      "notify https://hooks.slack.com/services/T0000000000/B0000000000/XXXXXXXXXXXXXXXXXXXXXXXX and https://discord.com/api/webhooks/123456789012345678/abcDEF-ghiJKL_mnoPQR123456789";
    const scrubResult = await scrub(doc, { config: resolveConfig() });
    expect(scrubResult.output).toMatch(
      /^notify https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]+ and https:\/\/discord\.com\/api\/webhooks\/[A-Za-z0-9/_-]+$/,
    );
    expect(scrubResult.output).not.toContain("B0000000000");
    expect(scrubResult.output).not.toContain("123456789012345678");
  });

  it("catches an AWS secret access key but not a 40-char hex digest", () => {
    expect(types("AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY")).toContain(
      "secret",
    );
    expect(types("commit 2fd4e1c67a2d28fced849ee1bb76e7391b93eb12")).not.toContain("secret");
  });

  it("fakes hostnames under host keys, keeps the port and localhost", async () => {
    const doc = "db_host=pg-1.prod.corp.internal:5432 redis_host=localhost:6379 host=10.0.0.5";
    const scrubResult = await scrub(doc, { config: resolveConfig() });
    expect(scrubResult.output).toMatch(
      /^db_host=[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+\.example:5432 redis_host=localhost:6379 host=10\.\d+\.\d+\.\d+$/,
    );
    // the fake hostname is in the reserved namespace, so a second pass keeps it
    const again = await scrub(scrubResult.output, { config: resolveConfig() });
    expect(again.output.split(" host=")[0]).toBe(scrubResult.output.split(" host=")[0]);
  });

  it("matches emails", () => {
    expect(types("contact: jan.kowalski+dev@sub.gmail.com")).toContain("email");
  });

  it("matches international and grouped phones, not timestamps", () => {
    expect(types("call +48 601 234 567")).toContain("phone");
    expect(types("call +14155552671")).toContain("phone");
    expect(types("at 2024-01-02 10:00:00 +0100")).not.toContain("phone");
    expect(types("user_id=98123")).not.toContain("phone");
  });

  it("matches IPv4 and IPv6", () => {
    expect(types("from 10.0.0.5")).toContain("ip");
    expect(types("from 2001:0db8:85a3::8a2e:0370:7334")).toContain("ip");
    expect(types("version 1.2.3.4.5")).not.toContain("ip");
  });

  it("matches MAC addresses", () => {
    expect(types("nic 00:1B:44:11:3A:B7 up")).toContain("mac");
  });

  it("validates credit cards with Luhn", () => {
    expect(types("pan 4111 1111 1111 1111")).toContain("credit-card");
    expect(types("pan 4111 1111 1111 1112")).not.toContain("credit-card");
  });

  it("validates IBAN mod-97", () => {
    expect(types("iban DE89370400440532013000")).toContain("iban");
    expect(types("iban DE89370400440532013001")).not.toContain("iban");
  });

  it("matches JWTs and known API key shapes", () => {
    expect(
      types(
        "auth eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9P",
      ),
    ).toContain("jwt");
    expect(types("key AKIAIOSFODNN7REALKEY")).toContain("api-key");
    expect(types("key ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8")).toContain("api-key");
  });

  it("validates SSN issuance rules", () => {
    expect(types("ssn 123-45-6789")).toContain("ssn");
    expect(types("ssn 000-45-6789")).not.toContain("ssn");
    expect(types("ssn 666-45-6789")).not.toContain("ssn");
  });

  it("validates PESEL checksum and encoded date", () => {
    expect(peselChecksum("44051401359")).toBe(true);
    expect(types("pesel 44051401359")).toContain("pesel");
    expect(types("pesel 44051401358")).not.toContain("pesel");
    expect(types("pesel 44131401350")).not.toContain("pesel");
  });

  it("keeps UUIDs off by default", () => {
    expect(types("id 123e4567-e89b-12d3-a456-426614174000")).not.toContain("uuid");
  });

  it("catches Polish street addresses without the model", () => {
    expect(types("mieszka przy ul. Piękna 12/4, 00-001 Warszawa")).toContain("address");
  });
});

describe("fake namespaces (idempotence)", () => {
  it("recognises Leshy-generated PESELs by their 2100s date band", () => {
    // month 45 = May 2144; checksum-valid by construction
    const digits = "44451401356";
    const weights = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
    const sum = weights.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
    const check = (10 - (sum % 10)) % 10;
    const fake = digits.slice(0, 10) + String(check);
    expect(isFakePesel(fake)).toBe(true);
    expect(isFakePesel("44051401359")).toBe(false);
  });
});

describe("de pack", () => {
  it("validates published Steuer-IDs and rejects near misses", () => {
    for (const id of ["86095742719", "47036892816", "65929970489", "25768131411"]) {
      expect(isSteuerId(id)).toBe(true);
      expect(types(`steuer_id ${id}`)).toContain("steuer-id");
    }
    expect(isSteuerId("86095742718")).toBe(false); // wrong check digit
    expect(isSteuerId("06095742719")).toBe(false); // never starts with 0
    expect(isSteuerId("12345678995")).toBe(true); // one digit twice
    expect(isSteuerId("13579246801")).toBe(false); // no digit repeats
  });

  it("generates a fake outside both the German and the Polish namespace", async () => {
    for (const src of ["86095742719", "47036892816", "25768131411"]) {
      const context = await makeContext({
        original: src,
        type: "steuer-id",
        salt: "leshy-v1",
      });
      const fake = steuerId.generate(context);
      expect(fake).toMatch(/^0\d{10}$/);
      expect(isSteuerId(fake)).toBe(false);
      expect(peselChecksum(fake) && Number(fake.slice(2, 4)) <= 12).toBe(false);
      expect(types(`steuer_id ${fake}`)).not.toContain("steuer-id");
    }
  });

  it("catches German street addresses without the model", () => {
    expect(types("wohnt Hauptstraße 12, 10115 Berlin")).toContain("address");
    expect(types("Lieferung an Musterweg 5a")).toContain("address");
    expect(types("Karl-Marx-Allee 90, 10243 Berlin")).toContain("address");
    expect(types("the herring 5 was fine")).not.toContain("address");
  });
});

describe("credential detectors", () => {
  const scrubbed = async (input: string): Promise<string> =>
    (await scrub(input, { config: resolveConfig() })).output;

  it("catches passwords under any of the usual key names", async () => {
    for (const key of ["password", "passwd", "pwd", "passphrase", "db_password", "userPassword"]) {
      const out = await scrubbed(`{"${key}":"hunter2"}`);
      expect(out, key).not.toContain("hunter2");
      expect(out.startsWith(`{"${key}":"`)).toBe(true);
    }
  });

  it("replaces the credential in an auth header, keeping name and scheme", async () => {
    const out = await scrubbed("Authorization: Bearer 9f8a7b6c5d4e3f2a");
    expect(out).not.toContain("9f8a7b6c5d4e3f2a");
    expect(out.startsWith("Authorization: Bearer ")).toBe(true);
    expect(await scrubbed('{"authorization":"Basic dXNlcjpwYXNz"}')).not.toContain("dXNlcjpwYXNz");
  });

  it("leaves prose that merely mentions a scheme alone", async () => {
    const prose = "Basic authentication is required for this endpoint";
    expect(await scrubbed(prose)).toBe(prose);
  });

  it("replaces cookie values but not cookie attributes", async () => {
    const out = await scrubbed("Set-Cookie: sessionid=3f8a9b2c1d; Path=/; HttpOnly; SameSite=Lax");
    expect(out).not.toContain("3f8a9b2c1d");
    expect(out).toContain("; Path=/; HttpOnly; SameSite=Lax");
  });

  it("replaces URL userinfo, with or without a username", async () => {
    expect(await scrubbed("redis://:mypass123@localhost:6379")).not.toContain("mypass123");
    const pg = await scrubbed("postgres://appuser:tr0ub4dor@localhost:5432/app");
    expect(pg).not.toContain("tr0ub4dor");
    expect(pg).not.toContain("appuser");
    expect(pg.endsWith("@localhost:5432/app")).toBe(true);
  });

  it("replaces a private key body line by line, keeping the PEM markers", async () => {
    const pem = [
      "-----BEGIN RSA PRIVATE KEY-----",
      "MIIEowIBAAKCAQEAx4fk2Lm9QpR3vN8sT1uV",
      "WxYz0123456789abcdefGHIJKLMNOPqrstu",
      "-----END RSA PRIVATE KEY-----",
    ].join("\n");
    const out = await scrubbed(pem);
    expect(out).not.toContain("MIIEowIBAAKCAQEAx4fk2Lm9QpR3vN8sT1uV");
    expect(out.split("\n")).toHaveLength(4);
    expect(out.startsWith("-----BEGIN RSA PRIVATE KEY-----")).toBe(true);
    expect(out.endsWith("-----END RSA PRIVATE KEY-----")).toBe(true);
  });

  it("scrubs a session id but still preserves a database id", async () => {
    const out = await scrubbed("session_id=aa11bb22 csrf=ZZ99 user_id=98123");
    expect(out).not.toContain("aa11bb22");
    expect(out).not.toContain("ZZ99");
    expect(out).toContain("user_id=98123");
  });

  it("keeps the source shape so length and charset bugs still reproduce", async () => {
    const out = await scrubbed('{"password":"Ab1-cd2"}');
    const fake = out.slice('{"password":"'.length, -2);
    expect(fake).toMatch(/^[A-Z][a-z]\d-[a-z]{2}\d$/);
    expect(fake).not.toBe("Ab1-cd2");
  });
});

describe("country packs", () => {
  it("are all loaded by default", () => {
    expect(resolveConfig().countries).toEqual([
      "de",
      "pl",
      "us",
      "gb",
      "fr",
      "es",
      "it",
      "nl",
      "se",
      "br",
      "ca",
      "in",
    ]);
  });

  it("give every switch in the settings its own label", () => {
    const labels = resolveConfig().detectors.map((detector) => detector.label);
    expect(labels.filter((label, index) => labels.indexOf(label) !== index)).toEqual([]);
  });

  it("take their detectors with them when deselected", () => {
    const us = resolveConfig({ countries: ["us"] }).detectors;
    expect(us.map((d) => d.id)).not.toContain("pesel");
    expect(types("pesel 44051401359", us)).not.toContain("pesel");
    expect(types("ssn 123-45-6789", us)).toContain("ssn");
  });

  it("take their fake-namespace preserve rules with them", () => {
    const preserveIds = (config: Parameters<typeof resolveConfig>[0]): string[] =>
      resolveConfig(config).preserve.map((rule) => rule.id);
    expect(preserveIds({})).toContain("fake-pesel");
    expect(preserveIds({ countries: ["us"] })).not.toContain("fake-pesel");
    expect(preserveIds({ countries: ["us"] })).toContain("fake-ssn");
    expect(preserveIds({ countries: [] })).toContain("fake-email");
  });

  it("leave the country-neutral detectors alone", () => {
    const none = resolveConfig({ countries: [] }).detectors;
    expect(types("contact: jan@corp.com", none)).toContain("email");
    expect(types("from 10.0.0.5", none)).toContain("ip");
  });
});
