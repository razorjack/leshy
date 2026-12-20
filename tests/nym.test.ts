import { expect, it } from "vite-plus/test";
import { policy } from "../scripts/climb/target.ts";
import { scrub } from "../src/core/engine.ts";
import {
  technicalPredictions,
  completeSurname,
  recoverNames,
  nymUnits,
  nymSpans,
  trimDelimiter,
} from "../scripts/climb/predict.ts";

it("maps fallback scalars and CRLF to UTF-16 without consuming adjacent name characters", () => {
  const input = "🌲 Ada\r\nZoë!";
  const tokens = [
    "<bos>",
    "▁",
    "<0xF0>",
    "<0x9F>",
    "<0x8C>",
    "<0xB2>",
    "▁Ada",
    "<0x0D>",
    "\n",
    "▁Zo",
    "<0xC3>",
    "<0xAB>",
    "!",
    "<eos>",
  ];
  const units = nymUnits(input, tokens);
  expect(units.map(({ position, start, end }) => [position, input.slice(start, end)])).toEqual([
    [2, "🌲"],
    [6, "Ada"],
    [9, "Zo"],
    [10, "ë"],
    [12, "!"],
  ]);
  expect(input.slice(units[1]!.end, units[2]!.start)).toBe("\r\n");
});

it("rejects malformed, mismatched and truncated fallback tokens", () => {
  const align = (...tokens: string[]) => nymUnits("é!", ["<bos>", ...tokens, "<eos>"]);
  expect(() => align("<0xC3>")).toThrow();
  expect(() => align("<0xFF>")).toThrow();
  expect(() => align("<0xC3>", "<0xAA>", "!")).toThrow();
  expect(() => align("<0xC3>", "<0xA9>")).toThrow();
});

it("decodes one name across windows and retains the following log line", async () => {
  const input = "run ".repeat(221) + "Ivy Brook\n" + "ok ".repeat(80) + "done";
  const tokens = [
    "<bos>",
    ...Array<string>(221).fill("▁run"),
    "▁Ivy",
    "▁Brook",
    "\n",
    ...Array<string>(80).fill("▁ok"),
    "▁done",
    "<eos>",
  ];
  const ids = tokens.map((_, i) => i);
  let calls = 0;
  const spans = await nymSpans(
    input,
    { ids, tokens },
    ["O", "B-PERSON", "I-PERSON"],
    async (window) => {
      calls++;
      expect(window.length).toBeLessThanOrEqual(256);
      return Float32Array.from(
        window.flatMap((id) => [0, id === 222 ? 10 : 0, id === 223 ? 10 : 0]),
      );
    },
  );
  expect(calls).toBe(2);
  expect(spans).toMatchObject([{ text: "Ivy Brook", start: 884, end: 893 }]);
  expect(input.slice(spans[0]!.end)).toMatch(/^\nok .*done$/);
});

it("preserves complete JSON escapes and CSV delimiters at prediction boundaries", () => {
  const input = JSON.stringify({ line: '"Dana Stone",open' });
  const start = input.indexOf("Dana");
  const name = "Dana Stone";
  for (const suffix of ["\\", '\\"', '\\",']) {
    const text = name + suffix;
    const span = {
      start,
      end: start + text.length,
      text,
      score: 0.91,
      type: "person" as const,
      detector: "person",
      source: "semantic" as const,
    };
    const result = trimDelimiter(span, input);
    expect(result.text).toBe(name);
    expect(JSON.parse(input.slice(0, start) + "X" + input.slice(result.end))).toEqual({
      line: '"X",open',
    });
    expect(
      trimDelimiter(
        { ...span, text: name + "\\", end: start + name.length + 1 },
        " ".repeat(start) + name + "\\Folder",
      ).text,
    ).toBe(name + "\\");
  }
});

it("uses the Nym floor for standalone organizations without changing the GLiNER cutoff", async () => {
  const input = "Via Valley Labs.";
  const candidate = {
    type: "org" as const,
    detector: "org",
    score: 0.41,
    source: "semantic" as const,
    start: 4,
    end: 15,
    text: "Valley Labs",
  };
  const scan = (model: "nym-small" | "gliner-x-small") => {
    const { config, filter } = policy(model);
    return scrub(input, { config, semantic: async () => filter([candidate]) });
  };
  expect((await scan("nym-small")).output).toMatch(/^Via (?!Valley Labs).+\.$/);
  expect((await scan("gliner-x-small")).output).toBe(input);
  expect(policy("nym-small").filter([{ ...candidate, score: 0.1 }])).toEqual([]);
});

