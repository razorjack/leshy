import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";

const exchange = resolve("scripts/worker-exchange.ts");
it("round-trips aggregate reports and rejects corrupt, mixed or incomplete comparisons", () => {
  const temp = mkdtempDisposableSync(join(tmpdir(), "leshy-exchange-"));
  const run = (...args: string[]) =>
    execFileSync(process.execPath, [exchange, ...args], {
      cwd: temp.path,
      encoding: "utf8",
      stdio: "pipe",
    });
  const put = (name: string, text: string) => writeFileSync(join(temp.path, name), text);
  try {
    const meta = {
      name: "sample",
      suite: "pilot",
      source: "source",
      corpus: "cases",
      weights: "weights",
      size: 1,
      host: { cpu: "fixture", node: "24", ort: "1" },
    };
    const quality = {
      predictions: "scores",
      models: ["gliner", "nym"].map((track) => ({
        track,
        output: "output",
        ranges: "ranges",
        counts: { documents: 1 },
      })),
    };
    const report = { meta, quality, qualityHash: digest(quality) };
    put("base.json", JSON.stringify(report));
    const envelope = run("return", "base.json");
    put("envelope", envelope);
    run("receive", "envelope", "trial");
    const path = ".benchmark/received/trial/sample.json";
    expect(JSON.parse(readFileSync(join(temp.path, path), "utf8"))).toEqual(report);
    expect(JSON.parse(run("compare", "base.json", path))[0].identical).toBe(true);
    put("corrupt", envelope.replace(/\.[A-Za-z0-9]/, ".X"));
    expect(() => run("receive", "corrupt", "bad")).toThrow(/Corrupt transfer/);
    put("other.json", JSON.stringify({ ...report, meta: { ...meta, corpus: "changed" } }));
    expect(() => run("compare", "base.json", "other.json")).toThrow(/Different workload/);
    quality.models.pop();
    put("missing.json", JSON.stringify({ ...report, qualityHash: digest(quality) }));
    expect(() => run("return", "missing.json")).toThrow(/incomplete model list/);
  } finally {
    temp.remove();
  }
}, 15000);
