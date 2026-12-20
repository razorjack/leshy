import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../core/config.ts";
import type { Backend } from "./backend.ts";
import { workerHandler } from "./handler.ts";
import type { WorkerRequest } from "./protocol.ts";

const baseConfig = resolveConfig(userConfig);

const loadBackend = async (): Promise<Backend> => {
  if (import.meta.env.MODE === "demo") {
    const demo = await import("./demoBackend.ts");
    return demo.loadBackend();
  }
  const gliner = await import("./glinerBackend.ts");
  return gliner.loadBackend(baseConfig.semantic.model);
};

const handle = workerHandler({
  configure: (overrides) => resolveConfig(userConfig, overrides),
  loadBackend,
  post: (response) => self.postMessage(response),
});
self.addEventListener("message", ({ data }: MessageEvent<WorkerRequest>) => handle(data));
