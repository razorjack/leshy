import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { app, BrowserWindow, Menu, nativeTheme, net, protocol, session } from "electron";
import { applicationMenu, attachContextMenu } from "./menu.js";
import { loadPlacement, rememberPlacement } from "./window-state.js";

// Leshy's desktop shell does one thing: serve the built SPA from a stable
// custom origin with the headers the engine needs, and refuse everything else.
// No preload, no IPC, no Node in the renderer: the same web app, minus the
// dev server (adr/0007).

const HOST = "leshy";
const ORIGIN = `app://${HOST}`;
const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "dist");
const icon = path.join(appRoot, "icons", "icon-512.png");

// Mirrors the meta CSP in index.html. Serving it as a header too is the
// defence in depth architecture.md asks for; keep the two identical.
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; " +
  "object-src 'none'; base-uri 'none'; form-action 'none'";

const MIME: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".ico": "image/x-icon",
  ".js": "text/javascript",
  ".json": "application/json",
  ".mjs": "text/javascript",
  ".onnx": "application/octet-stream",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

// COOP/COEP is what lets onnxruntime-web use worker threads. Without it ORT
// falls back to a single thread and WebGPU carries the model, so this is a
// performance floor, not a correctness one.
const headersFor = (file: string): Record<string, string> => ({
  "content-type": MIME[path.extname(file)] ?? "application/octet-stream",
  "content-security-policy": CSP,
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-embedder-policy": "require-corp",
  "cross-origin-resource-policy": "same-origin",
});

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const serve = async (request: Request): Promise<Response> => {
  const url = new URL(request.url);
  if (url.host !== HOST) return new Response("not found", { status: 404 });
  const relativePath = path.normalize(decodeURIComponent(url.pathname));
  const file =
    relativePath === path.sep ? path.join(appRoot, "index.html") : path.join(appRoot, relativePath);
  if (file !== appRoot && !file.startsWith(appRoot + path.sep)) {
    return new Response("forbidden", { status: 403 });
  }
  try {
    const fileResponse = await net.fetch(pathToFileURL(file).toString());
    if (!fileResponse.ok) return new Response("not found", { status: fileResponse.status });
    return new Response(fileResponse.body, { status: 200, headers: headersFor(file) });
  } catch {
    return new Response("not found", { status: 404 });
  }
};

// Invariant #1 as an enforced boundary rather than a promise: the renderer has
// no route to the network at all, even if the CSP were wrong.
const lockDown = (): void => {
  const defaultSession = session.defaultSession;
  defaultSession.webRequest.onBeforeRequest({ urls: ["*://*/*"] }, (_details, callback) => {
    callback({ cancel: true });
  });
  const allowed = new Set(["clipboard-read", "clipboard-sanitized-write"]);
  defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(allowed.has(permission));
  });
  defaultSession.setPermissionCheckHandler((_contents, permission) => allowed.has(permission));
};

// Match the workspace and muted text in app.css before the renderer sets its theme.
const darkControls = { color: "#0c1112", symbolColor: "#9fafaf" };
const lightControls = { color: "#f3f6f5", symbolColor: "#546661" };
const titleBarHeight = 64;

// Electron reports the page's theme-color in uppercase. The page updates it for
// both manual theme selection and changes to the system preference.
const syncWindowControls = (window: BrowserWindow): void => {
  if (process.platform === "darwin") return;
  window.webContents.on("did-change-theme-color", (_event, color) => {
    const background = color?.toLowerCase();
    if (background === darkControls.color) window.setTitleBarOverlay(darkControls);
    if (background === lightControls.color) window.setTitleBarOverlay(lightControls);
  });
};

const createWindow = (): BrowserWindow => {
  const controls = nativeTheme.shouldUseDarkColors ? darkControls : lightControls;
  const placement = loadPlacement({ width: 1100, height: 820 });
  const window = new BrowserWindow({
    ...placement.bounds,
    minWidth: 560,
    minHeight: 420,
    icon,
    backgroundColor: controls.color,
    titleBarStyle: "hidden",
    titleBarOverlay: { ...controls, height: titleBarHeight },
    trafficLightPosition: { x: 18, y: titleBarHeight / 2 - 7 },
    // On Windows and Linux, Alt reveals the menu and accelerators stay active.
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  rememberPlacement(window);
  syncWindowControls(window);
  attachContextMenu(window.webContents);
  // maximize() would show the window before its first paint.
  window.once("ready-to-show", () => {
    if (placement.maximized) window.maximize();
    window.show();
  });
  void window.loadURL(`${ORIGIN}/`);
  return window;
};

// LESHY_SMOKE=1 launches, reports what the renderer actually got, and exits.
// Cheap check that the custom origin still carries isolation and WebGPU, and
// that the 172 MB weights still stream through protocol.handle intact.
const SMOKE = `(async () => {
  const head = async (path) => {
    const response = await fetch(path);
    const body = await response.arrayBuffer();
    return { bytes: body.byteLength, type: response.headers.get('content-type') };
  };
  return {
    origin: location.origin,
    crossOriginIsolated,
    webgpu: 'gpu' in navigator && (await navigator.gpu.requestAdapter()) !== null,
    workers: typeof Worker === 'function',
    subtle: !!crypto.subtle,
    weights: await head('/models/gliner-x-small/model_quantized.onnx'),
  };
})()`;

const smokeTest = async (window: BrowserWindow): Promise<void> => {
  const report = (await window.webContents.executeJavaScript(SMOKE)) as Record<string, unknown>;
  console.log("leshy shell:", JSON.stringify(report));
  app.quit();
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setName("Leshy");
  // Match the installer shortcut so Windows groups the window with its pinned icon.
  if (process.platform === "win32") app.setAppUserModelId("dev.leshy.desktop");

  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  app.on("web-contents-created", (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", (event, url) => {
      if (!url.startsWith(ORIGIN)) event.preventDefault();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  void app.whenReady().then(() => {
    protocol.handle("app", serve);
    lockDown();
    Menu.setApplicationMenu(applicationMenu());
    if (process.platform === "darwin" && !app.isPackaged) app.dock?.setIcon(icon);
    const window = createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
    if (process.env["LESHY_SMOKE"] === "1") {
      window.webContents.once("did-finish-load", () => void smokeTest(window));
    }
  });
}
