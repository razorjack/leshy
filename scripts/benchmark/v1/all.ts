import { execFileSync } from "node:child_process";
import { backends } from "./models.ts";
for (const id of ["rules", ...Object.keys(backends)]) {
  execFileSync(process.execPath, ["scripts/benchmark/v1/run.ts", id], { stdio: "inherit" });
}
await import("./export.ts");
await import("./shipped.ts");
