/// <reference types="node" />
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { build } from "vite";
import { backends, directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";

// Only augment a disposable desktop build. Never copy the research model
// to the application's public directory or release output.
const target = process.argv[2];
if (!target || !/^[a-z0-9-]+$/.test(target)) throw Error("Supply a study directory name");
const dist = resolve(".benchmark", target, "desktop/dist");
if (!existsSync(join(dist, "index.html"))) throw Error("Build the study desktop first");
const model = "nym-small";
await verifyWeights(model);
const assets = join(dist, "models", model);
mkdirSync(assets, { recursive: true });
for (const path of backends[model].files) {
  const name = basename(path);
  copyFileSync(join(directory(model), name), join(assets, name));
}
await build({
  configFile: false,
  mode: "desktop",
  publicDir: false,
  build: {
    outDir: dist,
    emptyOutDir: false,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: resolve("e2e/nym.worker.ts"),
      output: { entryFileNames: "assets/nym.worker.js" },
    },
  },
});
