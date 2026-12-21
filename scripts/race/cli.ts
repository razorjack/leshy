import { existsSync, mkdirSync, readdirSync, rmdirSync } from "node:fs";
import type { Issue } from "../climb/score.ts";
import { loadModels, type Pair } from "./cache.ts";
import { development, validation } from "./corpus.ts";
import {
  checkTime,
  decide,
  frontier,
  leaders,
  open,
  pending,
  session,
  type Entry,
  type Ledger,
} from "./ledger.ts";
import { grid, tracks } from "./pipeline.ts";
import { finish, prepare, prepareRows, replay, search, verify } from "./runner.ts";
import { matches, read, storage, version } from "./storage.ts";
import { smoke } from "./smoke.ts";

const usage = `npm run race -- <command>
  smoke                                       Check local models on four development examples
  prepare NAME [WORKERS THREADS]              Cache models and measure baselines before timing
  start NAME [MINUTES RESERVE TRIALS]         Open a timed session (90 8 150)
  status NAME                                 Show leaders, pending IDs, clock and verification
  history [NAME]                              List attempts across sessions or campaigns
  frontier NAME                               Compare development quality and inference cost
  inspect NAME ID [FILTER]                    Show up to 10 synthetic development failures
  trial NAME TRACK "hypothesis" [key=value ...]
  sweep NAME TRACK "hypothesis" key=a,b [other=c,d ...]
  select NAME ID "reason"                     Select a provisional leader, decline its siblings
  reject NAME ID "reason"                     Decline a pending or interrupted trial
  verify NAME                                 Run release checks and reproduce all leaders live
  finish NAME                                 Close irreversibly and score fresh examples once
Tracks: ${tracks.join(", ")}. See docs/evaluation/race.md.`;

const root = ".benchmark/race";
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
const dataset = () => {
  const dev = development();
  return { cases: [...dev, ...validation()], split: dev.length };
};

const describe = ({ development, validation, ...entry }: Entry) => ({
  ...entry,
  development: development?.counts,
  validation: validation?.counts,
  inferenceMs: development?.inferenceMs,
  replayMs: development?.replayMs,
  calls: development?.calls,
});
const status = (ledger: Ledger) => {
  const current = ledger.sessions.at(-1);
  return {
    revision: ledger.revision,
    preparation: ledger.preparation,
    matchesProtocol: ledger.protocol === version().protocol,
    sessions: ledger.sessions.length,
    session: current && {
      ...current,
      searchSeconds: Math.max(0, Math.floor((current.stopSearch - Date.now()) / 1000)),
      remainingSeconds: Math.max(0, Math.floor((current.deadline - Date.now()) / 1000)),
    },
    leaders: leaders(ledger).map((entry) => ({
      ...describe(entry),
      matchesSource: matches(entry.track, entry.source),
    })),
    pending: pending(ledger).map((e) => e.id),
    verified: ledger.verified,
    closed: ledger.closed,
  };
};
const find = (ledger: Ledger, id: string) => {
  const entry = ledger.entries[Number(id)];
  if (!entry || String(entry.id) !== id) throw new Error("Unknown trial ID");
  return entry;
};

const inspect = (dir: string, entry: Entry, filter = "") => {
  const issues = read<Issue[]>(dir + "/development-" + entry.id + ".json");
  const dev = development();
  const indices = new Map(dev.map((row, index) => [row.id, index]));
  const rows = read<Pair[]>(dir + "/pairs.json");
  const matched = issues.filter(
    (issue) => issue.kind.includes(filter) || issue.id.includes(filter),
  );
  const groups: Record<string, number> = {};
  for (const issue of matched) {
    const key = issue.kind + "/" + dev[indices.get(issue.id)!]!.format;
    groups[key] = (groups[key] ?? 0) + 1;
  }
  return {
    groups,
    sample: matched.slice(0, 10).map((issue) => {
      const index = indices.get(issue.id)!;
      return { issue, example: dev[index], pair: rows[index] };
    }),
  };
};

const history = (name: string) => {
  const file = root + "/" + name + "/ledger.json";
  if (!existsSync(file)) return;
  for (const entry of read<Ledger>(file).entries)
    console.log(JSON.stringify({ name, ...describe(entry) }));
};

