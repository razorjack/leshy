import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://leshy.razorjack.net",
  // Astro's default drops the space between a line of text and a link on the next one.
  compressHTML: true,
  devToolbar: { enabled: false },
  // The palette, the theme code, the mark and the evaluation scores come from the app's folders.
  vite: { server: { fs: { allow: [".."] } } },
});
