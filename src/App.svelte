<script lang="ts">
  import { LockKeyhole, MousePointerClick } from '@lucide/svelte'
  import Wordmark from '$lib/components/Wordmark.svelte'
  import InputPane from '$lib/components/InputPane.svelte'
  import OutputPane from '$lib/components/OutputPane.svelte'
  import ThemeToggle from '$lib/components/ThemeToggle.svelte'
  import SettingsDialog from '$lib/components/SettingsDialog.svelte'
  import { session } from './state/session.svelte.ts'
  import { onMount } from 'svelte'
  import { PAYMENT_FAILURE } from '$lib/demo.ts'
  import { onShortcut } from '$lib/shortcuts.ts'

  const modifier = navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'
  // The desktop window and its menu already name the app, so the header drops the wordmark.
  const desktop = import.meta.env.MODE === 'desktop'
  const demo = import.meta.env.MODE === 'demo'
  onMount(() => {
    if (demo) session.setInput(PAYMENT_FAILURE, true)
  })
  const scanning = $derived(session.stage === 'working' || session.stage === 'loading-model')
</script>

<svelte:window onkeydown={onShortcut} />

<div class="workspace" class:desktop>
  <header class="flex items-center justify-between gap-2">
    {#if desktop}
      <h1 class="sr-only">Leshy</h1>
    {:else}
      <Wordmark {scanning} />
    {/if}
    <div class="ms-auto flex items-center gap-2 sm:gap-4">
      <span class="hidden items-center gap-2.5 text-[13px] font-medium text-primary sm:flex">
        <span class="size-2 rounded-full bg-primary ring-4 ring-primary/10"></span>
        Runs locally
      </span>
      <span class="hidden h-5 w-px bg-border sm:block"></span>
      <SettingsDialog />
      {#if !demo}<ThemeToggle />{/if}
    </div>
  </header>

  {#if demo && window === window.top}
    <p class="mb-3 text-sm">Lightweight demo. Newmean Small may miss sensitive data the desktop app detects. Review before sharing.</p>
  {/if}
  <main class="grid min-h-0 flex-1 gap-3 md:grid-cols-2 md:gap-4">
    <InputPane />
    <OutputPane />
  </main>

  <footer class="flex items-center justify-between gap-4 text-xs text-muted-foreground">
    <div class="flex items-center gap-2">
      {#if session.replacements.length}
        <MousePointerClick class="size-4 shrink-0" />
        <span>Select a replacement to keep the original.</span>
      {:else}
        <LockKeyhole class="size-3.5 shrink-0" />
        <span>Nothing leaves the woods.</span>
      {/if}
    </div>
    <div role="status">
      {#if session.stage === 'error'}
        <span class="text-destructive">{session.error}</span>
      {:else if session.warning}
        <span class="text-destructive">{session.warning}</span>
      {:else}
        <div class="hidden items-center gap-6 md:flex">
          <span>Copy <kbd>{modifier}</kbd> <kbd>Shift</kbd> <kbd>C</kbd></span>
          <span>Copy &amp; clear <kbd>{modifier}</kbd> <kbd>Shift</kbd> <kbd>X</kbd></span>
        </div>
      {/if}
    </div>
  </footer>
</div>

<style>
  .workspace {
    display: flex;
    flex-direction: column;
    --gutter: clamp(1rem, 2.25vw, 3rem);
    padding: 0 var(--gutter);
    height: 100dvh;
    min-height: 28rem;
  }

  header {
    height: clamp(4.25rem, 9.5vh, 5.25rem);
  }

  .workspace.desktop {
    --gutter: 1rem;
  }

  .desktop header > div,
  .desktop main {
    gap: 0.75rem;
  }

  .desktop header {
    /* The available rectangle excludes window buttons on either edge. On macOS,
       titlebar-area-x already includes spacing after the traffic lights and is
       measured from the window edge, so the workspace gutter must not add to it. */
    --left: env(titlebar-area-x, 0px);
    padding-left: max(0px, var(--left) - var(--gutter));
    padding-right: calc(100vw - var(--left) - env(titlebar-area-width, 100vw));
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--background);
    height: max(3.25rem, env(titlebar-area-height, 52px));
    flex-shrink: 0;
    -webkit-app-region: drag;
  }

  .desktop header :global(button),
  .desktop header :global(.switcher),
  :global(body:has([data-slot="dialog-overlay"])) .desktop header {
    -webkit-app-region: no-drag;
  }

  footer {
    min-height: clamp(2.875rem, 6.5vh, 3.75rem);
    padding: 0.6rem 0.25rem;
  }

  .desktop footer {
    min-height: 2.5rem;
    padding-block: 0.375rem;
  }

  kbd {
    display: inline-block;
    min-width: 1.35rem;
    padding: 0.125rem 0.3rem;
    text-align: center;
    font-size: 0.6875rem;
    font-weight: 500;
    font-family: inherit;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 0.32rem;
    box-shadow: 0 1px var(--border);
  }

  kbd:first-child {
    margin-left: 0.35rem;
  }

  @media (max-width: 47.999rem) {
    .workspace {
      padding: 0 0.75rem;
      min-height: 42rem;
    }

    main {
      grid-template-rows: repeat(2, minmax(0, 1fr));
    }

    header {
      height: 4.25rem;
    }

    footer {
      justify-content: center;
      flex-wrap: wrap;
      gap: 0;
      min-height: 2.75rem;
    }
  }
</style>
