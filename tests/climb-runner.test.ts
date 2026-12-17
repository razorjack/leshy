import { expect, it, vi } from "vite-plus/test";
import { decide, latest } from "../scripts/climb/campaign.ts";
import { evaluate, type Cache } from "../scripts/climb/evaluate.ts";
import { identity } from "../scripts/climb/identity.ts";
import { finish, start, trial, type Store } from "../scripts/climb/runner.ts";
import { report } from "../scripts/climb/score.ts";

vi.mock("../scripts/climb/data.ts", () => ({ developmentCases: () => [] }));
vi.mock("../scripts/climb/validation.ts", () => ({ validationCases: () => [] }));
vi.mock("../scripts/climb/holdout.ts", () => ({ finalCases: () => [] }));
vi.mock("../scripts/climb/identity.ts", () => ({ identity: vi.fn(), verifyWeights: vi.fn() }));
vi.mock("../scripts/climb/evaluate.ts", () => ({
  evaluate: vi.fn(),
  replay: (data: Cache) => data,
}));

const simulated = (identifying: number) => {
  const summary = report();
  summary.counts.identifying = identifying;
  return { summary, predictions: [], elapsedMs: 1, details: vi.fn(() => []) };
};
const version = (code: string, inference = "raw") => {
  vi.mocked(identity).mockReturnValue({ code, inference, protocol: "fixed", head: "head" });
};
const setup = async () => {
  version("baseline");
  const store: Store = {
    readCache: vi.fn(() => []),
    writeCache: vi.fn(),
    details: vi.fn(),
    save: vi.fn(),
  };
  vi.mocked(evaluate).mockResolvedValueOnce(simulated(2)).mockResolvedValueOnce(simulated(1));
  const campaign = await start(store, "rules", 2);
  return { store, campaign };
};

it("screens ties cheaply, verifies gains live and closes before reading the final set", async () => {
  const { store, campaign } = await setup();
  version("first");
  vi.mocked(evaluate).mockResolvedValueOnce(simulated(2));
  await trial(store, campaign, "tie", false);
  expect(latest(campaign)).toMatchObject({ status: "rejected", mode: "replay" });
  expect(store.writeCache).toHaveBeenCalledTimes(1);

  version("second");
  const validation = simulated(1);
  vi.mocked(evaluate)
    .mockResolvedValueOnce(simulated(0))
    .mockResolvedValueOnce(simulated(1))
    .mockResolvedValueOnce(validation);
  await trial(store, campaign, "gain", false);
  expect(latest(campaign)).toMatchObject({
    status: "review",
    mode: "full",
    parent: 0,
    run: { development: { counts: { identifying: 1 } } },
  });
  expect(validation.details).not.toHaveBeenCalled();
  await expect(finish(store, campaign, 42)).rejects.toThrow(/pending/);
  decide(campaign, "keep", "verified", identity("rules"));
  vi.mocked(evaluate).mockImplementationOnce(async () => {
    expect(campaign.closed?.seed).toBe(42);
    return simulated(3);
  });
  await finish(store, campaign, 42);
  expect(campaign.closed?.counts?.identifying).toBe(3);
  await expect(finish(store, campaign, 43)).rejects.toThrow(/closed/);
  expect(store.details).toHaveBeenCalledTimes(3);
});

it("bypasses replay on inference changes and rejects a validation loss", async () => {
  const { store, campaign } = await setup();
  version("candidate", "new adapter");
  vi.mocked(evaluate).mockResolvedValueOnce(simulated(1)).mockResolvedValueOnce(simulated(2));
  await trial(store, campaign, "new adapter", false);
  expect(store.readCache).not.toHaveBeenCalled();
  expect(latest(campaign)).toMatchObject({ status: "rejected", mode: "full" });
  expect(store.writeCache).toHaveBeenCalledTimes(1);
});