const attempt = async (dir: string, ledger: Ledger, command: string, args: string[]) => {
  const store = storage(dir);
  const track = tracks.find((value) => value === args[0]);
  if (!track) throw new Error(usage);
  const current = checkTime(ledger, "search");
  const axes = args.slice(2);
  const points = axes.length ? grid(axes, current.budget - current.used) : [{}];
  if (command === "trial" && points.length !== 1) throw new Error("Use sweep for multiple points");
  const data = replay(ledger, dataset(), read<Pair[]>(dir + "/pairs.json"));
  const attempts = await search(store, ledger, data, { track, hypothesis: args[1]!, points });
  return { attempts: attempts.map(describe), pending: pending(ledger).map((e) => e.id) };
};

const run = async (dir: string, command: string, args: string[]) => {
  const store = storage(dir);
  const file = dir + "/ledger.json";
  if (command === "prepare") {
    if (existsSync(file)) throw new Error("Campaign already exists");
    const revision = version();
    const data = dataset();
    if (!args.length) return status(await prepare(store, data, await loadModels(), revision));
    const { runPool } = await import("../worker/pool.ts");
    const { pairsFrom } = await import("../worker/work.ts");
    const options = {
      name: dir.split("/").at(-1)!,
      workers: Number(args[0]),
      threads: Number(args[1]),
    };
    const { results, meta, progress } = await runPool({ ...options, suite: "race" }, data.cases);
    const { workers, threads, source, corpus } = meta;
    const ledger = await prepareRows(store, data, pairsFrom(results, data.cases.length), revision, {
      workers,
      threads,
      source,
      corpus,
    });
    return { ...status(ledger), meta, progress };
  }
  const ledger = read<Ledger>(file);
  if (command === "status") return status(ledger);
  if (command === "frontier") return frontier(ledger.entries).map(describe);
  if (command === "reject") {
    decide(ledger, find(ledger, args[0]!), "reject", args[1]!);
    store.save(ledger);
    return status(ledger);
  }
  store.guard(ledger, []);
  if (command === "inspect") return inspect(dir, find(ledger, args[0]!), args[1]);
  open(ledger);
  if (command === "trial" || command === "sweep") return attempt(dir, ledger, command, args);
  if (command === "start") {
    if ((ledger.sessions.at(-1)?.deadline ?? 0) > Date.now())
      throw new Error("Session already running");
    const [minutes = 90, reserve = 8, budget = 150] = args.map(Number);
    ledger.sessions.push(session(minutes, reserve, budget));
    store.save(ledger);
  } else if (command === "select") {
    const entry = find(ledger, args[0]!);
    store.guard(ledger, [entry]);
    decide(ledger, entry, "select", args[1]!);
    store.save(ledger);
  } else if (command === "verify" || command === "finish") {
    const load = () => loadModels(ledger.preparation?.threads);
    if (command === "verify") await verify(store, ledger, dataset(), load);
    else await finish(store, ledger, load);
  } else throw new Error(usage);
  return status(ledger);
};

const main = async () => {
  const [command, name, ...args] = process.argv.slice(2);
  if (!command || command === "--help") return console.log(usage);
  if (command === "smoke" && !name) return print(await smoke());
  if (command === "history" && !name) {
    if (existsSync(root)) readdirSync(root).sort().forEach(history);
    return;
  }
  if (!name || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(name)) throw new Error(usage);
  if (command === "history" && !args.length) return history(name);
  const arities: Record<string, number[]> = {
    prepare: [0, 2],
    start: [0, 3],
    status: [0],
    frontier: [0],
    inspect: [1, 2],
    select: [2],
    reject: [2],
    verify: [0],
    finish: [0],
  };
  if (command === "trial" || command === "sweep") {
    if (args.length < (command === "trial" ? 2 : 3)) throw new Error(usage);
  } else if (!Object.hasOwn(arities, command) || !arities[command]!.includes(args.length))
    throw new Error(usage);
  const dir = root + "/" + name;
  if (command === "prepare") mkdirSync(dir, { recursive: true });
  mkdirSync(dir + "/lock");
  try {
    print(await run(dir, command, args));
  } finally {
    rmdirSync(dir + "/lock");
  }
};

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Campaign command failed");
  process.exitCode = 1;
});