it("keeps list separators outside Nym ranges without splitting slashes inside names", () => {
  const text = "Delta/A / Central (North)";
  const span = {
    type: "org" as const,
    detector: "org",
    score: 0.9,
    source: "semantic" as const,
    start: 5,
    end: 5 + text.length,
    text,
  };
  const filter = policy("nym-small").filter;
  const result = filter([span]);
  expect(result.map((part) => part.text)).toEqual(["Delta/A", "Central", "North"]);
  const input = "Log: " + text;
  expect(result.map((part) => input.slice(part.start, part.end))).toEqual(
    result.map((part) => part.text),
  );
  expect(filter([{ ...span, type: "address" }])).toHaveLength(1);
  expect(policy("gliner-x-small").filter([span])).toEqual([span]);
});

it("retains a weak organization after separating a parenthesized value", async () => {
  const input = "Via North (River Labs)";
  const { config, filter } = policy("nym-small");
  const org = {
    type: "org" as const,
    detector: "org",
    source: "semantic" as const,
    start: 4,
    end: 21,
    text: input.slice(4, 21),
    score: 0.43,
  };
  const result = await scrub(input, { config, semantic: async () => filter([org]) });
  expect(result.output).toMatch(/^Via [^()]+ \([^()]+\)$/);
  expect(result.output).not.toMatch(/North|River Labs/);
  expect(filter([{ ...org, text: "Orbit (123)" }])).toHaveLength(1);
});

it("maps alternate casing back across whitespace changes without adopting unrelated guesses", async () => {
  const input = "🌲 eva    müller: retry\nMAYA SOTO: OK";
  const spans = await recoverNames(input, async (text) => {
    if (text === input) return [];
    expect(text).toBe("🌲 Eva Müller: retry\nMaya Soto: OK");
    return ["Eva Müller", "Maya Soto", "retry"].map((name) => ({
      start: text.indexOf(name),
      end: text.indexOf(name) + name.length,
      detector: "person",
      type: "person",
      source: "semantic",
      score: 0.93,
      text: name,
    }));
  });
  expect(spans.map((span) => span.text)).toEqual(["eva    müller", "MAYA SOTO"]);
  for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
  let calls = 0;
  await recoverNames("TRACE_ID: ACME_12", async () => {
    calls++;
    return [];
  });
  expect(calls).toBe(1);
});

it("recognizes multi-word chat speakers while preserving timestamps and technical labels", async () => {
  const input =
    "[11:32] ANNA   O’NEIL: ready?\nMax Size: 512\nServer Error: unavailable\nBuild Status: failed";
  const result = await scrub(input, { config: policy("nym-small").config });
  expect(result.output).not.toContain("O’NEIL");
  expect(result.output.startsWith("[11:32] ")).toBe(true);
  expect(result.output.endsWith(input.slice(input.indexOf(": ready")))).toBe(true);
  const desktop = await scrub(input, { config: policy("gliner-x-small").config });
  expect(desktop.output).toBe(result.output);
  expect(desktop.replacements).toHaveLength(1);
  expect(desktop.replacements[0]?.sourceStart).toBe(input.indexOf("ANNA"));
  expect(desktop.replacements[0]?.sourceEnd).toBe(input.indexOf(": ready"));
});

it("requires conversational evidence for labels that start with a possible first name", async () => {
  const input =
    "Job Title: engineer\nDelta Time: 40ms\nJob Status: idle\nMarta Kowalska: all done?";
  const result = await scrub(input, { config: policy("nym-small").config });
  expect(result.output.startsWith(input.slice(0, input.indexOf("Marta")))).toBe(true);
  expect(result.output.endsWith(": all done?")).toBe(true);
  expect(result.output).not.toContain("Kowalska");
});

