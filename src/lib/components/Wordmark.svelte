<script lang="ts">
  // The watcher mark blinks slowly while the worker is scanning; static under
  // prefers-reduced-motion.
  let { scanning = false }: { scanning?: boolean } = $props()
</script>

<div class="flex items-center gap-2.5">
  <span class="watcher size-8 sm:size-9" class:blink={scanning} aria-hidden="true"></span>
  <h1 class="text-2xl font-bold tracking-[-0.045em] sm:text-[1.7rem]">Leshy</h1>
</div>

<style>
  @keyframes leshy-blink {
    0%,
    88%,
    100% {
      transform: scaleY(1);
    }
    94% {
      transform: scaleY(0.08);
    }
  }
  .blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: leshy-blink 2.6s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .blink {
      animation: none;
    }
  }
</style>
