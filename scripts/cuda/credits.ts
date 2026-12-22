// One producer per worker. The parent returns a credit after resolving a
// complete group. Limit zero preserves the original unthrottled experiment.
export const credits = (limit: number) => {
  let outstanding = 0;
  let wake: (() => void) | undefined;
  const wait = () =>
    new Promise<void>((resolve) => {
      wake = resolve;
    });
  const acquire = async () => {
    if (!limit) return;
    if (outstanding >= limit) await wait();
    outstanding++;
  };
  const release = (message: unknown) => {
    if (message !== "ack" || !outstanding) throw Error("Unexpected acknowledgement");
    outstanding--;
    wake?.();
    wake = undefined;
  };
  const drain = async () => {
    while (outstanding) await wait();
  };
  return { acquire, release, drain };
};
