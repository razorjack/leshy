import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * What the website's pictures and examples were made from. `screenshots.json` keeps a hash of the
 * app's sources for each, so a later change shows which may be out of date. It cannot tell whether
 * the change is visible. Imports only Node, so the site's build can check without the app's
 * dependencies installed.
 */

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
export const ASSETS = path.join(REPOSITORY, "website/src/assets/screenshots");
export const MANIFEST_FILE = "screenshots.json";
export const EXAMPLES_FILE = "examples.json";

export interface PictureSize {
  width: number;
  height: number;
}

/** What one scene's pictures measure, for the page's `width` and `height` attributes. */
export interface SceneSizes {
  window: PictureSize;
  detail: PictureSize;
}

export interface Manifest {
  scenes: Record<string, SceneSizes & { sources: string }>;
  examples: { sources: string };
}

/** Plain text, or a highlighted value and the app's color group for it. */
export type Piece = string | { text: string; group: string };
export type Line = Piece[];

export interface Example {
  original: Line[];
  scrubbed: Line[];
}

const DETECTION = ["src/core", "leshy.config.ts", "website/screenshots/documents.ts"];
const INTERFACE = ["src/App.svelte", "src/app.css", "src/tokens.css", "src/lib"];

export const hashExamples = (): string => hashFiles(DETECTION);
/** Every scene shows the shared window and the results of detection. */
export const hashScene = (): string =>
  hashFiles([...DETECTION, ...INTERFACE, "website/screenshots/scenes.ts"]);

const hashFiles = (entries: string[]): string => {
  const hash = createHash("sha256");
  for (const file of entries.flatMap(filesIn)) {
    const text = fs.readFileSync(path.join(REPOSITORY, file), "utf8");
    hash.update(file.split(path.sep).join("/")).update(text.replaceAll("\r\n", "\n"));
  }
  return hash.digest("hex").slice(0, 16);
};

const filesIn = (entry: string): string[] => {
  const full = path.join(REPOSITORY, entry);
  if (fs.statSync(full).isFile()) return [entry];
  return fs
    .readdirSync(full, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.(svelte|ts|css)$/.test(name))
    .sort()
    .map((name) => path.join(entry, name));
};

export const readManifest = (): Manifest =>
  JSON.parse(fs.readFileSync(path.join(ASSETS, MANIFEST_FILE), "utf8")) as Manifest;

/** The scenes and examples whose sources changed since they were made. */
export const staleEntries = ({ scenes, examples }: Manifest): string[] => {
  const current = hashScene();
  const stale = Object.keys(scenes).filter((name) => scenes[name]!.sources !== current);
  if (examples.sources !== hashExamples()) stale.push("the text examples");
  return stale;
};

export const missingPictures = ({ scenes }: Manifest): string[] => {
  const present = new Set(fs.readdirSync(ASSETS));
  const expected = Object.keys(scenes).flatMap(picturesOf);
  return expected.filter((file) => !present.has(file));
};

export const picturesOf = (scene: string): string[] =>
  ["light", "dark"].flatMap((theme) =>
    ["", "-small", "-detail"].map((size) => `${scene}-${theme}${size}.webp`),
  );
