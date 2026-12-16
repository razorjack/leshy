import { mkdir, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { candidates } from "./models.ts";

for (const { repo, revision, weights } of candidates.values()) {
  const directory = ".benchmark/" + repo;
  await mkdir(directory, { recursive: true });
  for (const file of [
    "config.json",
    "tokenizer.json",
    "tokenizer_config.json",
    "onnx/" + weights,
  ]) {
    const url = "https://huggingface.co/" + repo + "/resolve/" + revision + "/" + file;
    console.log(url);
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.statusText);
    await writeFile(directory + "/" + basename(file), new Uint8Array(await response.arrayBuffer()));
  }
}
