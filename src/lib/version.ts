import metadata from "../../package.json" with { type: "json" };

export const versionLabel = (version: string): string =>
  "v" + version.replace(/^(\d+\.\d+)\.0$/, "$1");

export const appVersion = versionLabel(metadata.version);
