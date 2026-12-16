import { session } from "../state/session.svelte.ts";
import { clipboard } from "../state/clipboard.svelte.ts";
import { download, scrubbedName } from "./files.ts";

/** Opened by the Settings button and by Mod+, in the desktop shell. */
export const settingsDialog = $state({ open: false });

// InputPane owns the file input, which the e2e smoke test fills directly.
// Mod+O opens the same picker.
let fileInput: HTMLInputElement | undefined;

export const registerFileInput = (input: HTMLInputElement | undefined): void => {
  fileInput = input;
};

export const openFile = (): void => fileInput?.click();

export const saveScrubbed = (): void => {
  if (session.output === "") return;
  download(session.output, scrubbedName(session.fileName));
};

export const copyScrubbed = (): void => {
  if (session.output === "") return;
  void clipboard.copy(session.output);
};

/** The "done with this one" gesture: copy, then clear both panes. */
export const copyAndClear = async (): Promise<void> => {
  if (session.output === "") return;
  const copied = await clipboard.copy(session.output);
  if (copied) session.setInput("");
};

export const openSettings = (): void => {
  settingsDialog.open = true;
};
