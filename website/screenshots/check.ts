import { missingPictures, readManifest, staleEntries } from "./manifest.ts";

/**
 * `npm run screenshots:check`, which the site's build also runs. Fails when a picture is missing;
 * warns when the app changed since the pictures were taken.
 */
const manifest = readManifest();

const missing = missingPictures(manifest);
if (missing.length > 0) {
  console.error(`the website lacks these pictures: ${missing.join(", ")}`);
  process.exitCode = 1;
}

const stale = staleEntries(manifest);
if (stale.length > 0)
  console.warn(
    `the app changed since these were captured: ${stale.join(", ")}\n` +
      "Retake them on macOS with: npm run screenshots",
  );
if (missing.length + stale.length === 0) console.log("the screenshots match the app's sources");
