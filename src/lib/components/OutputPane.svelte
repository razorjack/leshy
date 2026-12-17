<script lang="ts">
  import { AlignLeft, Check, Copy, Download, ShieldCheck, Table2 } from '@lucide/svelte'
  import { session } from '../../state/session.svelte.ts'
  import { clipboard } from '../../state/clipboard.svelte.ts'
  import type { Replacement } from '../../core/types.ts'
  import { numberLines, splitOutput } from '../segments.ts'
  import EditorPreview from './EditorPreview.svelte'
  import TokenMark from './TokenMark.svelte'
  import LeftoverReview from './LeftoverReview.svelte'
  import ReplacementsTable from './ReplacementsTable.svelte'
  import { markGroup, type MarkGroup } from '../marks.ts'
  import { copyScrubbed, saveScrubbed } from '../commands.svelte.ts'
  import { Button } from './ui/button/index.ts'
  import * as Tooltip from './ui/tooltip/index.ts'

  // A fake becomes a <TokenMark>; everything else is verbatim text (see splitOutput).
  const segments = $derived(numberLines(splitOutput(session.output, session.replacements)))
  const hasOutput = $derived(session.output.length > 0)
  const original = (replacement: Replacement): string =>
    session.scrubbedFrom.slice(replacement.sourceStart, replacement.sourceEnd)

  // A tally by entity type. On a long paste the marks scroll out of sight, so
  // this is the only place that says how much was replaced, and the quickest
  // way to notice a detector that over-fired.
  const byType = $derived.by(() => {
    const counts = new Map<string, number>()
    for (const replacement of session.replacements) {
      counts.set(replacement.type, (counts.get(replacement.type) ?? 0) + 1)
    }
    return [...counts].sort(
      ([leftType, leftCount], [rightType, rightCount]) =>
        rightCount - leftCount || leftType.localeCompare(rightType),
    )
  })
  const byGroup = $derived.by(() => {
    const groups = new Map<MarkGroup, number>()
    for (const [type, count] of byType) {
      const group = markGroup(type)
      groups.set(group, (groups.get(group) ?? 0) + count)
    }
    return groups
  })
  const total = $derived(session.replacements.length)
  const detail = $derived(byType.map(([type, count]) => `${count} ${type}`).join(', '))
  const summary = $derived(total > 0 ? `${total} replaced: ${detail}` : 'Nothing replaced')

  // The text view is the deliverable; the table answers "what became what"
  // when the marks have scrolled out of sight.
  let view = $state<'text' | 'table'>('text')

  const scanning = $derived(session.stage === 'working' || session.stage === 'loading-model')
  const modifierLabel = navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl+'
  const copyLabel = $derived.by(() => {
    if (clipboard.state === 'copied') return 'Copied'
    if (clipboard.state === 'failed') return 'Copy failed'
    return 'Copy'
  })
</script>

