/// <reference types="node" />
import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import config from "../leshy.config.ts";
import { models, DEFAULT_MODEL } from "../src/core/detect/semantic/models.ts";

// Downloads model weights into public/models/ (gitignored). This is the ONLY
// place Leshy talks to a third party, and it happens on a developer machine —
// the app itself serves and fetches models same-origin.
//
// Usage: npm run models:fetch [-- <model-id>]

const checkOnly = process.argv[2] === "--check";
if (checkOnly && config.semantic?.enabled === false) process.exit(0);

const requestedModel = checkOnly ? undefined : process.argv[2];
const modelId = requestedModel ?? config.semantic?.model ?? DEFAULT_MODEL;
const model = models[modelId];
if (!model) {
  console.error(`unknown model '${modelId}' — known: ${Object.keys(models).join(", ")}`);
  process.exit(1);
}

const destinationDirectory = path.join("public", "models", model.id);
if (!checkOnly) mkdirSync(destinationDirectory, { recursive: true });

const sha256 = async (file: string): Promise<string> => {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
};

const download = async (url: string, destination: string, expected: string): Promise<void> => {
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`);
  }
  // An interrupted or altered download must never pass the next build's check.
  const partial = `${destination}.part`;
  try {
    const body = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
    await pipeline(body, createWriteStream(partial));
    const actual = await sha256(partial);
    if (actual !== expected) {
      throw new Error(`Checksum mismatch for ${url}: expected ${expected}, got ${actual}`);
    }
    renameSync(partial, destination);
  } finally {
    rmSync(partial, { force: true });
  }
};

for (const { path: remotePath, sha256: expected } of model.source.files) {
  const destination = path.join(destinationDirectory, path.basename(remotePath));
  const present = statSync(destination, { throwIfNoEntry: false })?.isFile() ?? false;
  if (present && (await sha256(destination)) === expected) {
    console.log(`have  ${destination}`);
    continue;
  }
  if (checkOnly) {
    const problem = present ? "does not match its pinned checksum" : "is missing";
    console.error(
      `${destination} ${problem}. Run npm run models:fetch before building the desktop app.`,
    );
    process.exit(1);
  }
  const url = `https://huggingface.co/${model.source.repo}/resolve/${model.source.revision}/${remotePath}`;
  console.log(`fetch ${url}`);
  await download(url, destination, expected);
  console.log(`wrote ${destination} (${(statSync(destination).size / 1e6).toFixed(1)} MB)`);
}
