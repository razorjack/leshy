import { describe, expect, it } from "vite-plus/test";
import { detect, scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";
import { scanKeyValues } from "../src/core/detect/keyContext.ts";
import type { Span } from "../src/core/types.ts";
import { samples } from "./fixtures/samples.ts";

const config = resolveConfig();

const covered = (spans: Span[], input: string, text: string): boolean => {
  const start = input.indexOf(text);
  const end = start + text.length;
  const marks = Array.from({ length: text.length }, () => false);
  for (const span of spans) {
    for (let i = Math.max(span.start, start); i < Math.min(span.end, end); i++) {
      marks[i - start] = true;
    }
  }
  return start >= 0 && marks.every(Boolean);
};

const touched = (spans: Span[], input: string, text: string): boolean => {
  const start = input.indexOf(text);
  const end = start + text.length;
  return spans.some((span) => span.start < end && span.end > start);
};

describe("detection without the model (structural + key-context)", () => {
  for (const sample of samples) {
    it(`handles ${sample.name}`, async () => {
      const spans = await detect(sample.input, { config });
      for (const expectation of sample.gold) {
        if (expectation.expect === "catch") {
          expect(
            covered(spans, sample.input, expectation.text),
            `should catch ${expectation.text}`,
          ).toBe(true);
        } else {
          expect(
            touched(spans, sample.input, expectation.text),
            `should preserve ${expectation.text}`,
          ).toBe(false);
        }
      }
    });
  }
});

describe("same-type overlap", () => {
  it("keeps a validated extent instead of the union", async () => {
    const input = '{"pesel":"44051401359 (old)"}';
    const spans = await detect(input, { config });
    expect(spans.map((span) => span.text)).toEqual(["44051401359"]);
  });

  it("unions an unvalidated structural hit with its key-context span", async () => {
    const input = '{"email":"foo@bar.com/extra"}';
    const spans = await detect(input, { config });
    expect(spans.map((span) => span.text)).toEqual(["foo@bar.com/extra"]);
  });
});

describe("key routing", () => {
  // Declaration order in detectors/index.ts is the routing rule for keys that
  // several patterns match; this table is what that order is meant to produce.
  const routes: Array<[key: string, detector: string]> = [
    ["email", "email"],
    ["user_email", "email"],
    ["email_address", "email"],
    ["ip_address", "ipv4"],
    ["mac_address", "mac"],
    ["shipping_address", "address"],
    ["address_line1", "street"],
    ["city", "city"],
    ["zip", "postcode"],
    ["full_name", "person"],
    ["username", "username"],
    ["login", "username"],
    ["company", "org"],
    ["phone", "phone"],
    ["card_number", "credit-card"],
    ["iban", "iban"],
    ["api_key", "api-key"],
    ["x-api-key", "api-key"],
    ["client_secret", "token"],
    ["access_token", "token"],
    ["csrf_token", "session-id"],
    ["session_id", "session-id"],
    ["password", "password"],
    ["pesel", "pesel"],
    ["ssn", "ssn"],
    ["host", "hostname"],
    ["db_host", "hostname"],
    ["dob", "birth-date"],
    ["birth_date", "birth-date"],
    ["lat", "coordinates"],
    ["longitude", "coordinates"],
    ["cvv", "card-code"],
    ["exp_date", "card-expiry"],
  ];
  for (const [key, detector] of routes) {
    it(`routes ${key} to ${detector}`, async () => {
      const spans = await detect(`${key}=zqvx7`, { config });
      expect(spans.map((span) => span.detector)).toEqual([detector]);
    });
  }

  it("catches an X-Api-Key header and its logfmt form", async () => {
    const input = "X-Api-Key: 9f8a7b6c5d4e3f2a1b0c\nx-api-key=abcdef0123456789";
    const spans = await detect(input, { config });
    expect(spans.map((span) => span.text)).toEqual(["9f8a7b6c5d4e3f2a1b0c", "abcdef0123456789"]);
  });

  it("routes email_address to the email detector, not to address", async () => {
    const input = '{"email_address":"jan at gmail dot com"}';
    const spans = await detect(input, { config });
    expect(spans.map((span) => span.detector)).toEqual(["email"]);
  });
});

describe("key-value scanning", () => {
  it("yields one pair per query parameter, the first included", () => {
    const keyValues = scanKeyValues("GET https://x.io/u?token=abc123def456&api_key=zzz9 ok");
    expect(keyValues.map((keyValue) => `${keyValue.key}=${keyValue.value}`)).toEqual([
      "https=//x.io/u",
      "token=abc123def456",
      "api_key=zzz9",
    ]);
  });
});

describe("resolve stage", () => {
  const semanticSpan = (input: string, text: string, type: string, score = 0.9): Span => {
    const start = input.indexOf(text);
    return {
      start,
      end: start + text.length,
      text,
      type,
      detector: type,
      source: "semantic",
      score,
    };
  };

  it("redacts a checksummed PESEL even under an id-like key (recall first)", async () => {
    const input = '{"id":"44051401359"}';
    const spans = await detect(input, { config });
    expect(covered(spans, input, "44051401359")).toBe(true);
  });

  it("keeps a grouped id under a preserve key (phone's validator is heuristic)", async () => {
    for (const input of ['{"trace_id":"1234 5678 9012"}', '{"order_id":"123 456 7890"}']) {
      expect((await scrub(input, { config })).output).toBe(input);
    }
    // a decisive validator still outranks the preserve rule
    expect((await scrub('{"id":"44051401359"}', { config })).output).not.toContain("44051401359");
  });

  it("suppresses semantic hits on ids under preserve keys", async () => {
    const input = 'user_id=98123 msg="ok"';
    const semantic = (text: string) => Promise.resolve([semanticSpan(text, "98123", "person")]);
    const spans = await detect(input, { config, semantic });
    expect(touched(spans, input, "98123")).toBe(false);
  });

  it("drops uncorroborated semantic hits of machine-checkable types", async () => {
    const input = "level=info marker=xyzzy";
    const semantic = (text: string) => Promise.resolve([semanticSpan(text, "xyzzy", "email")]);
    const spans = await detect(input, { config, semantic });
    expect(touched(spans, input, "xyzzy")).toBe(false);
  });

  it("merges adjacent semantic address fragments across short glue", async () => {
    const input = "moved to ul. Marszałkowska 1, 00-624 Warszawa yesterday";
    const semantic = (text: string) =>
      Promise.resolve([
        semanticSpan(text, "ul. Marszałkowska", "address"),
        semanticSpan(text, "00-624", "address"),
        semanticSpan(text, "Warszawa", "address"),
      ]);
    const spans = await detect(input, { config, semantic });
    expect(covered(spans, input, "ul. Marszałkowska 1, 00-624 Warszawa")).toBe(true);
  });

  it("never lets a shorter winner shrink coverage (losers are trimmed)", async () => {
    const input = "contact Jan Kowalski jr";
    const semantic = (text: string) =>
      Promise.resolve([
        semanticSpan(text, "Jan", "person", 0.95),
        semanticSpan(text, "Jan Kowalski jr", "person", 0.9),
      ]);
    const spans = await detect(input, { config, semantic });
    expect(covered(spans, input, "Jan Kowalski jr")).toBe(true);
  });

  it("preserves values from Leshy fake namespaces (idempotence)", async () => {
    const input =
      '{"email":"mossy.stone@fern.example","ip":"203.0.113.7","ssn":"912-00-3456","backup":"198.51.100.20"}';
    const spans = await detect(input, { config });
    expect(spans).toHaveLength(0);
  });

  it("merges a same-type span pair into one replacement, not two", async () => {
    // structural email (tier 300) sits inside the key-context span for the
    // whole value (tier 200); trimming alone would fake the remainder too
    const input = '{"email":"foo@bar.com/extra"}';
    const spans = await detect(input, { config });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe("foo@bar.com/extra");
    const { replacements } = await scrub(input, { config });
    expect(replacements).toHaveLength(1);
  });

  it("stays fast on a large span set (was quadratic: 30 s for 460 KB)", async () => {
    const line = '{"id":42,"email":"jan@corp.com","ip":"10.0.0.5"}';
    const input = Array.from({ length: 4000 }, () => line).join("\n");
    const spans = await detect(input, { config });
    expect(spans).toHaveLength(8000); // email + ip per line, ids preserved
    for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
  });

  it("stays linear on one long token (was 10 minutes for a 600 KB blob)", async () => {
    for (const blob of [
      "QUJD".repeat(100_000),
      "a-".repeat(100_000),
      "Ab-".repeat(60_000),
      "Key (".repeat(40_000),
    ]) {
      const startedAt = performance.now();
      await detect(`body=${blob}`, { config });
      expect(performance.now() - startedAt).toBeLessThan(3000);
    }
  });

  it("keeps timestamps out of results even when tagged by the model", async () => {
    const input = "seen 2024-01-02T10:00:00Z at gate";
    const semantic = (text: string) =>
      Promise.resolve([semanticSpan(text, "2024-01-02T10:00:00Z", "address")]);
    const spans = await detect(input, { config, semantic });
    expect(touched(spans, input, "2024-01-02T10:00:00Z")).toBe(false);
  });
});

describe("key-value scanner", () => {
  it("ends an unquoted value at a query-string or cookie separator", () => {
    const keyValues = scanKeyValues("GET /users?email=jan@corp.com&token=abc HTTP/1.1");
    expect(keyValues.map((keyValue) => [keyValue.key, keyValue.value])).toEqual([
      ["email", "jan@corp.com"],
      ["token", "abc"],
    ]);
    const cookie = scanKeyValues("Cookie: session=abc123; user_email=jan@corp.com");
    expect(cookie.map((keyValue) => keyValue.value)).toContain("jan@corp.com");
    expect(cookie.every((keyValue) => !keyValue.value.includes(";"))).toBe(true);
  });

  it("keeps the surrounding structure intact when scrubbing a query string", async () => {
    const input = "GET /users?email=jan@corp.com&token=abc HTTP/1.1";
    const { output } = await scrub(input, { config });
    expect(output).toContain("&token=");
    expect(output).not.toContain("jan@corp.com");
    expect(output.startsWith("GET /users?email=")).toBe(true);
    expect(output.endsWith(" HTTP/1.1")).toBe(true);
  });
});

describe("repeated values", () => {
  const replacedTexts = async (input: string, keep: string[] = []): Promise<string[]> => {
    const { replacements } = await scrub(input, { config: { ...config, keep } });
    return replacements.map((replacement) =>
      input.slice(replacement.sourceStart, replacement.sourceEnd),
    );
  };

  it("replaces a name repeated in free text with the same fake", async () => {
    const input = '{"name":"Maya Bennett","note":"Maya Bennett: call back, Maya Bennett!"}';
    const { output, replacements } = await scrub(input, { config });
    expect(output).not.toContain("Maya Bennett");
    expect(replacements).toHaveLength(3);
    expect(new Set(replacements.map((replacement) => replacement.fake)).size).toBe(1);
  });

  it("follows a repeat only as a whole, case-sensitive word", async () => {
    const input =
      '{"city":"Portland","note":"Portlandia portland_id Portland_x portland Portland."}';
    expect(await replacedTexts(input)).toEqual(["Portland", "Portland"]);
    const { output } = await scrub(input, { config });
    expect(output).toContain("Portlandia portland_id Portland_x portland ");
  });

  it("replaces a repeat in key position too", async () => {
    const input = '{"city":"Portland","visits":{"Portland":3}}';
    expect(await replacedTexts(input)).toEqual(["Portland", "Portland"]);
  });

  it("does not follow postcodes or values shorter than three characters", async () => {
    expect(await replacedTexts('{"zip":"97205","note":"ticket 97205"}')).toEqual(["97205"]);
    expect(await replacedTexts('{"name":"Al","note":"Al called"}')).toEqual(["Al"]);
  });

  it("keeps a repeat under a preserve key", async () => {
    const input = '{"username":"maya_b","user_id":"maya_b"}';
    const { output } = await scrub(input, { config });
    expect(output).toContain('"user_id":"maya_b"');
  });

  it("does not rewrite part of a fake-namespace value", async () => {
    const input = '{"username":"pepper","email":"pat@pepper.example"}';
    const { output } = await scrub(input, { config });
    expect(output).toContain('"email":"pat@pepper.example"');
  });

  it("spares every occurrence of a kept value", async () => {
    const input = '{"name":"Maya Bennett","last_name":"Bennett","note":"Maya Bennett called"}';
    const { output } = await scrub(input, { config: { ...config, keep: ["Maya Bennett"] } });
    expect(output).toContain('"name":"Maya Bennett"');
    expect(output).toContain('"note":"Maya Bennett called"');
    expect(output).not.toContain('"last_name":"Bennett"');
  });

  it("stays fast when a name repeats on every line of a large paste", async () => {
    const line = '{"id":42,"name":"Maya Bennett","msg":"Maya Bennett signed in"}';
    const input = Array.from({ length: 4000 }, () => line).join("\n");
    const startedAt = performance.now();
    const { output } = await scrub(input, { config });
    expect(output).not.toContain("Maya Bennett");
    expect(performance.now() - startedAt).toBeLessThan(5000);
  });
});

describe("speaker names", () => {
  const marked = async (input: string, text: string, score: number) => {
    const start = input.indexOf(text);
    const span: Span = {
      text,
      start,
      end: start + text.length,
      type: "person",
      detector: "person",
      source: "semantic",
      score,
    };
    return detect(input, { config, semantic: () => Promise.resolve([span]) });
  };

  it("accepts confident speakers in prose and weaker ones after a clock", async () => {
    expect(await marked('{"note":"Łukasz Król: hej"}', "Łukasz Król", 0.85)).toHaveLength(1);
    expect(await marked("[9:32] Anne O'Neil: hi", "Anne O'Neil", 0.6)).toHaveLength(1);
  });

  it("still filters labels and keys", async () => {
    expect(await marked("Bad Request: retry", "Bad Request", 0.7)).toEqual([]);
    expect(await marked("Status: open", "Status", 0.99)).toEqual([]);
    for (const suffix of ['": 42', " => 42", " = 42"]) {
      expect(await marked("Job Queue" + suffix, "Job Queue", 0.99)).toEqual([]);
    }
  });
});

describe("normalized name repeats", () => {
  it("matches case, spacing and NFC variants with original boundaries and linked fakes", async () => {
    const name = "Łukasz Król";
    const variant = "ŁUKASZ\t  KRÓL";
    const input = 'name="' + name + '" note="😀 ' + variant + ': hi"';
    const { output, replacements } = await scrub(input, { config });
    expect(replacements).toHaveLength(2);
    expect(replacements[1]!.fake.toLowerCase()).toBe(replacements[0]!.fake.toLowerCase());
    expect(output).toContain("😀 " + replacements[1]!.fake + ": hi");
  });

  it("does not cross lines, punctuation, word boundaries or preserved ranges", async () => {
    const input =
      'name="Will May" note="will\nmay WILL, MAY _WILL MAY will may_id" user_id="WILL MAY"';
    expect((await detect(input, { config })).map((span) => span.text)).toEqual([
      "Will May",
      "WILL MAY",
    ]);
    expect(await detect('name="May" note="may"', { config })).toHaveLength(1);
    expect(
      await detect('name="Will May" note="will may"', {
        config: { ...config, keep: ["will may"] },
      }),
    ).toHaveLength(1);
  });
});

describe("values repeated in another spelling", () => {
  const repeats = async (input: string): Promise<string[]> =>
    (await detect(input, { config })).slice(1).map((span) => span.text);

  it("follows a name into file names, logins, case endings and single words", async () => {
    const note = "note=";
    expect(await repeats(`name="Anna Wrzos" ${note}CV_Anna_Wrzos.pdf`)).toEqual(["Anna", "Wrzos"]);
    expect(await repeats(`name="Anna Wrzos" ${note}wrzos-anna`)).toEqual(["wrzos", "anna"]);
    expect(await repeats(`name="Anna Wrzos" ${note}/AnnaWrzos/`)).toEqual(["Anna", "Wrzos"]);
    expect(await repeats(`name="Anna Wrzos" ${note}/annawrzos/`)).toEqual(["anna", "wrzos"]);
    expect(await repeats(`name="Anna Wrzos"\nsession opened for awrzos`)).toEqual(["awrzos"]);
    expect(await repeats(`name="Piotr Wrzesny"\ndla Piotra Wrzesnego`)).toEqual([
      "Piotra",
      "Wrzesnego",
    ]);
    expect(await repeats(`name="Anna Wrzos"\nAnna says hi, Ms. Wrzos`)).toEqual(["Anna", "Wrzos"]);
  });

  it("gives every word of a name the matching word of one fake", async () => {
    const { output } = await scrub('name="Anna Wrzos"\nwrzos_anna.pdf, dear Anna', { config });
    const [first, last] = output.match(/name="(\S+) (.+)"/)!.slice(1);
    expect(output.split("\n")[1]).toBe(
      `${last!.toLowerCase()}_${first!.toLowerCase()}.pdf, dear ${first}`,
    );
  });

  it("leaves everyday words and code identifiers alone", async () => {
    expect(await repeats('name="Will May"\nit will, and may, Will.new')).toEqual([]);
    expect(await repeats('name="Iris Wrzos"\nIris::Parser.new iris_count=3 Iris(2)')).toEqual([]);
  });

  it("follows logins, companies and phones across separators", async () => {
    expect(await repeats('username="xx_wolf9"\n/avatars/xx_wolf9_small.png')).toEqual(["xx_wolf9"]);
    expect(await repeats('company="Wrzos Logistics"\nwrzos-logistics-prod')).toEqual([
      "wrzos-logistics",
    ]);
    expect(await repeats('phone="+48 601 234 567"\nsms 601234567 failed')).toEqual(["601234567"]);
    expect(await repeats('phone="+48 601 234 567"\n48601234567,ok')).toEqual(["48601234567"]);
  });
});
