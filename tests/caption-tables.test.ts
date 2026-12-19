import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string, guesses: string[] = []) => {
  const semantic = async () =>
    guesses.map((text) => {
      const start = input.indexOf(text);
      expect(start).toBeGreaterThanOrEqual(0);
      return {
        start,
        end: start + text.length,
        text,
        source: "semantic" as const,
        score: 0.99,
        type: "person",
        detector: "person",
      };
    });
  const result = await scrub(input, { config, semantic });
  return result.replacements.map(({ sourceStart, sourceEnd }) =>
    input.slice(sourceStart, sourceEnd),
  );
};

it("checks each caption row and allows a second header to start a new table", async () => {
  const input =
    'id,button,active\n42,"Job Watcher",true\n43,"Desktop Settings",false\nid,username,active\n44,win_27,true';
  expect(await matches(input, ["Desktop Settings"])).toEqual(["win_27"]);
  const styled = 'id,action,active\n42,"\x1b[34mJob Watcher\x1b[m",true';
  expect(await matches(styled, ["Watcher"])).toEqual([]);
});

it("retains a repeated name outside a control, including a complete trading name", async () => {
  const input = 'id,button,active\n42,"Job Watcher",true';
  expect(await matches(input + "\nShe called Job.")).toEqual(["Job"]);
  expect(await matches(input + '\ncompany="Job Watcher LLC"')).toEqual([
    "Job Watcher",
    "Job Watcher LLC",
  ]);
});

it("requires a caption and aligned metadata, and keeps personal and corporate cells", async () => {
  const table = 'id,button,active\n42,"Job Taylor",false\n43,"Job Watcher GmbH",true';
  expect(await matches(table)).toEqual(["Job Taylor", "Job Watcher GmbH"]);
  for (const input of [
    'id,company,active\n42,"Job Watcher",true',
    'id,button,active\n42,"Job Watcher",pending',
    'id,action,active\n42,"Job Watcher",true,extra',
  ]) {
    expect(await matches(input)).toEqual(["Job Watcher"]);
  }
});

it("recovers a name from either side of an extra cell without consuming a later table", async () => {
  const first = 'id;category;active\n42;"JOB WORKER";true\nid;full_name;active\n';
  const last = "\nid;username;active\n44;win_27;true";
  for (const middle of ["43;extra;Job Taylor;false", "43;Job Taylor;extra;false"]) {
    expect(await matches(first + middle + last)).toEqual(["Job Taylor", "win_27"]);
  }
  expect(
    await matches(
      "id;full_name;active\nid;Account Details;username;active\n42;Show Report;afw_93;true",
    ),
  ).toEqual(["afw_93"]);
});

it("retains a model match when another use of the label has no detector evidence", async () => {
  for (const label of ["Unassigned", "Remote Desktop"]) {
    const table = "id,button,active\n42," + label + ",true";
    expect(await matches(table, [label])).toEqual([]);
    expect(await matches(table + "\nReferral from " + label, [label])).toContain(label);
  }
});