<section class="pane">
  <div class="pane-top">
    <div class="flex items-center gap-3">
      <h2><ShieldCheck /> Scrubbed</h2>
      <div class="switcher" role="group" aria-label="Output view">
        <button type="button" aria-label="Text" title="Text" aria-pressed={view === 'text'} onclick={() => (view = 'text')}>
          <AlignLeft class="size-4" />
        </button>
        <button type="button" aria-label="Table" title="Table" aria-pressed={view === 'table'} onclick={() => (view = 'table')}>
          <Table2 class="size-4" />
        </button>
      </div>
    </div>
    <div class="flex items-center gap-1">
      <button type="button" class="tool disabled:opacity-50" aria-label="Save" title="Save" disabled={!session.canExport}
        onclick={saveScrubbed}>
        <Download class="size-4" /><span class="action-label">Save</span>
      </button>
      <Button class="h-9 gap-2 rounded-lg px-4 text-[13px] font-semibold hover:bg-primary/90" aria-label={copyLabel} disabled={!session.canExport}
        title="{modifierLabel}⇧C copies · {modifierLabel}⇧X copies and clears" onclick={copyScrubbed}>
        {#if clipboard.state === 'copied'}<Check />{:else}<Copy />{/if}
        <span class="copy-label">{copyLabel}</span>
      </Button>
    </div>
  </div>
  {#if session.warning}
    <div role="alert" class="flex flex-wrap items-center justify-between gap-2 px-6 py-2 text-sm text-destructive">
      <span>Rules only. Review names, addresses and organizations before sharing.</span>
      <label class="flex items-center gap-2"><input type="checkbox" bind:checked={session.reviewed} /> Reviewed</label>
    </div>
  {:else if session.rulesOnly}
    <span class="px-6 py-1 text-xs text-muted-foreground">Rules only · Language model disabled</span>
  {/if}
  {#if session.leftovers.length > 0}
    <LeftoverReview />
  {/if}
  {#if session.kept.length > 0}
    <ul class="flex max-h-1/4 flex-wrap items-center gap-1.5 overflow-auto px-6 pt-3 text-xs text-muted-foreground">
      <li>Kept:</li>
      {#each session.kept as value (value)}
        <li>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 font-mono hover:text-foreground"
            title="Scrub it again"
            onclick={() => session.restore(value)}
          >
            <span class="max-w-48 truncate">{value}</span>
            <span aria-hidden="true">×</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="relative flex min-h-0 flex-1 flex-col overflow-auto editor" class:numbered={view === 'text' && segments[0]?.kind === 'line'}>
    {#if view === 'table'}
      <ReplacementsTable />
    {:else if hasOutput}
      <Tooltip.Provider delayDuration={200}>
        <!-- prettier-ignore -->
        <div class="whitespace-pre-wrap break-words"
          >{#each segments as segment}{#if segment.kind === 'line'}<span aria-hidden="true" class="line-number" data-line={segment.number}></span>{:else if segment.kind === 'text'}{segment.text}{:else}<TokenMark
                fake={segment.replacement.fake}
                label={segment.replacement.label}
                type={segment.replacement.type}
                original={original(segment.replacement)}
                onkeep={() => session.keep(original(segment.replacement))}
              />{/if}{/each}</div>
      </Tooltip.Provider>
    {:else}
      <div class="empty-state flex-1">
        <EditorPreview scrubbed />
        {#if session.error}
          <span class="text-destructive">{session.error}</span>
        {:else if scanning}
          <span>Scanning for sensitive data…</span>
        {:else}
          <div>
            <h3>Scrubbed text will appear here</h3>
            <p>Sensitive values are replaced automatically.</p>
          </div>
        {/if}
      </div>
    {/if}
  </div>
  <div class="pane-bottom" title={summary}>
    <span role="status" class="shrink-0">
      {#if session.stage === 'loading-model'}
        Loading model…
      {:else if scanning}
        Scanning…{#if session.progress > 0}&nbsp;{Math.round(session.progress * 100)}%{/if}
      {:else}
        <span class:text-primary={total > 0} class="font-medium">{total} {total === 1 ? 'replacement' : 'replacements'}</span>
      {/if}
    </span>
    <div class="legend flex items-center gap-4 overflow-x-auto text-xs">
      {#each byGroup as [group, count] (group)}
        <span class="mark-{group} flex shrink-0 items-center gap-1.5 capitalize">
          <span class="dot size-2 rounded-full"></span>
          <span class="group-name">{group === 'id' ? 'ID' : group}</span> {count}
        </span>
      {/each}
    </div>
  </div>
</section>

<style>
  .pane {
    container-type: inline-size;
  }

  .switcher button {
    min-width: 1.875rem;
    height: 1.625rem;
  }

  .legend {
    scrollbar-width: thin;
    scrollbar-color: var(--border) transparent;
  }

  .dot {
    background: oklch(var(--mark-l) var(--mark-c) var(--mark-h));
  }

  .pane-top h2 :global(svg) {
    color: var(--primary);
  }

  @container (width < 27rem) {
    .legend { gap: 0.75rem; }
    .group-name {
      position: absolute;
      clip-path: inset(50%);
    }
    .action-label { display: none; }
    .pane-top > div { gap: 0.25rem; }
    .tool { padding: 0 0.375rem; }
  }

  @container (width < 22rem) {
    .copy-label { display: none; }
  }
</style>
