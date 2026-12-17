import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  readFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { basename } from "node:path";
import { pipeline } from "node:stream/promises";
import { backends, directory, type Backend } from "./models.ts";

const hashes = new Map(
  readFileSync("docs/evaluation/v1/models.sha256", "utf8")
    .trim()
    .split("\n")
    .map((line) => [line.slice(66), line.slice(0, 64)]),
);
const verify = async (file: string, expected: string) => {
  const digest = createHash("sha256");
  await pipeline(createReadStream(file), digest);
  if (digest.digest("hex") !== expected) throw new Error("Checksum mismatch: " + file);
};

for (const id of Object.keys(backends) as Backend[]) {
  const { repo, revision, files } = backends[id];
  const dir = directory(id);
  mkdirSync(dir, { recursive: true });
  for (const path of files) {
    const file = dir + "/" + basename(path);
    const expected = hashes.get(file);
    if (!expected) throw new Error("Missing hash: " + file);
    if (existsSync(file)) {
      await verify(file, expected);
      continue;
    }
    console.log(file);
    const url = "https://huggingface.co/" + repo + "/resolve/" + revision + "/" + path;
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(url + " " + response.status);
    await pipeline(response.body, createWriteStream(file + ".part"));
    await verify(file + ".part", expected);
    renameSync(file + ".part", file);
  }
}
