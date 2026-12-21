import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { basename } from "node:path";
import { execFileSync } from "node:child_process";
import { backends, directory, type Backend } from "../benchmark/v1/models.ts";
import { digest } from "./score.ts";
import type { Model } from "./predict.ts";

const manifest = "docs/evaluation/v1/models.sha256";
export const verifyWeights = async (model: Backend | "rules") => {
  if (model === "rules") return;
  const hashes = readFileSync(manifest, "utf8").trim().split("\n");
  for (const file of backends[model].files) {
    const path = directory(model) + "/" + basename(file);
    const hash = createHash("sha256");
    await pipeline(createReadStream(path), hash);
    if (!hashes.includes(hash.digest("hex") + "  " + path))
      throw new Error("Unverified model file " + path);
  }
};

const files = (path: string): string[] => {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => files(path + "/" + name));
};
export const sources = (paths: string[]) =>
  digest(
    paths
      .flatMap(files)
      .map((file) => [file, createHash("sha256").update(readFileSync(file)).digest("hex")]),
  );

const adapter = "scripts/climb/predict.ts";
const policy = "scripts/climb/target.ts";

export const identity = (model: Model) => {
  const protectedFiles = files("scripts/climb").filter(
    (path) => path !== adapter && path !== policy,
  );
  const protocol = digest([
    model,
    process.version,
    process.arch,
    process.platform,
    sources([
      ...protectedFiles,
      "scripts/benchmark",
      "scripts/spike",
      "tests/fixtures",
      "tests/climb.test.ts",
      "tests/climb-runner.test.ts",
      "docs/evaluation",
      "src/core/generate",
      "src/core/detect/semantic/models.ts",
      "package.json",
      "package-lock.json",
      "leshy.config.ts",
    ]),
  ]);
  const inference = digest([
    protocol,
    sources([
      adapter,
      "src/core/config.ts",
      "src/core/detect/semantic",
      "src/core/detect/detectors",
    ]),
  ]);
  const code = sources(["src/core", adapter, policy]);
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  return { protocol, inference, code, head };
};
export type Identity = ReturnType<typeof identity>;