it("extends a corroborated neighboring prediction after normalization without shifting later text", async () => {
  const input = "zoe    diaz (River and Bay) status";
  const spans = await recoverNames(input, async (text) => {
    const names = text === input ? ["Bay"] : ["River and Bay", "status"];
    return names.map((name) => ({
      start: text.indexOf(name),
      end: text.indexOf(name) + name.length,
      detector: "org",
      type: "org",
      source: "semantic",
      score: 0.91,
      text: name,
    }));
  });
  expect(spans.map((span) => input.slice(span.start, span.end))).toEqual(["Bay", "River and Bay"]);
  expect(input.slice(spans[1]!.end)).toBe(") status");
});

it("finishes a truncated surname without consuming punctuation or code suffixes", () => {
  const text = "Ida Hen";
  const span = {
    type: "person" as const,
    source: "semantic" as const,
    score: 0.87,
    detector: "person",
    text,
    start: 0,
    end: text.length,
  };
  expect(completeSurname(span, "Ida Henriksen!")).toMatchObject({ text: "Ida Henriksen", end: 13 });
  for (const tail of ["riksen_ID", "riksenId", "riksen2", ": ready", " (test)"])
    expect(completeSurname(span, text + tail)).toBe(span);
});

const rules = async (input: string) =>
  (await scrub(input, { config: policy("nym-small").config })).output;
it("scrubs display names in typed user records and preserves unrelated display labels", async () => {
  const input = "Employee(display='dara  muñoz', id=34)\nPanel(display='Main Window')";
  const result = await rules(input);
  expect(result).not.toContain("muñoz");
  expect(result).toContain("id=34)\nPanel(display='Main Window')");
});

it("recognizes lower-case role values, preserving escaped quotes and technical team names", async () => {
  const input = JSON.stringify({ line: 'owner="anna garcía" actor="Build Agent"' });
  const output = JSON.parse(await rules(input));
  expect(output.line).not.toContain("garcía");
  expect(output.line).toMatch(/^owner="[^"]+" actor="Build Agent"$/);
  expect(await rules("contact: build agent")).toBe("contact: build agent");
  const owner = "owner: build agent";
  expect(await rules(owner)).toBe((await scrub(owner, { config: policy("rules").config })).output);
});

it("offers plausible lowercase names for a second pass without recasing ordinary technical phrases", async () => {
  const views: string[] = [];
  for (const input of ["> anna silva replied: build failed", "call edna   price"]) {
    await recoverNames(input, async (text) => {
      views.push(text);
      return [];
    });
  }
  expect(views).toEqual([
    "> anna silva replied: build failed",
    "> Anna Silva replied: build failed",
    "call edna   price",
    "call Edna Price",
  ]);
});

it("retains column boundaries for lower-case contacts and preserves unknown team labels", async () => {
  const input = "id\tcontact\tcompany\n42\tanna  müller\tDelta GmbH\n43\tbuild agent\tLake AG";
  const output = await rules(input);
  expect(output).not.toContain("müller");
  for (const value of ["max size", "job title", "delta time", "customer support"]) {
    const field = 'owner="' + value + '"';
    expect(await rules(field)).toBe(field);
  }
  expect(output).toContain("43\tbuild agent\t");
});

it("recognizes unfamiliar two-part speakers after a timestamp but preserves ordinary log labels", async () => {
  const input = "[11:32] Sári Omondi: accepted\n11:33 Support: OK\nTrace Status: pending";
  const out = await rules(input);
  expect(out).not.toContain("Omondi");
  expect(out).toMatch(/^\[11:32\] .+: accepted\n11:33 Support: OK\nTrace Status: pending$/);
});

it("does not mistake timestamped network logs for conversations", async () => {
  const input =
    "10:41 HTTP Request: failed\n10:42 Database Connection: retry\n10:43 Support: testing";
  const speaker = policy("nym-small").config.detectors.find((d) => d.id === "speaker");
  if (speaker?.kind !== "custom") throw new Error("Missing speaker detector");
  expect(speaker.match(input)).toEqual([]);
  expect(await rules(input)).toBe(input);
});

it("keeps context words outside mailbox names", async () => {
  const input = "Contact Sara Jensen <sara@inbox.test>";
  const out = await rules(input);
  expect(out.startsWith("Contact ")).toBe(true);
  expect(out).not.toContain("Jensen");
  expect(await rules("11:30 HTTP Request: GET")).toBe("11:30 HTTP Request: GET");
});

