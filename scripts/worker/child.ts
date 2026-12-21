import { compute, type Request } from "./work.ts";

const run = compute();
process.on("message", async (request: Request) => {
  try {
    const value = await run(request);
    process.send!({ value });
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
    process.disconnect();
  }
});
