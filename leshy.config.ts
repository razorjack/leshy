import { defineConfig } from "./src/core/config.ts";

// Both the worker and settings dialog bundle this file. Keep private salts
// and real examples out of it. See docs/detectors.md for a complete rule.
export default defineConfig({});
