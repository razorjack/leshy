import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { digest } from "./climb/score.ts";
import { adapters, sourceHash } from "./worker/plan.ts";

const git = (...args: string[]) => execFileSync("git", args, { maxBuffer: 8 * 1024 * 1024 });
const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");

// Export only committed research inputs. Large or dependency-changing updates
// need a synchronized checkout before the remote worker can run.
const pack = (base: string) => {
  if (!/^[a-f0-9]{40}$/.test(base)) throw Error("Use the worker's full Git revision");
  const paths = [
    "package.json",
    "package-lock.json",
    "leshy.config.ts",
    "src/core",
    "scripts/benchmark",
    "scripts/climb",
    "scripts/cuda",
    "scripts/race",
    "scripts/spike",
    "scripts/worker",
    "scripts/record-timing.ts",
    "scripts/worker-exchange.ts",
    "tests/fixtures",
    "tests/cuda-research.test.ts",
    "tests/race.test.ts",
    "tests/research-worker.test.ts",
    "docs/evaluation/v1/runtime.csv",
    "docs/evaluation/v1/models.sha256",
  ];
  if (git("status", "--porcelain", "--", ...paths).length)
    throw Error("Commit the worker sources first");
  if (git("diff", "--name-only", base, "HEAD", "--", "package-lock.json", ".node-version").length)
    throw Error("Sync dependencies and Node version before transferring a patch");
  const revision = git("rev-parse", "HEAD").toString().trim();
  const patch = git("diff", "--binary", "--no-ext-diff", base, revision, "--", ...paths);
  return {
    base,
    revision,
    source: sourceHash(),
    paths: git("diff", "--name-only", base, revision, "--", ...paths)
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean),
    sha256: sha(patch),
    gzipBase64: gzipSync(patch).toString("base64"),
  };
};

interface Sample {
  id: string;
  ranges: string;
  scores: string;
  outputs: string;
  alone: unknown;
  pipeline: unknown;
}
interface Pilot {
  predictions: string;
  models: { track: string; ranges: string; output: string; counts: unknown }[];
}
interface Report {
  meta: {
    name: string;
    source: string;
    suite: string;
    corpus: string;
    weights: string;
    size: number;
    host: { cpu: string; node: string; ort: string };
  };
  qualityHash: string;
  quality: Sample[] | Pilot;
}

const validate = (report: Report) => {
  if (digest(report.quality) !== report.qualityHash) throw Error("Invalid aggregate digest");
  if (!["pilot", "screen", "regression"].includes(report.meta.suite))
    throw Error("Unknown aggregate suite");
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(report.meta.name)) throw Error("Invalid report name");
  const pilot = report.meta.suite === "pilot";
  const names = Array.isArray(report.quality)
    ? report.quality.map((m) => m.id)
    : report.quality.models.map((m) => m.track);
  const expected = pilot ? ["gliner", "nym"] : adapters;
  if (digest(names) !== digest(expected)) throw Error("Unexpected or incomplete model list");
};

const comparable = (report: Report) => {
  validate(report);
  const { source, suite, corpus, weights, size, host } = report.meta;
  return digest([source, suite, corpus, weights, size, host.node, host.ort]);
};

const models = (quality: Report["quality"]) =>
  Array.isArray(quality)
    ? quality
    : quality.models.map((m) => ({
        id: m.track,
        ranges: m.ranges,
        outputs: m.output,
        scores: null,
        alone: null,
        pipeline: m.counts,
      }));

const compare = (local: Report, other: Report) => {
  if (comparable(local) !== comparable(other))
    throw Error("Different workload or runtime versions");
  const reference = models(local.quality);
  const differences = models(other.quality).flatMap((model, i) => {
    const prior = reference[i]!;
    const changed = (["scores", "ranges", "outputs", "alone", "pipeline"] as const).filter(
      (k) => digest(model[k]) !== digest(prior[k]),
    );
    return changed.length ? [{ model: model.id, changed }] : [];
  });
  return {
    name: other.meta.name,
    cpu: other.meta.host.cpu,
    identical: local.qualityHash === other.qualityHash,
    differences,
  };
};

const receive = (file: string, name: string) => {
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(name)) throw Error("Invalid transfer name");
  const body = readFileSync(file, "utf8").trim();
  const match = /^LESHY_AGGREGATES_V1=([a-f0-9]{64})\.([a-zA-Z0-9+/=]+)$/.exec(body);
  if (!match) throw Error("Expected an aggregate envelope");
  const bytes = Buffer.from(match[2]!, "base64");
  if (sha(bytes) !== match[1]) throw Error("Corrupt transfer");
  const reports = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 1024 * 1024 }).toString("utf8"),
  ) as Report[];
  if (!Array.isArray(reports) || !reports.length) throw Error("Missing worker reports");
  for (const report of reports) validate(report);
  if (new Set(reports.map((r) => r.meta.name)).size !== reports.length)
    throw Error("Duplicate reports");
  mkdirSync(".benchmark/received", { recursive: true });
  const dir = ".benchmark/received/" + name;
  mkdirSync(dir);
  for (const report of reports) {
    const path = dir + "/" + report.meta.name + ".json";
    writeFileSync(path, JSON.stringify(report, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(path);
  }
};

const [command, first, ...others] = process.argv.slice(2);
const read = (file: string) => JSON.parse(readFileSync(file, "utf8")) as Report;
if (first && command === "pack" && !others.length) console.log(JSON.stringify(pack(first)));
else if (first && command === "receive" && others.length === 1) receive(first, others[0]!);
else if (first && command === "compare" && others.length) {
  const local = read(first);
  console.log(
    JSON.stringify(
      others.map((file) => compare(local, read(file))),
      null,
      2,
    ),
  );
} else if (first && command === "return") {
  const reports = [first, ...others].map(read);
  for (const report of reports) validate(report);
  const data = gzipSync(JSON.stringify(reports));
  console.log("LESHY_AGGREGATES_V1=" + sha(data) + "." + data.toString("base64"));
} else
  throw Error("Use pack BASE, compare REFERENCE REPORT... return REPORT... or receive FILE NAME");
