import type { Example, Manifest, PictureSize } from "../../screenshots/manifest.ts";
import examplesFile from "../assets/screenshots/examples.json";
import manifestFile from "../assets/screenshots/screenshots.json";

/** The app's screenshots and scrubbed text, as `npm run screenshots` writes them. */

export type Scene = keyof typeof manifestFile.scenes;
export type Theme = "light" | "dark";

const manifest = manifestFile satisfies Manifest;
export const EXAMPLES: Record<keyof typeof examplesFile, Example> = examplesFile;

const files = import.meta.glob<string>("../assets/screenshots/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const address = (name: string): string => {
  const found = files[`../assets/screenshots/${name}.webp`];
  if (!found) throw new Error(`there is no screenshot ${name}.webp`);
  return found;
};

export interface Picture extends PictureSize {
  src: string;
  srcset: string;
}

/** The whole window, in the two widths the harness writes. */
export const windowPicture = (scene: Scene, theme: Theme): Picture => {
  const { width, height } = manifest.scenes[scene].window;
  const large = address(`${scene}-${theme}`);
  const small = address(`${scene}-${theme}-small`);
  return { src: large, srcset: `${small} ${width / 2}w, ${large} ${width}w`, width, height };
};

/** The close-up of the part that matters. */
export const detailPicture = (scene: Scene, theme: Theme): Picture => {
  const { width, height } = manifest.scenes[scene].detail;
  const src = address(`${scene}-${theme}-detail`);
  return { src, srcset: `${src} ${width}w`, width, height };
};
