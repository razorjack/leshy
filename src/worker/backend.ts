import type { ResolvedConfig } from "../core/config.ts";
import type { Span } from "../core/types.ts";

export interface Backend {
  clear?: () => void;
  detect: (
    input: string,
    config: ResolvedConfig,
    onWindow: (done: number, total: number) => Promise<void>,
  ) => Promise<Span[]>;
}
