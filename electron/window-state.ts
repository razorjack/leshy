import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { app, screen, type BrowserWindow, type Rectangle } from "electron";

// Only window geometry is stored here, never anything from the page.

type Size = Pick<Rectangle, "width" | "height">;

export type WindowPlacement = {
  bounds: Size & Partial<Pick<Rectangle, "x" | "y">>;
  maximized: boolean;
};

type SavedPlacement = { bounds: Rectangle; maximized: boolean };

const placementFile = (): string => path.join(app.getPath("userData"), "window-state.json");

const isRectangle = (value: unknown): value is Rectangle => {
  if (typeof value !== "object" || value === null) return false;
  const { x, y, width, height } = value as Record<string, unknown>;
  return [x, y, width, height].every(Number.isFinite);
};

const parsePlacement = (text: string): SavedPlacement | undefined => {
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== "object" || parsed === null) return undefined;
  const { bounds, maximized } = parsed as Record<string, unknown>;
  if (!isRectangle(bounds) || typeof maximized !== "boolean") return undefined;
  return { bounds, maximized };
};

const readPlacement = (): SavedPlacement | undefined => {
  try {
    return parsePlacement(readFileSync(placementFile(), "utf8"));
  } catch {
    return undefined;
  }
};

// The saved position may belong to a display that has since been disconnected.
// Require enough overlap with a work area to grab the title bar.
const isReachable = (bounds: Rectangle): boolean => {
  const area = screen.getDisplayMatching(bounds).workArea;
  const overlapWidth =
    Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
  const overlapHeight =
    Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
  return overlapWidth >= 120 && overlapHeight >= 64;
};

/** The last window size and position, or `defaults` on first launch. */
export const loadPlacement = (defaults: Size): WindowPlacement => {
  const saved = readPlacement();
  if (!saved) return { bounds: defaults, maximized: false };

  const { x, y, width, height } = saved.bounds;
  if (!isReachable(saved.bounds)) return { bounds: { width, height }, maximized: saved.maximized };
  return { bounds: { x, y, width, height }, maximized: saved.maximized };
};

export const rememberPlacement = (window: BrowserWindow): void => {
  window.on("close", () => {
    const placement: SavedPlacement = {
      bounds: window.getNormalBounds(),
      maximized: window.isMaximized(),
    };
    try {
      writeFileSync(placementFile(), JSON.stringify(placement));
    } catch {
      // A read-only profile only costs the restored geometry.
    }
  });
};
