import type { Leftover, Replacement } from "../core/types.ts";
import { ScrubWorker } from "../worker/client.ts";
import type { ScrubOverrides } from "../worker/protocol.ts";

export type SessionStage = "idle" | "loading-model" | "working" | "done" | "error";

const DEBOUNCE_MS = 150;

/**
 * Owns the ScrubWorker lifecycle. The worker (and its ~180 MB model) is created
 * lazily on the first real input and warmed up immediately. Typing is debounced;
 * a paste scrubs immediately. Every scrub supersedes the previous one (the
 * client cancels it and the worker coalesces to the latest), so a burst of input
 * yields exactly one final result and never overlaps inference.
 */
class Session {
  input = $state("");
  output = $state("");
  replacements = $state<Replacement[]>([]);
  /** Suspicious values still in the output, for the user to judge. */
  leftovers = $state<Leftover[]>([]);
  /**
   * The input `output` and `replacements` were produced from. While it differs
   * from `input` the source ranges no longer index what the user sees.
   */
  scrubbedFrom = $state("");
  stage = $state<SessionStage>("idle");
  /** Share of the text the model has read in the current scan, from 0 to 1. */
  progress = $state(0);
  error = $state<string | undefined>(undefined);
  /** The last result was produced without the model (it failed to load). */
  warning = $state<string | undefined>(undefined);
  /** Values the user clicked to leave verbatim. Session-only, never stored. */
  kept = $state<string[]>([]);
  private selections: string[] = [];
  /** Name of the file the input came from, when it was opened rather than pasted. */
  fileName = $state<string | undefined>(undefined);

  private overrides: ScrubOverrides = {};
  private worker: ScrubWorker | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  revision = 0;
  reviewed = $state(false);
  rulesOnly = $state(false);

  get needsReview(): boolean {
    return this.warning !== undefined || this.leftovers.length > 0;
  }

  get canExport(): boolean {
    return (
      this.stage === "done" &&
      this.output !== "" &&
      this.input === this.scrubbedFrom &&
      (!this.needsReview || this.reviewed)
    );
  }

  private invalidate(): void {
    this.revision++;
    clearTimeout(this.timer);
    this.reviewed = false;
    this.worker?.cancel();
    this.output = "";
    this.replacements = [];
    this.leftovers = [];
    this.scrubbedFrom = "";
    this.stage = "idle";
    this.progress = 0;
    this.error = undefined;
    this.warning = undefined;
  }

  private ensureWorker(): ScrubWorker {
    if (!this.worker) {
      this.worker = new ScrubWorker();
      // A progress message only matters while a run is in flight; a stale one
      // must not revive the indicator after the input was cleared.
      this.worker.onStage = (stage, fraction = 0) => {
        this.progress = fraction;
        if (this.stage === "working" || this.stage === "loading-model") {
          this.stage = stage === "loading-model" ? "loading-model" : "working";
        }
      };
      this.worker.warmup();
    }
    return this.worker;
  }

  /** Called from the input surface. Typing debounces; a paste runs immediately. */
  setInput(input: string, immediate = false, replace = immediate): void {
    this.invalidate();
    if (replace || !input.trim()) {
      this.kept = [];
      this.selections = [];
      this.fileName = undefined;
    }
    this.input = input;
    if (!input.trim()) {
      this.worker?.forget();
      return;
    }
    this.stage = "working";
    if (immediate) void this.run(input);
    else this.timer = setTimeout(() => void this.run(input), DEBOUNCE_MS);
  }

  async openFile(file: File): Promise<void> {
    this.setInput("");
    const revision = this.revision;
    this.stage = "working";
    try {
      const text = await file.text();
      if (revision !== this.revision) return;
      this.setInput(text, true);
      this.fileName = file.name;
    } catch {
      if (revision !== this.revision) return;
      this.error = "Unable to read the selected file.";
      this.stage = "error";
    }
  }

  /** Settings changes: re-scrub the current input immediately with new overrides. */
  setOverrides(overrides: ScrubOverrides, debounce = false): void {
    // Snapshot first: the settings dialog holds its lists in $state, and a
    // proxy fails structured cloning the moment postMessage tries to send it.
    this.overrides = $state.snapshot(overrides);
    this.rulesOnly = overrides.semanticEnabled === false;
    if (debounce) {
      this.setInput(this.input);
      return;
    }
    if (this.input.trim() !== "") void this.run(this.input);
  }

  redact(selection: string): void {
    if (!selection.trim() || !this.input.includes(selection)) return;
    if (this.selections.includes(selection)) return;
    this.kept = this.kept.filter((text) => !text.includes(selection));
    this.selections.push(selection);
    void this.run(this.input);
  }

  keep(original: string): void {
    this.selections = this.selections.filter((selection) => !original.includes(selection));
    if (this.kept.includes(original)) return;
    this.kept = [...this.kept, original];
    void this.run(this.input);
  }

  restore(original: string): void {
    this.kept = this.kept.filter((keptValue) => keptValue !== original);
    if (this.input.trim() !== "") void this.run(this.input);
  }

  private async run(input: string): Promise<void> {
    this.invalidate();
    const revision = this.revision;
    this.stage = "working";
    try {
      const overrides = {
        ...this.overrides,
        keep: $state.snapshot(this.kept),
        redact: [...this.selections],
      };
      const outcome = await this.ensureWorker().scrub(input, overrides);
      if (revision !== this.revision) return; // superseded by a newer request
      this.output = outcome.output;
      this.replacements = outcome.replacements;
      this.leftovers = outcome.leftovers;
      this.scrubbedFrom = input;
      this.warning = outcome.warning;
      this.stage = "done";
    } catch (error) {
      if (revision !== this.revision) return; // superseded — its rejection is expected
      this.error = error instanceof Error ? error.message : String(error);
      this.stage = "error";
    }
  }
}

export const session = new Session();
