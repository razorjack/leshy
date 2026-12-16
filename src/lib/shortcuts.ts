import {
  copyAndClear,
  copyScrubbed,
  openFile,
  openSettings,
  saveScrubbed,
} from "./commands.svelte.ts";

type Commands = Partial<Record<string, () => void>>;

const shiftCommands: Commands = {
  C: copyScrubbed,
  X: () => void copyAndClear(),
};

// In the PWA, bare Mod+O and Mod+S stay the browser's. The desktop menu lists
// these and sends the same keystrokes when an item is clicked (electron/menu.ts).
const desktopCommands: Commands =
  import.meta.env.MODE === "desktop" ? { O: openFile, S: saveScrubbed, ",": openSettings } : {};

/**
 * Mod+Shift+C copies the scrubbed text; Mod+Shift+X copies it and clears both
 * panes. Plain Mod+C stays the browser's. A matched shortcut is always consumed,
 * even when it has nothing to do: on macOS an unhandled keystroke goes back to
 * the menu, which would send it to the page again.
 */
export const onShortcut = (event: KeyboardEvent): void => {
  const modifierPressed = navigator.platform.startsWith("Mac") ? event.metaKey : event.ctrlKey;
  if (!modifierPressed) return;
  const commands = event.shiftKey ? shiftCommands : desktopCommands;
  const command = commands[event.key.toUpperCase()];
  if (!command) return;
  event.preventDefault();
  command();
};
