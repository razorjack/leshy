/** The watcher in the header looks at the pointer, as Leshy watches whatever moves through its woods. */

/** How far the pupil can travel inside the eye, in the drawing's units. */
const REACH = { x: 9, y: 5 };
/** The pointer's distance, in pixels, at which the pupil is nearly at its limit. */
const FULL_REACH_AT = 420;

export const startWatching = (scene: HTMLElement): void => {
  const canWatch = matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
  const watcher = scene.querySelector<SVGElement>(".watcher")!;

  const lookAt = (event: PointerEvent): void => {
    if (!canWatch.matches) return;
    const box = watcher.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2);
    const y = event.clientY - (box.top + box.height / 2);
    const distance = Math.hypot(x, y) || 1;
    const pull = Math.min(1, distance / FULL_REACH_AT);
    watcher.style.setProperty("--look-x", String((x / distance) * pull * REACH.x));
    watcher.style.setProperty("--look-y", String((y / distance) * pull * REACH.y));
  };
  addEventListener("pointermove", lookAt, { passive: true });
};
