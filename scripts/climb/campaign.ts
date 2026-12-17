import { compare, type Summary } from "./score.ts";
import type { Identity } from "./identity.ts";
import type { Model } from "./predict.ts";

export interface Run {
  identity: Identity;
  development: Summary;
  validation?: Summary;
  cache: string;
  elapsedMs: number;
  peakKiB: number;
}
export interface Entry {
  number: number;
  parent: number;
  hypothesis: string;
  time: string;
  status: "running" | "review" | "rejected" | "kept";
  reason?: string;
  run?: Run;
  mode?: "full" | "replay";
}
export interface Campaign {
  model: Model;
  budget: number;
  entries: Entry[];
  closed?: { seed: number; time: string; counts?: Summary["counts"] };
}

export const incumbent = (campaign: Campaign) =>
  [...campaign.entries].reverse().find((entry) => entry.status === "kept")!;
export const latest = (campaign: Campaign) => campaign.entries.at(-1)!;
export const open = (campaign: Campaign) => {
  if (campaign.closed) throw new Error("Campaign is closed");
};

export const begin = (campaign: Campaign, hypothesis: string) => {
  open(campaign);
  const last = latest(campaign);
  if (last.status === "review" || last.status === "running")
    throw new Error("Decide the pending trial first");
  if (last.number >= campaign.budget) throw new Error("Trial budget exhausted");
  if (!hypothesis.trim()) throw new Error("Missing hypothesis");
  const entry: Entry = {
    number: last.number + 1,
    parent: incumbent(campaign).number,
    hypothesis,
    time: new Date().toISOString(),
    status: "running",
  };
  campaign.entries.push(entry);
  return entry;
};

export const assess = (base: Run, next: Run) => {
  if (base.identity.protocol !== next.identity.protocol)
    throw new Error("Evaluation protocol changed");
  const development = compare(base.development, next.development);
  const validation =
    base.validation && next.validation ? compare(base.validation, next.validation) : undefined;
  const eligible =
    development.verdict === "better" && !!validation && validation.verdict !== "reject";
  return { eligible, development, validation };
};

export const decide = (
  campaign: Campaign,
  choice: "keep" | "reject",
  reason: string,
  current: Identity,
) => {
  open(campaign);
  const entry = latest(campaign);
  if (entry.status !== "review" && entry.status !== "running") throw new Error("No pending trial");
  if (!reason.trim()) throw new Error("Missing decision rationale");
  if (choice === "keep") {
    const base = incumbent(campaign).run!;
    if (
      entry.status !== "review" ||
      !entry.run ||
      entry.mode !== "full" ||
      !assess(base, entry.run).eligible
    )
      throw new Error("Trial is not eligible");
    if (entry.run.identity.code !== current.code || current.protocol !== base.identity.protocol)
      throw new Error("Sources changed since evaluation");
  }
  entry.status = choice === "keep" ? "kept" : "rejected";
  entry.reason = reason;
};
