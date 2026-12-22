import { compare, digest } from "../climb/score.ts";
import type { Case } from "../climb/data.ts";
import type { Pair } from "../race/cache.ts";
import { evaluate } from "../race/evaluate.ts";
import { grid, parameters, tracks, type Track, type Parameters } from "../race/pipeline.ts";
import { storage } from "../race/storage.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { loadTrack } from "./audit.ts";
import { corpus } from "./corpus.ts";
import { plan } from "./plan.ts";

type Metadata = ReturnType<typeof loadTrack>["meta"];
type Recipe = Pick<Metadata, "options" | "tf32Override">;

export const checkBackends = (cpu: Recipe, gpu: Recipe) => {
  if (
    cpu.options.backend !== "cpu" ||
    cpu.options.lanes.some((lane) => lane.device !== "cpu" || lane.batch !== 1)
  )
    throw Error("Reference must use CPU batch one");
  if (gpu.options.backend !== "strict" || gpu.tf32Override !== "0")
    throw Error("Use strict CUDA with TF32 disabled");
  const model = gpu.options.variant;
  if ((model !== "nym" && model !== "pair") || model !== cpu.options.variant)
    throw Error("Use two Nym runs or two paired runs");
  return model;
};

const paired = (name: string) => {
  const { meta, rows } = loadTrack(name, "nym");
  const { identity, command, options } = meta;
  if (
    digest(plan(command, meta.hardware.available)) !== digest(options) ||
    identity.suite !== options.suite ||
    identity.node !== process.version ||
    identity.ort !== hardware().ort ||
    identity.source !== sourceHash()
  )
    throw Error("Replay settings, runtime or source changed");
  const gliner = options.variant === "pair" ? loadTrack(name, "gliner").rows : undefined;
  const pairs: Pair[] = rows.map((row, i) => ({
    nym: { spans: row.spans, ms: row.ms },
    gliner: { spans: gliner?.[i]?.spans ?? null, ms: gliner?.[i]?.ms ?? 0 },
  }));
  return { meta, pairs };
};

export const replayTrack = async (
  data: { cases: Case[]; cpu: Pair[]; gpu: Pair[] },
  track: Track,
  overrides: Parameters,
) => {
  const candidate = await storage("").candidate(track);
  const settings = parameters(candidate, overrides);
  const score = async (pairs: Pair[]) => {
    const { result } = await evaluate(
      data.cases,
      pairs,
      candidate.build({ ...settings }),
      () => {},
    );
    if (result.counts.errors || result.counts.violations)
      throw Error("Invalid " + track + " replay");
    const { counts, calls, outputHash } = result;
    return { summary: { counts, calls, outputHash }, result };
  };
  const left = await score(data.cpu);
  const right = await score(data.gpu);
  return {
    track,
    settings,
    match: digest(left.summary) === digest(right.summary),
    cpu: left.summary,
    gpu: right.summary,
    changes: compare(left.result, right.result),
  };
};

export const verify = async ([base, run, track, ...axes]: string[]) => {
  if (!base || !run) throw Error("Use verify CPU_RUN STRICT_RUN [TRACK [key=value ...]]");
  const cpu = paired(base);
  const gpu = paired(run);
  const variant = checkBackends(cpu.meta, gpu.meta);
  const { identity } = cpu.meta;
  const cases = corpus(identity.suite);
  if (digest(identity) !== digest(gpu.meta.identity) || digest(cases) !== identity.corpus)
    throw Error("Incompatible runs or corpus");
  const available: readonly Track[] = variant === "pair" ? tracks : ["nym"];
  const selected = available.filter((value) => track === undefined || value === track);
  if (!selected.length) throw Error("Select an available track");
  const settings = axes.length ? grid(axes, 1)[0]! : {};
  const data = { cases, cpu: cpu.pairs, gpu: gpu.pairs };
  const results = [];
  for (const id of selected) results.push(await replayTrack(data, id, settings));
  return { base, run, identity, match: results.every((r) => r.match), results };
};
