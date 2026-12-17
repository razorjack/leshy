<script lang="ts">
  import type { LeftoverReason } from '../../core/types.ts'
  import { session } from '../../state/session.svelte.ts'

  const reasons: Record<LeftoverReason, string> = {
    number: 'long number',
    token: 'random-looking text',
    email: 'possible email',
    'birth-date': 'date near a birth word',
  }
</script>

<section aria-label="Values to review" class="flex flex-col gap-2 border-b border-border px-6 py-3 text-sm">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <span>These values stayed in the text. Redact the sensitive ones before sharing.</span>
    <label class="flex items-center gap-2"><input type="checkbox" bind:checked={session.reviewed} /> Reviewed</label>
  </div>
  <ul class="flex max-h-32 flex-wrap gap-1.5 overflow-auto text-xs">
    {#each session.leftovers as leftover (leftover.text)}
      <li>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md border border-border px-1.5 py-0.5 hover:border-primary hover:text-primary"
          title="{reasons[leftover.reason]} · click to redact every occurrence"
          onclick={() => session.redact(leftover.text)}
        >
          <span class="max-w-48 truncate font-mono">{leftover.text}</span>
          {#if leftover.count > 1}<span class="text-muted-foreground">×{leftover.count}</span>{/if}
          <span class="text-muted-foreground">Redact</span>
        </button>
      </li>
    {/each}
  </ul>
</section>
