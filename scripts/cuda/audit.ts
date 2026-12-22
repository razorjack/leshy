import { readFileSync } from "node:fs";
import { sourceHash } from "../worker/plan.ts";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import type { Model } from "../race/pipeline.ts";
import { directory } from "./plan.ts";
import { compare, distribution, hashes } from "./results.ts";
import { resolver, type Resolved } from "./replay.ts";
import { corpus } from "./corpus.ts";
import type { run } from "./run.ts";

type Report = Awaited<ReturnType<typeof run>>;
const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
export const loadTrack = (name: string, model: Model) => {
  const dir = directory(name);
  const meta = read<Report>(dir + "/report.json");
  const recipe = read<Record<string, unknown>>(dir + "/recipe.json");
  for (const [field, value] of Object.entries(recipe)) {
    if (digest(meta[field as keyof Report]) !== digest(value)) throw Error("Run recipe changed");
  }
  const result = meta.results[model];
  if (!result || meta.name !== name || meta.failures.some((f) => f.inference || f.resolution))
    throw Error("Missing or incomplete track");
  const rows = read<Resolved[]>(dir + "/" + model + ".json");
  if (
    rows.length !== meta.size ||
    rows.some((row, i) => row.index !== i) ||
    digest(rows) !== result.checksum ||
    digest(hashes(rows)) !== digest(result.hashes)
  )
    throw Error("Result checksum mismatch");
  return { meta, rows, floor: result.settings.floor };
};

const ranges = (row: Resolved, floor: number) =>
  row.spans.filter((s) => s.score >= floor).map((s) => [s.start, s.end, s.type, s.detector]);

export const exposure = (before: Resolved[], after: Resolved[], floor: number) => {
  let exposed = 0,
    recovered = 0,
    documents = 0,
    outputs = 0,
    resolved = 0,
    eligible = 0;
  for (const [i, left] of before.entries()) {
    const right = after[i]!;
    if (left.output !== right.output) outputs++;
    if (left.resolved !== right.resolved) resolved++;
    if (digest(ranges(left, floor)) !== digest(ranges(right, floor))) eligible++;
    const prior = new Set(left.gaps),
      next = new Set(right.gaps);
    const added = right.gaps.filter((gap) => !prior.has(gap)).length;
    if (added) documents++;
    exposed += added;
    recovered += left.gaps.filter((gap) => !next.has(gap)).length;
  }
  return {
    floor,
    eligible,
    outputs,
    resolved,
    exposed,
    recovered,
    documentsWithNewGaps: documents,
  };
};

const distinct = (row: Resolved) => {
  const scores = new Map<string, number | null>();
  for (const s of row.spans) {
    const key = JSON.stringify([s.start, s.end, s.type, s.detector]);
    scores.set(key, scores.has(key) ? null : s.score);
  }
  return scores;
};

export const uniqueScores = (before: Resolved[], after: Resolved[]) => {
  const differences: number[] = [];
  for (const [i, left] of before.entries()) {
    const other = distinct(after[i]!);
    for (const [key, value] of distinct(left)) {
      const score = other.get(key);
      if (value != null && score != null) differences.push(Math.abs(value - score));
    }
  }
  return {
    changed: differences.filter((d) => d !== 0).length,
    delta: differences.length ? distribution(differences) : null,
  };
};

// The default tracks use floor only in cutoff(). Reuse a result when the
// exact list supplied to the rest of that track has not changed.
const sweep = async (cases: Case[], model: Model, rows: Resolved[], floors: number[]) => {
  const results = [rows];
  for (const [i, floor] of floors.entries()) {
    if (!i) continue;
    const engine = await resolver(model, floor);
    const next: Resolved[] = [];
    for (const [index, row] of results[i - 1]!.entries()) {
      const changed = row.spans.some((span) => span.score >= floors[i - 1]! && span.score < floor);
      next.push(changed ? await engine.resolve(cases[index]!, row) : row);
    }
    results.push(next);
  }
  return results;
};

export const audit = async (args: string[]) => {
  const [reference, candidate, track, mode, ...rest] = args;
  if (!reference || !candidate || rest.length || (mode !== undefined && mode !== "sweep"))
    throw Error("Use compare BASE RUN [MODEL [sweep]]");
  const model =
    track ?? read<Report>(directory(reference) + "/report.json").options.lanes[0]!.model;
  if (model !== "gliner" && model !== "nym") throw Error("Select gliner or nym");
  const a = loadTrack(reference, model);
  const b = loadTrack(candidate, model);
  if (digest(a.meta.identity) !== digest(b.meta.identity) || a.floor !== b.floor)
    throw Error("Incompatible runs");
  if (mode && sourceHash() !== a.meta.identity.source) throw Error("Replay source has changed");
  const cases = corpus(a.meta.identity.suite);
  if (digest(cases) !== a.meta.identity.corpus || cases.length !== a.rows.length)
    throw Error("Corpus has changed");
  const floors = [a.floor];
  if (mode) floors.push(0.3, 0.5, 0.7, 0.85, 0.95, 0.99);
  const left = await sweep(cases, model, a.rows, floors);
  const right = await sweep(cases, model, b.rows, floors);
  const settings = [a, b].map(({ meta }) => ({
    name: meta.name,
    command: meta.command,
    tf32Override: meta.tf32Override,
  }));
  return {
    model,
    settings,
    ...compare(a.rows, b.rows),
    unique: uniqueScores(a.rows, b.rows),
    impact: floors.map((floor, i) => exposure(left[i]!, right[i]!, floor)),
  };
};
