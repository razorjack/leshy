import {
  app,
  BrowserWindow,
  Menu,
  type ContextMenuParams,
  type KeyboardInputEvent,
  type MenuItemConstructorOptions,
  type WebContents,
} from "electron";

const mac = process.platform === "darwin";
const separator: MenuItemConstructorOptions = { type: "separator" };

type Shortcut = { label: string; key: string; shift?: boolean };
type Modifiers = NonNullable<KeyboardInputEvent["modifiers"]>;

// The renderer implements these shortcuts (src/lib/shortcuts.ts). A click sends
// the same keystroke to the page, so the shell still needs no preload or IPC.
// sendInputEvent produces trusted input, which the file picker and the
// Clipboard API require.
const pressShortcut = (key: string, shift: boolean): void => {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  if (!window) return;
  const modifiers: Modifiers = [mac ? "meta" : "control"];
  if (shift) modifiers.push("shift");
  window.webContents.focus();
  window.webContents.sendInputEvent({ type: "keyDown", keyCode: key, modifiers });
  window.webContents.sendInputEvent({ type: "keyUp", keyCode: key, modifiers });
};

// registerAccelerator: false lets the keystroke reach the page on Windows and
// Linux. macOS ignores it and offers the key to the page before the menu.
const shortcutItem = ({ label, key, shift = false }: Shortcut): MenuItemConstructorOptions => ({
  label,
  accelerator: shift ? `CmdOrCtrl+Shift+${key}` : `CmdOrCtrl+${key}`,
  registerAccelerator: false,
  click: () => pressShortcut(key, shift),
});

const settings = shortcutItem({ label: "Settings…", key: "," });

const appMenu: MenuItemConstructorOptions = {
  role: "appMenu",
  submenu: [
    { role: "about" },
    separator,
    settings,
    separator,
    { role: "services" },
    separator,
    { role: "hide" },
    { role: "hideOthers" },
    { role: "unhide" },
    separator,
    { role: "quit" },
  ],
};

const fileMenu: MenuItemConstructorOptions = {
  label: "File",
  submenu: [
    shortcutItem({ label: "Open…", key: "O" }),
    shortcutItem({ label: "Save Scrubbed…", key: "S" }),
    separator,
    shortcutItem({ label: "Copy Scrubbed", key: "C", shift: true }),
    shortcutItem({ label: "Copy and Clear", key: "X", shift: true }),
    separator,
    mac ? { role: "close" } : { role: "quit" },
  ],
};

const editItems: MenuItemConstructorOptions[] = [
  { role: "undo" },
  { role: "redo" },
  separator,
  { role: "cut" },
  { role: "copy" },
  { role: "paste" },
  separator,
  { role: "selectAll" },
];

// Windows and Linux have no app menu, so Settings goes under Edit.
const editMenu: MenuItemConstructorOptions = {
  label: "Edit",
  submenu: mac ? editItems : [...editItems, separator, settings],
};

// Reload would discard the pasted text, so only development builds offer it.
const developmentItems: MenuItemConstructorOptions[] = [
  separator,
  { role: "reload" },
  { role: "toggleDevTools" },
];

const viewMenu = (): MenuItemConstructorOptions => ({
  label: "View",
  submenu: [
    { role: "resetZoom" },
    { role: "zoomIn" },
    { role: "zoomOut" },
    separator,
    { role: "togglefullscreen" },
    ...(app.isPackaged ? [] : developmentItems),
  ],
});

export const applicationMenu = (): Menu => {
  const menus = [fileMenu, editMenu, viewMenu()];
  if (mac) menus.unshift(appMenu);
  if (mac) menus.push({ role: "windowMenu" });
  return Menu.buildFromTemplate(menus);
};

const editableItems = (flags: ContextMenuParams["editFlags"]): MenuItemConstructorOptions[] => [
  { role: "cut", enabled: flags.canCut },
  { role: "copy", enabled: flags.canCopy },
  { role: "paste", enabled: flags.canPaste },
  separator,
  { role: "selectAll", enabled: flags.canSelectAll },
];

const contextItems = (
  params: ContextMenuParams,
  contents: WebContents,
): MenuItemConstructorOptions[] => {
  const items: MenuItemConstructorOptions[] = [];
  if (params.isEditable) items.push(...editableItems(params.editFlags));
  else if (params.selectionText.trim() !== "") items.push({ role: "copy" });
  if (app.isPackaged) return items;

  if (items.length > 0) items.push(separator);
  items.push({
    label: "Inspect Element",
    click: () => contents.inspectElement(params.x, params.y),
  });
  return items;
};

/** Electron shows no context menu by default, so text fields get the standard one. */
export const attachContextMenu = (contents: WebContents): void => {
  contents.on("context-menu", (_event, params) => {
    const items = contextItems(params, contents);
    if (items.length > 0) Menu.buildFromTemplate(items).popup();
  });
};
