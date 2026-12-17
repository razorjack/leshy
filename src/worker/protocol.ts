import type { ScrubResult } from "../core/types.ts";
import type { ConfigOverrides } from "../core/config.ts";

/**
 * Worker boundary. Detection (model included) runs in the Web Worker; the UI
 * thread only ever sends raw text and receives results. Custom detectors from
 * leshy.config.ts contain functions, so the config is statically imported BY
 * the worker bundle — only serialisable overrides cross this boundary.
 */

export type ScrubOverrides = ConfigOverrides;

export type WorkerRequest =
  | { id: number; kind: "warmup" }
  /** The input was cleared: drop what the model cache still holds of it. */
  | { id: number; kind: "forget" }
  | { id: number; kind: "scrub"; input: string; overrides?: ScrubOverrides };

export type WorkerStage = "loading-model" | "detecting";

export type WorkerResponse =
  | { id: number; kind: "ready" }
  /** `fraction` is the share of the text the model has read, from 0 to 1. */
  | { id: number; kind: "progress"; stage: WorkerStage; fraction?: number }
  /** `warning` is set when the model could not load and only the rule-based layers ran. */
  | { id: number; kind: "result"; result: ScrubResult; warning?: string }
  | { id: number; kind: "error"; message: string };
