import { expect, test } from "vite-plus/test";
import { versionLabel } from "../src/lib/version.ts";

test("release labels omit only a stable zero patch", () => {
  expect(versionLabel("0.9.0")).toBe("v0.9");
  expect(versionLabel("0.9.1")).toBe("v0.9.1");
  expect(versionLabel("1.0.0-rc.1")).toBe("v1.0.0-rc.1");
});
