import { describe, expect, it } from "vite-plus/test";
import { scrubbedName } from "../src/lib/files.ts";

describe("scrubbed file name", () => {
  it("keeps only known extensions", () => {
    expect(scrubbedName("app.log")).toBe("scrubbed.log");
    expect(scrubbedName("dump")).toBe("scrubbed.txt");
    expect(scrubbedName(".env")).toBe("scrubbed.txt");
    expect(scrubbedName("Maya.Farrow")).toBe("scrubbed.txt");
    expect(scrubbedName(undefined)).toBe("scrubbed.txt");
  });
});
