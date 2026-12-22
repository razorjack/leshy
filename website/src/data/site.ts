/** Where the page sends people. */

const REPOSITORY = "https://github.com/razorjack/leshy";
const FILES = `${REPOSITORY}/blob/master`;

export const LINKS = {
  repository: REPOSITORY,
  /** The newest release with its installers; GitHub lists every release until one is out. */
  releases: `${REPOSITORY}/releases/latest`,
  source: `${REPOSITORY}#run-locally`,
  evaluation: "/benchmarks/",
  research: "/research/",
  methodology: `${FILES}/docs/evaluation/v1/README.md`,
  networkBlock: `${FILES}/docs/adr/0007-desktop-shell.md#network-and-permissions`,
  configuration: `${FILES}/docs/detectors.md#rules-in-settings`,
  desktopBuild: `${FILES}/docs/development.md#build-a-desktop-app`,
  windowsGuide: `${FILES}/docs/windows.md`,
};

export const MODEL_CARDS = {
  demo: { name: "Newmean Small", url: "https://huggingface.co/newmean-ai/pii-small" },
  desktop: { name: "GLiNER X-Small", url: "https://huggingface.co/knowledgator/gliner-x-small" },
};