it("protects both copies of a mail link name but leaves calls to action alone", async () => {
  const input = '<a title="anna pérez" href="mailto:test@inbox.test">anna pérez</a>';
  const output = await rules(input);
  expect(output).not.toContain("pérez");
  expect(output).toContain('href="mailto:');
  expect(await rules(input.replaceAll("anna pérez", "Contact Us"))).toContain(">Contact Us</a>");
});

it("keeps JSON closing brackets and object boundaries outside predicted names", () => {
  const input = '[{"id":2,"customer":"River Labs"}]';
  const start = input.indexOf("River");
  const span = {
    type: "org" as const,
    source: "semantic" as const,
    score: 0.66,
    detector: "org",
    start,
    end: input.length,
    text: input.slice(start),
  };
  const trimmed = trimDelimiter(span, input);
  expect(trimmed.text).toBe("River Labs");
  expect(JSON.parse(input.slice(0, start) + "X" + input.slice(trimmed.end))).toEqual([
    { id: 2, customer: "X" },
  ]);
});

it("tries title case for names outside the dictionary under personal role labels", async () => {
  const input = 'owner="tshala okoro" state="still running"';
  const calls: string[] = [];
  await recoverNames(input, async (text) => {
    calls.push(text);
    return [];
  });
  expect(calls).toEqual([input, 'owner="Tshala Okoro" state="still running"']);
});

it("recognizes unfamiliar escaped names corroborated by a following mailbox", async () => {
  const input = JSON.stringify({
    line: JSON.stringify({ message: 'Contact: "Tshala Okoro" <tshala@demo.test>' }),
  });
  const message = JSON.parse(JSON.parse(await rules(input)).line).message;
  expect(message).not.toContain("Okoro");
  expect(message).toMatch(/^Contact: "[^"]+" <[^>]+>$/);
  expect(await rules("Contact: support team")).toBe("Contact: support team");
});

it("requests a model check on unfamiliar names in quoted replies and isolated table cells", async () => {
  const input = "> tshala okoro wrote:\n22\tsøren ngo\t17\nprocess started";
  const calls: string[] = [];
  await recoverNames(input, async (text) => {
    calls.push(text);
    return [];
  });
  expect(calls).toEqual([input, "> Tshala Okoro wrote:\n22\tSøren Ngo\t17\nprocess started"]);
});

it("recognizes workflow and trace enums only with corroborating schema and field names", () => {
  const check = (input: string, text: string) => {
    const start = input.indexOf(text);
    return technicalPredictions(input, [
      {
        type: "person",
        detector: "person",
        source: "semantic",
        text,
        start,
        end: start + text.length,
        score: 0.6,
      },
    ]);
  };
  expect(check("on: release\njobs:\n  steps:\n    - name: Test", "release")).toEqual([]);
  expect(check("on: release", "release")).toHaveLength(1);
  expect(check('{"traceId":"a","spanId":"b","kind":"CLIENT"}', "CLIENT")).toEqual([]);
  expect(check('{"traceId":"a","spanId":"b","author":"CLIENT"}', "CLIENT")).toHaveLength(1);
});

it("recognizes mailbox names after an unpunctuated label without claiming plain department contacts", async () => {
  const input = "Sender tala mora <tala@inbox.test>";
  const result = await rules(input);
  expect(result.startsWith("Sender ")).toBe(true);
  expect(result).not.toContain("mora");
  for (const value of [
    "human resources",
    "front desk",
    "general inquiries",
    "operations desk",
    "office hours",
    "finance department",
  ]) {
    const field = 'contact="' + value + '"';
    expect(await rules(field)).toBe(field);
  }
});

it("aligns literal metaspace and unpaired surrogates without shifting the original text", () => {
  const input = "▁Ava▁▁\ud800 Lee▁";
  const tokens = ["<bos>", "▁Ava", "▁▁", "<0xEF>", "<0xBF>", "<0xBD>", "▁Lee", "▁", "<eos>"];
  const units = nymUnits(input, tokens);
  expect(
    units.map(({ start, end, position }) => [position, start, input.slice(start, end)]),
  ).toEqual([
    [1, 1, "Ava"],
    [3, 6, "\ud800"],
    [6, 8, "Lee"],
  ]);
  expect(() => nymUnits("▁Ava▁Lane", ["<bos>", "▁Ava", "<eos>"])).toThrow("truncation");
});
