import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { join } from "node:path";
export const tmux = (...args: string[]) =>
  execFileSync("tmux", args, { encoding: "utf8", timeout: 10000, maxBuffer: 8 * 1024 * 1024 });
export const display = (documents: string[]) => {
  const lines = documents.flatMap((text) => text.split("\n"));
  assert(lines.every((line) => line.split("\r").every((part) => part.length < 550)));
  const scratch = mkdtempDisposableSync("/tmp/leshy-pane-");
  const prefix = ["-S", join(scratch.path, "socket"), "-f", "/dev/null"];
  const file = join(scratch.path, "input");
  assert(/^\/tmp\/leshy-pane-[a-zA-Z0-9]+\/input$/.test(file));
  const marker = "end-of-transfer-fixtures";
  const height = lines.length + 3;
  try {
    writeFileSync(file, documents.map((text) => text + "\x1b[0m\n").join("") + marker + "\n");
    tmux(
      ...prefix,
      "new-session",
      "-d",
      "-x",
      "640",
      "-y",
      String(height),
      "/bin/cat " + file + "; read _",
    );
    try {
      const deadline = Date.now() + 15000;
      do {
        const result = tmux(...prefix, "capture-pane", "-ep").split("\n");
        if (result.includes(marker)) {
          assert.equal(result.indexOf(marker), lines.length);
          return result.slice(0, lines.length);
        }
      } while (Date.now() < deadline);
      throw Error("Incomplete terminal capture");
    } finally {
      tmux(...prefix, "kill-server");
    }
  } finally {
    scratch.remove();
  }
};
