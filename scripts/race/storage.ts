import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { sep } from "node:path";
import { identity, sources } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import type { Candidate, Track } from "./pipeline.ts";
import type { Store } from "./runner.ts";

export const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const write = (file: string, data: unknown) => {
  writeFileSync(file + ".tmp", JSON.stringify(data) + "\n", { mode: 0o600 });
  renameSync(file + ".tmp", file);
};
const source = (track: Track) => readFileSync("scripts/race/tracks/" + track + ".ts", "utf8");
export const matches = (track: Track, hash: string) => digest(source(track)) === hash;
export const version = () => {
  const { protocol, code, head } = identity("gliner-x-small");
  const files = readdirSync("scripts/race", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.startsWith("tracks" + sep))
    .sort();
  const harness = files.map((file) => [file, readFileSync("scripts/race/" + file, "utf8")]);
  return {
    protocol: digest([
      protocol,
      code,
      harness,
      sources(["scripts/worker"]),
      readFileSync("tests/race.test.ts", "utf8"),
    ]),
    revision: head,
  };
};

const checks = (deadline: number) => {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("Use npm run race for verification");
  for (const args of [
    [npm, "run", "check"],
    [npm, "run", "test", "--", "--run"],
    [npm, "run", "spike"],
    ["scripts/benchmark/release-probes.ts"],
  ]) {
    const timeout = deadline - Date.now();
    if (timeout <= 0) throw new Error("Verification deadline reached");
    execFileSync(process.execPath, args, { stdio: "inherit", timeout });
  }
};

export const storage = (dir: string): Store => ({
  save: (ledger) => write(dir + "/ledger.json", ledger),
  candidate: async (track) => {
    const module: { candidate: Candidate } = await import("./tracks/" + track + ".ts");
    return module.candidate;
  },
  snapshot: (track) => {
    const text = source(track);
    const hash = digest(text);
    writeFileSync(dir + "/" + hash + ".txt", text, { mode: 0o600 });
    return hash;
  },
  guard: (ledger, entries) => {
    if (version().protocol !== ledger.protocol)
      throw new Error("Protected protocol or runtime changed");
    for (const entry of entries) {
      if (!matches(entry.track, entry.source))
        throw new Error("Restore the evaluated source for " + entry.track);
    }
  },
  issues: (id, issues) => write(dir + "/development-" + id + ".json", issues),
  cache: (rows) => write(dir + "/pairs.json", rows),
  checks,
});
