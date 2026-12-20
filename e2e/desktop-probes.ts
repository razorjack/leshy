import { cpSync, mkdtempDisposableSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, type Page } from "@playwright/test";
import type { WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";

const study = process.argv[2];
if (!study || !/^[a-z0-9-]+$/.test(study)) throw Error("Provide a study name");
const root = resolve(".benchmark", study, "desktop");
const gliner = readdirSync(join(root, "dist/assets")).filter((file) =>
  /^detect\.worker-.*\.js$/.test(file),
);
if (gliner.length !== 1) throw Error("Expected one desktop worker");

type Reply = WorkerResponse & { windows?: { hits: number; misses: number } };

const exercise = (page: Page, file: string) =>
  page.evaluate(async (file) => {
    const worker = new Worker("assets/" + file, { type: "module" });
    const outcomes: number[] = [];
    let id = 0;
    const post = (message: WorkerRequest) => worker.postMessage(message);
    const check = (condition: boolean, label: string) => {
      if (!condition) throw Error(file + " failed " + label);
    };
    const nym = file.includes("nym");
    const input = "Please forward the report to Carol Johnson.";
    type Overrides = Extract<WorkerRequest, { kind: "scrub" }>["overrides"];
    const send = (text: string, overrides?: Overrides, interrupt?: "forget" | "replace") =>
      new Promise<Extract<Reply, { kind: "result" }>>((resolve, reject) => {
        const target = ++id;
        let interrupted = false;
        const timeout = setTimeout(() => reject(Error("Timeout " + target)), 90000);
        worker.onerror = (error) => reject(Error(error.message));
        worker.onmessage = ({ data }: MessageEvent<Reply>) => {
          if (data.kind === "progress") {
            if (interrupt && data.id === target && data.fraction !== undefined && !interrupted) {
              interrupted = true;
              if (interrupt === "forget") post({ id: ++id, kind: "forget" });
              else post({ id: ++id, kind: "scrub", input: text });
              post({ id: ++id, kind: "scrub", input });
            }
            return;
          }
          clearTimeout(timeout);
          if (
            data.kind !== "result" ||
            data.warning ||
            data.id !== id ||
            (interrupt && !interrupted)
          ) {
            reject(Error("Unexpected reply " + data.id + " " + data.kind + " for " + id));
            return;
          }
          outcomes.push(data.id);
          resolve(data);
        };
        post({ id: target, kind: "scrub", input: text, overrides });
      });
    try {
      const original = await send(input);
      check(!original.result.output.includes("Carol Johnson"), "inference");
      const again = await send(input);
      check(again.result.output === original.result.output, "repeat");
      if (nym) check(!!again.windows?.hits, "cache reuse");
      check((await send(input, { keep: ["Carol Johnson"] })).result.output === input, "keep");
      check(
        (await send(input, { salt: "probe" })).result.output !== original.result.output,
        "salt",
      );
      check(
        original.result.replacements.some((r) => r.detector === "person"),
        "person",
      );
      const remaining = (await send(input, { disable: ["person"] })).result.replacements.map(
        (r) => r.detector,
      );
      check(!remaining.includes("person"), "disable person");
      const off = await send(input, { disable: ["person", "org", "address"] });
      check(off.result.output === input, "disable semantic labels");
      const rules = await send(input, { semanticEnabled: false });
      check(rules.result.output === input && !rules.windows, "rules-only mode");
      const forced = await send("sample=ABCD5678\nmarker", {
        rules: [
          {
            id: "sample-id",
            label: "Sample",
            pattern: "ABCD[0-9]{4}",
            type: "identifier",
            enabled: true,
          },
        ],
        redact: ["marker"],
        semanticEnabled: false,
      });
      check(!/ABCD5678|marker/.test(forced.result.output), "custom and manual");
      const long =
        "cache entry waiting for task\n".repeat(4) +
        Array.from({ length: 200 }, (_, i) => "artifact " + i + " pending part " + (i + 2)).join(
          "\n",
        );
      for (const action of ["replace", "forget"] as const) {
        const current = await send(long, undefined, action);
        check(current.result.output === original.result.output, action);
        if (nym && action === "forget") check(current.windows?.hits === 0, "clear");
      }
      post({ id: ++id, kind: "forget" });
      const clean = await send(input);
      if (nym) check(clean.windows?.hits === 0, "cold cache after forget");
      return { file, outcomes, remaining };
    } finally {
      worker.terminate();
    }
  }, file);

// Use a new disposable build with no Nym files, then restore the assets
// while the same worker is alive to test a real load failure and retry.
const temporary = mkdtempDisposableSync(join(tmpdir(), "leshy-probes-"));
try {
  const appRoot = join(temporary.path, "app");
  const assets = join(root, "dist/models/nym-small");
  for (const entry of ["dist", "electron/out", "package.json"]) {
    cpSync(join(root, entry), join(appRoot, entry), {
      recursive: true,
      filter: (path) => path !== assets,
    });
  }
  const app = await _electron.launch({
    args: [
      appRoot,
      "--user-data-dir=" + join(temporary.path, "profile"),
      "--use-mock-keychain",
      "--allow-pre-commit-input",
    ],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow({ timeout: 30000 });
    await page.waitForURL("app://leshy/");
    const worker = await page.evaluateHandle(
      () => new Worker("assets/nym.worker.js", { type: "module" }),
    );
    const retry = (id: number) =>
      page.evaluate(
        async ({ worker, id }) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(Error("No fallback response")), 60000);
            worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
              if (data.kind === "progress") return;
              clearTimeout(timer);
              if (
                data.kind !== "result" ||
                Boolean(data.warning) !== (id === 1) ||
                data.result.output.includes("test@example.test") ||
                (id === 2 && data.result.output.includes("Carol Johnson"))
              )
                reject(Error("Incorrect fallback or retry"));
              else resolve({ id, warning: !!data.warning });
            };
            worker.postMessage({
              id,
              kind: "scrub",
              input: "Please forward the report to Carol Johnson.\nemail=test@example.test",
            } satisfies WorkerRequest);
          }),
        { worker, id },
      );
    console.log(await retry(1));
    cpSync(assets, join(appRoot, "dist/models/nym-small"), { recursive: true });
    console.log(await retry(2));
    await worker.evaluate((instance) => instance.terminate());
    for (const file of [gliner[0]!, "nym.worker.js?cache"]) console.log(await exercise(page, file));
  } finally {
    await app.close();
  }
} finally {
  temporary.remove();
}
