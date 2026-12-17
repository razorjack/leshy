import { developmentCases, type Case } from "./data.ts";
import { validationCases } from "./validation.ts";
import { evaluate, replay, type Cache } from "./evaluate.ts";
import { predictor, type Model } from "./predict.ts";
import { identity, verifyWeights, type Identity } from "./identity.ts";
import {
  assess,
  incumbent,
  latest,
  begin,
  open,
  type Run,
  type Campaign,
  type Entry,
} from "./campaign.ts";
import { compare, digest, type Report } from "./score.ts";

type View = Omit<Report, "issues">;
const summary = ({ counts, risks }: Report): View => ({ counts, risks });
const corpusKey = (run: Run, cases: Case[]) => digest([run.identity.inference, cases, run.cache]);
export interface Store {
  save: (campaign: Campaign) => void;
  readCache: (key: string) => Cache;
  writeCache: (key: string, cache: Cache) => void;
  details: (index: number, issues: Report["issues"]) => void;
}

const unchanged = (model: Model, version: Identity) => {
  const current = identity(model);
  if (version.protocol !== current.protocol || version.code !== current.code)
    throw new Error("Sources changed during evaluation");
};

const full = async (model: Model, version: Identity, cases: Case[], baseline?: Run) => {
  await verifyWeights(model);
  const start = performance.now();
  const infer = await predictor(model);
  const dev = await evaluate(cases, model, infer);
  const development = summary(dev.summary);
  const run: Run = {
    identity: version,
    development,
    cache: digest(dev.predictions),
    elapsedMs: 0,
    peakKiB: 0,
  };
  if (!baseline || compare(baseline.development, development).verdict === "better") {
    const validation = await evaluate(validationCases(), model, infer);
    run.validation = summary(validation.summary);
  }
  run.elapsedMs = Math.round(performance.now() - start);
  run.peakKiB = process.resourceUsage().maxRSS;
  unchanged(model, version);
  return { dev, run };
};

export const start = async (store: Store, model: Model, budget: number) => {
  if (!Number.isSafeInteger(budget) || budget < 1)
    throw new Error("Budget must be a positive integer");
  const version = identity(model);
  const cases = developmentCases();
  const { dev, run } = await full(model, version, cases);
  store.writeCache(corpusKey(run, cases), dev.predictions);
  store.details(0, dev.details());
  const baseline: Entry = {
    number: 0,
    parent: 0,
    status: "kept",
    hypothesis: "Baseline",
    time: new Date().toISOString(),
    mode: "full",
    run,
  };
  const campaign: Campaign = { model, budget, entries: [baseline] };
  store.save(campaign);
  return campaign;
};

const screen = async (store: Store, campaign: Campaign, version: Identity, cases: Case[]) => {
  const base = incumbent(campaign).run!;
  const { model } = campaign;
  const cached = replay(store.readCache(corpusKey(base, cases)), base.cache);
  const dev = await evaluate(cases, model, cached);
  unchanged(model, version);
  const run: Run = {
    identity: version,
    development: summary(dev.summary),
    cache: base.cache,
    elapsedMs: dev.elapsedMs,
    peakKiB: process.resourceUsage().maxRSS,
  };
  return { dev, run };
};

export const trial = async (
  store: Store,
  campaign: Campaign,
  hypothesis: string,
  force: boolean,
) => {
  const { model } = campaign;
  const base = incumbent(campaign).run!;
  const version = identity(model);
  if (base.identity.protocol !== version.protocol)
    throw new Error("Protected files or runtime changed");
  if (base.identity.code === version.code) throw new Error("No candidate changes");
  const entry = begin(campaign, hypothesis);
  store.save(campaign);
  const cases = developmentCases();
  if (!force && version.inference === base.identity.inference) {
    const { dev, run } = await screen(store, campaign, version, cases);
    if (compare(base.development, run.development).verdict !== "better") {
      store.details(entry.number, dev.details());
      entry.run = run;
      entry.mode = "replay";
      entry.status = "rejected";
      entry.reason = "No development improvement in replay";
      store.save(campaign);
      return;
    }
  }
  const { dev, run } = await full(model, version, cases, base);
  store.details(entry.number, dev.details());
  entry.run = run;
  entry.mode = "full";
  if (assess(base, run).eligible) {
    store.writeCache(corpusKey(run, cases), dev.predictions);
    entry.status = "review";
  } else {
    entry.status = "rejected";
    entry.reason = "Full evaluation failed acceptance criteria";
  }
  store.save(campaign);
};

export const finish = async (store: Store, campaign: Campaign, seed: number) => {
  open(campaign);
  const last = latest(campaign);
  if (last.status === "review" || last.status === "running")
    throw new Error("Decide the pending trial first");
  const version = incumbent(campaign).run!.identity;
  unchanged(campaign.model, version);
  await verifyWeights(campaign.model);
  const infer = await predictor(campaign.model);
  campaign.closed = { seed, time: new Date().toISOString() };
  store.save(campaign);
  const { finalCases } = await import("./holdout.ts");
  const result = await evaluate(finalCases(seed), campaign.model, infer);
  unchanged(campaign.model, version);
  campaign.closed.counts = result.summary.counts;
  store.save(campaign);
};

export const smoke = async (model: Model) => {
  await verifyWeights(model);
  const examples = developmentCases()
    .filter((row) => row.format === "chat")
    .slice(0, 4);
  const live = await evaluate(examples, model, await predictor(model));
  const cached = await evaluate(
    examples,
    model,
    JSON.parse(JSON.stringify(live.predictions)) as Cache,
  );
  if (
    live.summary.counts.errors ||
    live.summary.counts.violations ||
    digest(live.summary) !== digest(cached.summary)
  )
    throw new Error("Smoke check failed");
  return { model, documents: examples.length, parity: true };
};
