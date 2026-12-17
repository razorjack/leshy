import { existsSync, mkdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { assess, decide, incumbent, latest, type Campaign } from "./campaign.ts";
import { developmentCases } from "./data.ts";
import { identity } from "./identity.ts";
import { models } from "./predict.ts";
import { start, trial, finish, smoke, type Store } from "./runner.ts";
import type { Issue } from "./score.ts";

const usage = `npm run climb -- <command>
  smoke MODEL                         Check full/replay parity without a campaign
  start NAME MODEL BUDGET             Establish a baseline (explicit trial limit)
  status NAME                         Show incumbent and last result
  history NAME                        List hypotheses and decisions
  inspect NAME [NUMBER] [FILTER]      Show up to 10 synthetic development failures
  trial NAME "hypothesis" [--full]    Score working files against the incumbent
  keep NAME "rationale"               Run repository checks and accept a full result
  reject NAME "rationale"             Decline a pending or interrupted trial
  finish NAME                         Close the campaign and run the holdout once
Models: ${models.join(", ")}. See docs/evaluation/climbing.md.`;

const modelFor = (value: string | undefined) => {
  const model = models.find((id) => id === value);
  if (!model) throw new Error("Expected one of " + models.join(", "));
  return model;
};
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const write = (path: string, data: unknown) => {
  writeFileSync(path + ".tmp", JSON.stringify(data) + "\n", { mode: 0o600 });
  renameSync(path + ".tmp", path);
};
const storage = (dir: string): Store => ({
  save: (campaign) => write(dir + "/journal.json", campaign),
  readCache: (key) => read(dir + "/cache-" + key + ".json"),
  writeCache: (key, data) => write(dir + "/cache-" + key + ".json", data),
  details: (index, issues) => write(dir + "/development-" + index + ".json", issues),
});

const show = (campaign: Campaign) => {
  const best = incumbent(campaign);
  const last = latest(campaign);
  const run = last.run;
  const current = identity(campaign.model);
  const accepted = best.run!;
  print({
    model: campaign.model,
    used: last.number,
    budget: campaign.budget,
    incumbent: best.number,
    incumbentCode: accepted.identity.code,
    matchesProtocol: current.protocol === accepted.identity.protocol,
    matchesIncumbent: current.code === accepted.identity.code,
    matchesLast: current.code === run?.identity.code,
    incumbentDevelopment: accepted.development.counts,
    incumbentValidation: accepted.validation?.counts,
    closed: campaign.closed,
    last: {
      number: last.number,
      status: last.status,
      mode: last.mode,
      reason: last.reason,
      development: last === best ? undefined : run?.development.counts,
      validation: last === best ? undefined : run?.validation?.counts,
      elapsedMs: run?.elapsedMs,
      peakKiB: run?.peakKiB,
      comparison: run && last.number ? assess(campaign.entries[last.parent]!.run!, run) : undefined,
    },
  });
};

const inspect = (dir: string, campaign: Campaign, index: number, filter = "") => {
  if (!Number.isInteger(index) || !campaign.entries[index]?.run) throw new Error("Unknown result");
  const issues = read<Issue[]>(dir + "/development-" + index + ".json");
  const cases = new Map(developmentCases().map((example) => [example.id, example]));
  const matches = issues.filter(
    (issue) => issue.id.includes(filter) || issue.kind.includes(filter),
  );
  const groups: Record<string, number> = {};
  for (const { kind, id } of matches) {
    const key = kind + "/" + cases.get(id)!.format;
    groups[key] = (groups[key] ?? 0) + 1;
  }
  print({
    groups,
    sample: matches.slice(0, 10).map((issue) => ({ ...issue, example: cases.get(issue.id) })),
  });
};

const verify = () => {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("Use npm run climb to run repository checks");
  for (const args of [["check"], ["test", "--", "--run"], ["spike"]])
    execFileSync(process.execPath, [npm, "run", ...args], { stdio: "inherit" });
  execFileSync(process.execPath, ["scripts/benchmark/release-probes.ts"], { stdio: "inherit" });
};

const command = async (dir: string, action: string, args: string[]) => {
  const store = storage(dir);
  const file = dir + "/journal.json";
  if (action === "start") {
    if (existsSync(file)) throw new Error("Campaign already exists");
    return show(await start(store, modelFor(args[0]), Number(args[1])));
  }
  const campaign = read<Campaign>(file);
  if (action === "history")
    return print(
      campaign.entries.map(({ run, ...entry }) => ({ ...entry, code: run?.identity.code })),
    );
  if (action === "status") return show(campaign);
  if (action === "inspect")
    return inspect(dir, campaign, Number(args[0] ?? incumbent(campaign).number), args[1]);
  if (action === "trial") {
    if (args[1] && args[1] !== "--full") throw new Error(usage);
    await trial(store, campaign, args[0]!, args[1] === "--full");
  } else if (action === "keep" || action === "reject") {
    if (action === "keep") {
      decide(structuredClone(campaign), action, args[0]!, identity(campaign.model));
      verify();
    }
    decide(campaign, action, args[0]!, identity(campaign.model));
    store.save(campaign);
  } else if (action === "finish") await finish(store, campaign, randomInt(100000, 1000000000));
  else throw new Error(usage);
  show(campaign);
};

const main = async () => {
  const [action, name, ...args] = process.argv.slice(2);
  if (!action || action === "--help") return console.log(usage);
  if (!name || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(name)) throw new Error(usage);
  if (action === "smoke" && !args.length) return print(await smoke(modelFor(name)));
  const arities = new Map([
    ["start", [2]],
    ["status", [0]],
    ["history", [0]],
    ["inspect", [0, 1, 2]],
    ["trial", [1, 2]],
    ["keep", [1]],
    ["reject", [1]],
    ["finish", [0]],
  ]);
  if (!arities.get(action)?.includes(args.length)) throw new Error(usage);
  const dir = ".benchmark/climb/" + name;
  if (action === "start") mkdirSync(dir, { recursive: true });
  mkdirSync(dir + "/lock");
  try {
    await command(dir, action, args);
  } finally {
    rmdirSync(dir + "/lock");
  }
};
await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Campaign command failed");
  process.exitCode = 1;
});
