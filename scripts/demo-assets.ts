import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { gzipSync } from "node:zlib";
import { candidates } from "./benchmark/models.ts";

const output = "website/public/demo";
const model = candidates.get("pii-small")!;
const cache = ".benchmark/" + model.repo;
const checksums = await readFile("docs/evaluation/models.sha256", "utf8");
await mkdir(cache, { recursive: true });

const modelFile = async (file: string) => {
  const path = cache + "/" + basename(file);
  let bytes: Uint8Array;
  let downloaded = false;
  try {
    bytes = await readFile(path);
  } catch {
    const url = "https://huggingface.co/" + model.repo + "/resolve/" + model.revision + "/" + file;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not fetch " + file);
    bytes = new Uint8Array(await response.arrayBuffer());
    downloaded = true;
  }
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (!checksums.split("\n").includes(hash + "  " + path))
    throw new Error("Checksum mismatch for " + path);
  if (downloaded) await writeFile(path, bytes);
  return bytes;
};

// Pages may serve binary files uncompressed. The worker inflates these itself.
const files = {
  weights: "onnx/" + model.weights,
  tokenizer: "tokenizer.json",
  tokenizer_config: "tokenizer_config.json",
  config: "config.json",
};
for (const [name, file] of Object.entries(files)) {
  await writeFile(output + "/" + name + ".bin", gzipSync(await modelFile(file)));
}
const assets = output + "/assets/";
const wasm = (await readdir(assets)).filter((file) => file.endsWith(".wasm"));
if (wasm.length !== 1) throw new Error("Expected one ONNX runtime in the demo");
const runtime = assets + wasm[0];
await writeFile(output + "/runtime.bin", gzipSync(await readFile(runtime)));
await unlink(runtime);
await copyFile("public/archivo-OFL.txt", output + "/archivo-OFL.txt");
