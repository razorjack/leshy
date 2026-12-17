import path from "node:path";
import { defineConfig, lazyPlugins } from "vite-plus";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Required for multi-threaded WASM (onnxruntime-web). Must also be set on the
// production host — see docs/architecture.md "Hosting".
const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

// index.html ships the production CSP; in dev, Vite's HMR websocket needs ws:.
const devCsp = () => ({
  name: "leshy:dev-csp",
  apply: "serve" as const,
  transformIndexHtml: (html: string) =>
    html.replaceAll("connect-src 'self'", "connect-src 'self' ws: http:"),
});

const pwa = () =>
  VitePWA({
    registerType: "autoUpdate",
    includeAssets: ["icons/favicon-32.png", "icons/apple-touch-icon-180.png"],
    manifest: {
      name: "Leshy",
      short_name: "Leshy",
      description:
        "Scrubs PII out of debugging data before it reaches an LLM. Nothing leaves the woods.",
      theme_color: "#0c1112",
      background_color: "#0c1112",
      display: "standalone",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/icons/maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    workbox: {
      globPatterns: ["**/*.{js,mjs,css,html,svg,png,ico,woff2,wasm}"],
      // ort-wasm artifacts are ~25 MB and essential for offline inference
      maximumFileSizeToCacheInBytes: 40_000_000,
      // model weights are fetched on demand and cached at runtime, never precached
      globIgnores: ["**/models/**"],
      runtimeCaching: [
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/models/"),
          handler: "CacheFirst",
          options: {
            cacheName: "leshy-models",
            expiration: { maxEntries: 8 },
            cacheableResponse: { statuses: [0, 200] },
          },
        },
      ],
    },
  });

// The desktop shell serves dist/ itself from app://leshy (adr/0007), so the
// service worker has nothing to add and no update path it could apply.
export default defineConfig(({ mode }) => ({
  plugins: lazyPlugins(() => [
    svelte(),
    tailwindcss(),
    devCsp(),
    mode !== "desktop" && mode !== "demo" && pwa(),
  ]),
  publicDir: mode === "demo" ? false : "public",
  resolve: {
    alias: { $lib: path.resolve("./src/lib") },
  },
  // Discovering the lazy worker's dependencies on first paste would trigger
  // a dev-server reload and discard the input.
  optimizeDeps: {
    include: ["@huggingface/tokenizers", "onnxruntime-web"],
  },
  worker: {
    format: "es",
  },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  test: {
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
  },
  // Written by the screenshot harness (docs/website.md).
  fmt: { ignorePatterns: ["website/src/assets/screenshots/*.json"] },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    // generated shadcn-svelte barrels re-export named symbols from .svelte
    // modules, which tsgolint cannot see; svelte-check owns those files.
    // Playwright is optional in the root package (docs/development.md).
    // website/ has its own install and its own `npm run check` (docs/website.md).
    ignorePatterns: ["src/lib/components/ui/**", "e2e/**", "playwright.config.ts", "website/**"],
  },
  staged: { "*.{js,ts,svelte,css}": "vp check --fix" },
}));
