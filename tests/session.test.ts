import { expect, it, vi } from "vite-plus/test";
import { session } from "../src/state/session.svelte.ts";
import { copyAndClear, copyScrubbed, saveScrubbed } from "../src/lib/commands.svelte.ts";
import type { ScrubOutcome } from "../src/worker/client.ts";

const { scan, copy, download } = vi.hoisted(() => ({
  scan: vi.fn<() => Promise<ScrubOutcome>>(),
  copy: vi.fn<() => Promise<boolean>>(),
  download: vi.fn(),
}));
vi.mock("../src/worker/client.ts", () => ({
  ScrubWorker: class {
    warmup() {}
    cancel() {}
    forget() {}
    scrub = scan;
  },
}));
vi.mock("../src/state/clipboard.svelte.ts", () => ({ clipboard: { copy } }));
vi.mock("../src/lib/files.ts", () => ({ download, scrubbedName: () => "scrubbed.txt" }));

const finish = async (warning?: string, leftovers: ScrubOutcome["leftovers"] = []) => {
  scan.mockResolvedValueOnce({ output: "fake", replacements: [], leftovers, warning });
  session.setInput("original", true);
  await Promise.resolve();
};

it("invalidates exports on edits, restore, failure and slow file reads", async () => {
  await finish();
  expect(session.canExport).toBe(true);
  session.setInput("edit");
  copyScrubbed();
  await finish();
  scan.mockRejectedValueOnce(new Error("offline"));
  session.restore("original");
  saveScrubbed();
  await Promise.resolve();
  expect(session.stage).toBe("error");
  copyScrubbed();
  await finish();
  const file = new File([], "Alice.log");
  file.text = () => Promise.resolve("late");
  const opening = session.openFile(file);
  saveScrubbed();
  await finish();
  await opening;
  expect(session.input).toBe("original");
  expect(copy).not.toHaveBeenCalled();
  expect(download).not.toHaveBeenCalled();
});

it("requires review on fallback and protects newer input from clipboard completion", async () => {
  await finish("unavailable");
  expect(session.canExport).toBe(false);
  session.reviewed = true;
  expect(session.canExport).toBe(true);
  session.kept = ["old"];
  copy.mockResolvedValueOnce(true);
  const copying = copyAndClear();
  await finish();
  await copying;
  expect(session.input).toBe("original");
  expect(session.kept).toEqual([]);
  expect(session.reviewed).toBe(false);
});

it("holds exports until leftover values are redacted or reviewed", async () => {
  await finish(undefined, [{ text: "original", reason: "token", count: 1 }]);
  expect(session.canExport).toBe(false);
  session.reviewed = true;
  expect(session.canExport).toBe(true);

  scan.mockResolvedValueOnce({ output: "fake", replacements: [], leftovers: [] });
  session.redact("original");
  expect(session.reviewed).toBe(false);
  await Promise.resolve();
  expect(session.canExport).toBe(true);
});
