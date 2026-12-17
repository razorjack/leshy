import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { buildApp, REPOSITORY, resizeWindow, type Theme, withApp } from "./app.ts";
import { readExamples } from "./examples.ts";
import {
  ASSETS,
  type Example,
  EXAMPLES_FILE,
  hashExamples,
  hashScene,
  type Manifest,
  MANIFEST_FILE,
  type SceneSizes,
} from "./manifest.ts";
import { capturePictures } from "./picture.ts";
import { drawContactSheet, drawSocialPicture } from "./poster.ts";
import { SCENES } from "./scenes.ts";

/**
 * Takes the website's screenshots in the real desktop app, every scene in both themes, and reads
 * the page's text examples from it (docs/website.md). Nothing is written to the site until the
 * whole run has succeeded.
 */

const THEMES: Theme[] = ["light", "dark"];
const CONTACT_SHEET = path.join(REPOSITORY, "test-results/website-screenshots.png");

const USAGE = `usage: npm run screenshots -- [--only scrub,table] [--out <folder>]

Scenes: ${Object.keys(SCENES).join(", ")}. "--only examples" refreshes just the text examples.`;

interface Options {
  scenes: string[];
  outputDir: string;
}

interface Results {
  sizes: Record<Theme, Record<string, SceneSizes>>;
  examples: Record<string, Example>;
}

const main = async (): Promise<void> => {
  const options = parseOptions();
  if (!options) return;
  if (process.platform !== "darwin")
    throw new Error("the screenshots show macOS's window controls, so they need macOS");

  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "leshy-screenshots-")));
  try {
    const results = await captureAll(root, options);
    publish(root, options, results);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  const everyScene = Object.keys(SCENES);
  await drawSocialPicture(options.outputDir);
  await drawContactSheet(options.outputDir, everyScene, CONTACT_SHEET);
  console.log(`wrote ${options.outputDir}\nlook the run over in ${CONTACT_SHEET}`);
};

const captureAll = async (root: string, { scenes }: Options): Promise<Results> => {
  console.log("building the app…");
  const appDir = path.join(root, "app");
  await buildApp(appDir);
  fs.mkdirSync(path.join(root, "pictures"));

  const results: Results = { sizes: { light: {}, dark: {} }, examples: {} };
  for (const theme of THEMES) {
    const profile = path.join(root, `profile-${theme}`);
    await withApp({ appDir, profile, theme }, async (session) => {
      if (theme === "light") results.examples = await readExamples(session.page);
      if (scenes.length === 0) return;

      for (const [name, { window, show }] of Object.entries(SCENES)) {
        await resizeWindow(session, window);
        const detail = await show(session);
        if (!scenes.includes(name)) continue;
        const folder = path.join(root, "pictures");
        const capture = { folder, name: `${name}-${theme}`, window, detail };
        results.sizes[theme][name] = await capturePictures(session, capture);
        console.log(`captured ${name}, ${theme}`);
      }
    });
  }
  requireMatchingSizes(results.sizes);
  return results;
};

/** The page swaps one theme's picture for the other in place, so the two must be one size. */
const requireMatchingSizes = ({ light, dark }: Results["sizes"]): void => {
  for (const [name, sizes] of Object.entries(light))
    if (JSON.stringify(sizes) !== JSON.stringify(dark[name]))
      throw new Error(`${name} is not the same size in the light and the dark theme`);
};

const publish = (root: string, { outputDir }: Options, { sizes, examples }: Results): void => {
  fs.mkdirSync(outputDir, { recursive: true });
  const pictures = path.join(root, "pictures");
  for (const file of fs.readdirSync(pictures))
    fs.copyFileSync(path.join(pictures, file), path.join(outputDir, file));
  writeJson(path.join(outputDir, EXAMPLES_FILE), examples);

  const manifestFile = path.join(outputDir, MANIFEST_FILE);
  const manifest = readManifestOrEmpty(manifestFile);
  manifest.examples.sources = hashExamples();
  for (const [name, size] of Object.entries(sizes.light))
    manifest.scenes[name] = { ...size, sources: hashScene() };
  writeJson(manifestFile, manifest);
};

const readManifestOrEmpty = (file: string): Manifest =>
  fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as Manifest)
    : { scenes: {}, examples: { sources: "" } };

const writeJson = (file: string, content: unknown): void =>
  fs.writeFileSync(file, `${JSON.stringify(content, null, 2)}\n`);

const parseOptions = (): Options | null => {
  const { values } = parseArgs({
    options: {
      only: { type: "string" },
      out: { type: "string" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return null;
  }
  const known = Object.keys(SCENES);
  const asked = values.only?.split(",").map((name) => name.trim()) ?? known;
  const unknown = asked.filter((name) => name !== "examples" && !known.includes(name));
  if (unknown.length > 0) throw new Error(`no scene ${unknown.join(", ")}\n\n${USAGE}`);
  return {
    scenes: known.filter((name) => asked.includes(name)),
    outputDir: values.out === undefined ? ASSETS : path.resolve(values.out),
  };
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
