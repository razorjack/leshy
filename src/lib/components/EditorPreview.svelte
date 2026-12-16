<script lang="ts">
  import { ClipboardPaste, ShieldCheck } from '@lucide/svelte'

  let { scrubbed = false }: { scrubbed?: boolean } = $props()
</script>

<div class="preview" aria-hidden="true">
  <svg width="84" height="62" viewBox="0 0 84 62" fill="none">
    <rect x="1" y="1" width="82" height="60" rx="8" fill="var(--card)" stroke="var(--border)" stroke-width="1.5" />
    <g stroke="currentColor" stroke-linecap="round" stroke-width="4">
      <path d="M14 15h13M35 15h23M22 26h12M22 37h7M14 48h25" />
      <path d="M42 26h25" class:mark-contact={scrubbed} />
      <path d="M37 37h14" class:mark-identity={scrubbed} />
    </g>
  </svg>
  <span>
    {#if scrubbed}
      <ShieldCheck class="size-5" />
    {:else}
      <ClipboardPaste class="size-5" />
    {/if}
  </span>
</div>

<style>
  .preview {
    position: relative;
    align-self: end;
    margin-bottom: 1.5rem;
    color: var(--input);
  }

  .preview::before {
    content: "";
    position: absolute;
    inset: -2.5rem -5rem;
    background: radial-gradient(var(--muted-foreground) 0.85px, transparent 1px) center / 12px 12px;
    mask: radial-gradient(ellipse, black 10%, transparent 70%);
    opacity: 0.45;
  }

  svg {
    position: relative;
  }

  .mark-contact,
  .mark-identity {
    stroke: oklch(var(--mark-l) var(--mark-c) var(--mark-h));
  }

  span {
    display: grid;
    place-items: center;
    position: absolute;
    right: -0.5rem;
    bottom: -0.5rem;
    width: 2rem;
    height: 2rem;
    color: var(--primary);
    background: var(--secondary);
    border-radius: 0.5625rem;
    box-shadow: 0 0 0 3px var(--card);
  }

  @media (max-width: 47.999rem), (max-height: 36rem) {
    .preview { display: none; }
  }
</style>
