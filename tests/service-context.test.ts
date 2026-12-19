import { expect, it } from "vite-plus/test";
import { serviceContext } from "../scripts/studies/service-context.ts";
import { serviceSuffix } from "../scripts/studies/service-suffix.ts";

const input = "Amber Meadows";
const short = {
  id: "test/0",
  format: "test",
  input,
  gold: [],
  controls: [{ start: 0, end: input.length }],
};
const prefix = input + '\nfull_name="';
const long = {
  ...short,
  id: "test/6",
  input: prefix + 'Nina Kay"',
  gold: [{ start: prefix.length, end: prefix.length + 8, type: "person" }],
};
const prediction = { start: 0, end: input.length, detector: "org", type: "org", score: 0.98 };

it("isolates model context without counting a new field as a false alarm", async () => {
  const infer = async (text: string) => (text === input ? [prediction] : []);
  expect(await serviceContext([short, long], infer)).toMatchObject({
    pairs: 1,
    alone: 1,
    extended: 0,
    cleared: 1,
    followsPredictions: 1,
    followsDocument: 0,
    interaction: 0,
  });
  const result = await serviceSuffix([short, long], infer);
  for (const field of [result.newline, result.retry, result.person]) {
    expect(field).toEqual({ alarms: 0, cleared: 1, introduced: 0 });
  }
});

it("excludes spans across the join and fails on missing predictions", async () => {
  const infer = async (text: string) =>
    text === input ? [] : [{ ...prediction, end: input.length + 1 }];
  expect(await serviceContext([short, long], infer)).toMatchObject({
    pairs: 1,
    crossing: 1,
    alone: 0,
    extended: 0,
  });
  await expect(serviceContext([short, long], async () => null)).rejects.toThrow(
    "Missing inference",
  );
  await expect(serviceSuffix([short, long], async () => null)).rejects.toThrow("Missing inference");
});
