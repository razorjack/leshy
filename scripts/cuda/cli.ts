import { directory, preset } from "./plan.ts";

const main = async ([command, ...args]: string[]) => {
  if (command === "compare") return (await import("./audit.ts")).audit(args);
  if (command === "verify") {
    const report = await (await import("./verify.ts")).verify(args);
    if (!report.match) process.exitCode = 1;
    return report;
  }
  if (!command) throw Error("Use run, compare or verify. See docs/research/cuda.md");
  if (command === "run") {
    const [name, ...options] = args;
    directory(name ?? "");
    process.env.LESHY_RUN = name!;
    const recipe = preset(options);
    await import("../record-timing.ts");
    return (await import("./run.ts")).run(recipe);
  }
  return (await import("./run.ts")).run([command, ...args]);
};

console.log(JSON.stringify(await main(process.argv.slice(2)), null, 2));
