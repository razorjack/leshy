import { expect, it } from "vite-plus/test";
import { desktopNym } from "../scripts/studies/nym-config.ts";
import { candidate } from "../scripts/race/tracks/nym.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const person: Span = {
  source: "semantic",
  detector: "person",
  type: "person",
  text: "Sara Lehto",
  start: 0,
  end: 10,
  score: 0.91,
};

it("applies Nym settings to a single revision without mutating the research baseline", () => {
  const baseline = candidate.build(candidate.defaults);
  const study = desktopNym({});
  const disabled = desktopNym({}, { disable: ["person"], countries: [], salt: "different" });
  expect(disabled.config.countries).toEqual([]);
  expect(disabled.config.salt).toBe("different");
  expect(disabled.select(person.text, [person])).toEqual([]);
  for (const id of ["person", "record-person", "context-person"]) {
    expect(disabled.config.detectors.find((d) => d.id === id)?.enabled).toBe(false);
    expect(study.config.detectors.find((d) => d.id === id)?.enabled).toBe(true);
  }
  expect(study.select(person.text, [person])).toEqual(baseline.select(person.text, () => [person]));
  expect(study.config.detectors.map((d) => d.id)).toEqual(
    baseline.config.detectors.map((d) => d.id),
  );
  const strict = desktopNym({ semantic: { thresholds: { person: 0.95 } } });
  expect(strict.select(person.text, [person])).toEqual([]);
  expect(study.select(person.text, [{ ...person, score: 0.14 }])).toEqual([]);
});

it("respects manual decisions and user rules in the experimental policy", async () => {
  const input = "Sara Lehto\nitem=ABC1234\nmarker";
  const { config, select } = desktopNym(
    {},
    {
      keep: [person.text],
      redact: ["marker"],
      rules: [
        {
          id: "device-test",
          label: "Special device",
          type: "identifier",
          pattern: "ABC[0-9]{4}",
          enabled: true,
        },
      ],
    },
  );
  const result = await scrub(input, { config, semantic: async () => select(input, [person]) });
  expect(result.output).toContain(person.text);
  expect(result.output).not.toContain("marker");
  expect(result.output).not.toContain("ABC1234");
});
