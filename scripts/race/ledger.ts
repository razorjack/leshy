import { compare, digest, type Counts } from "../climb/score.ts";
import { tracks, type Parameters, type Track } from "./pipeline.ts";
import type { Result } from "./evaluate.ts";

export interface Session {
  start: number;
  stopSearch: number;
  deadline: number;
  budget: number;
  used: number;
}
export interface Entry {
  id: number;
  parent: number;
  track: Track;
  source: string;
  settings: Parameters;
  hypothesis: string;
  started: number;
  status: "running" | "rejected" | "review" | "selected" | "baseline";
  reason?: string;
  eligible?: boolean;
  development?: Result;
  validation?: Result;
}
export interface Ledger {
  protocol: string;
  revision: string;
  cache: string;
  predictions: string;
  preparation?: { workers: number; threads: number; source: string; corpus: string };
  sessions: Session[];
  entries: Entry[];
  verified?: number;
  closed?: { time: number; seed: number; results?: Partial<Record<Track, Counts>> };
}

export const session = (
  minutes: number,
  reserve: number,
  budget: number,
  start = Date.now(),
): Session => {
  if (
    ![minutes, reserve, budget].every((n) => Number.isSafeInteger(n) && n > 0) ||
    reserve >= minutes ||
    minutes > 1440
  )
    throw new Error("Use positive integer limits, with reserve < minutes <= 1440");
  const deadline = start + minutes * 60000;
  return { start, deadline, stopSearch: deadline - reserve * 60000, budget, used: 0 };
};

export const open = (ledger: Ledger) => {
  if (ledger.closed) throw new Error("Campaign is closed");
};

export const checkTime = (ledger: Ledger, phase: "search" | "verify", now = Date.now()) => {
  open(ledger);
  const current = ledger.sessions.at(-1);
  if (!current || now < current.start || now >= current.deadline)
    throw new Error("No active session");
  if (phase === "search" && now >= current.stopSearch)
    throw new Error("Verification reserve started");
  return current;
};
export const pending = (ledger: Ledger) =>
  ledger.entries.filter((e) => e.status === "running" || e.status === "review");
export const settled = (ledger: Ledger) => {
  open(ledger);
  if (pending(ledger).length) throw new Error("Resolve pending trials first");
};
export const leader = (ledger: Ledger, track: Track) => {
  const best = [...ledger.entries]
    .reverse()
    .find((e) => e.track === track && (e.status === "baseline" || e.status === "selected"));
  if (!best) throw new Error("No baseline for " + track);
  return best;
};
export const leaders = (ledger: Ledger) => tracks.map((track) => leader(ledger, track));

type Proposal = Pick<Entry, "track" | "source" | "settings" | "hypothesis">;
export const reserveTrial = (ledger: Ledger, proposal: Proposal) => {
  const current = checkTime(ledger, "search");
  if (current.used >= current.budget) throw new Error("Trial budget exhausted");
  if (!proposal.hypothesis.trim()) throw new Error("Missing hypothesis");
  const parent = leader(ledger, proposal.track).id;
  const entry: Entry = {
    ...proposal,
    id: ledger.entries.length,
    parent,
    started: Date.now(),
    status: "running",
  };
  current.used++;
  ledger.entries.push(entry);
  return entry;
};

export const assess = (base: Entry, entry: Entry) => {
  const development = compare(base.development!, entry.development!);
  if (development.verdict !== "better") return "Development " + development.verdict;
  if (!entry.validation) return "Missing validation";
  if (compare(base.validation!, entry.validation).verdict === "reject")
    return "Validation regression";
};

export const decide = (
  ledger: Ledger,
  entry: Entry,
  decision: "select" | "reject",
  reason: string,
) => {
  open(ledger);
  if (!reason.trim() || !pending(ledger).includes(entry))
    throw new Error("Expected a pending trial and reason");
  if (decision === "select") {
    checkTime(ledger, "verify");
    const base = leader(ledger, entry.track);
    if (entry.status !== "review" || entry.parent !== base.id || assess(base, entry))
      throw new Error("Ineligible trial");
    entry.status = "selected";
    delete ledger.verified;
    for (const other of pending(ledger)) {
      if (other.track === entry.track && other.parent === entry.parent) {
        other.status = "rejected";
        other.reason = "Selected sibling " + entry.id;
      }
    }
  } else entry.status = "rejected";
  entry.reason = reason;
};

export const seal = (ledger: Ledger, seed: number) => {
  settled(ledger);
  if (!ledger.verified) throw new Error("Verify all leaders before final evaluation");
  ledger.closed = { time: Date.now(), seed };
};

export const signature = (result: Result) =>
  digest([result.counts, result.risks, result.calls, result.outputHash]);

const objectives = (entry: Entry) => {
  const { counts, inferenceMs } = entry.development!;
  return [
    counts.errors,
    counts.violations,
    counts.whole,
    counts.identifying,
    counts.unsafeDocuments,
    counts.falseAlarms,
    counts.excess,
    inferenceMs,
  ];
};
export const frontier = (entries: Entry[]) => {
  const eligible = entries.filter((entry) => entry.status === "baseline" || entry.eligible);
  return eligible.filter((entry) => {
    const point = objectives(entry);
    return !eligible.some((other) => {
      const rival = objectives(other);
      return rival.every((n, i) => n <= point[i]!) && rival.some((n, i) => n < point[i]!);
    });
  });
};
