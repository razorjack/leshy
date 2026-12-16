<script lang="ts">
  import { Braces, FileCode2, FolderOpen, Trash2 } from '@lucide/svelte'
  import EditorPreview from './EditorPreview.svelte'
  import { example } from '../example.ts'
  import { session } from '../../state/session.svelte.ts'
  import { numberLines, splitInput } from '../segments.ts'
  import { markClass } from '../marks.ts'
  import { openFile, registerFileInput } from '../commands.svelte.ts'

  // A paste scrubs immediately; typing is debounced. `onpaste` fires before the
  // value updates, so flag it and let the following `oninput` run immediately.
  let pasted = false
  let replace = false
  let selected = $state("")

  const redact = () => {
    session.redact(selected)
    selected = ""
    if (area) area.setSelectionRange(area.selectionEnd, area.selectionEnd)
  }

  let area = $state<HTMLTextAreaElement>()
  let mirror = $state<HTMLDivElement>()
  let picker = $state<HTMLInputElement>()
  let dragging = $state(false)

  // A big log is a file, not a paste. Reading it here keeps it in the tab.
  const openFiles = (files: FileList | null | undefined): void => {
    const file = files?.[0]
    if (file) void session.openFile(file)
  }

  // Source ranges index the input they were computed from, so while an edit is
  // in flight the mirror shows the new text unmarked instead of smearing the
  // previous run's highlights over it.
  const marks = $derived(session.input === session.scrubbedFrom ? session.replacements : [])
  const segments = $derived(numberLines(splitInput(session.input, marks)))

  const numbered = $derived(segments[0]?.kind === 'line')
  const lines = $derived(session.input ? 1 + (session.input.match(/\r\n?|\n/g)?.length ?? 0) : 0)

  $effect(() => registerFileInput(picker))
  $effect(() => {
    if (!session.input) selected = ""
  })

  const sync = (): void => {
    if (!mirror || !area) return
    mirror.scrollTop = area.scrollTop
    mirror.scrollLeft = area.scrollLeft
  }

  // A mirror whose text shrinks past its scroll offset has that offset clamped,
  // and it would stay clamped once the text grows back.
  $effect(() => {
    void segments
    sync()
  })
</script>

<!-- Dropping anywhere on the page opens the file: the target is the app, not a box. -->
<svelte:window
  ondragover={(event) => {
    event.preventDefault()
    dragging = true
  }}
  ondragleave={(event) => {
    if (event.relatedTarget === null) dragging = false
  }}
  ondrop={(event) => {
    event.preventDefault()
    dragging = false
    openFiles(event.dataTransfer?.files)
  }}
/>

<section class="pane" class:dragging>
  <div class="pane-top">
    <h2><FileCode2 /> Original</h2>
    <div class="flex items-center gap-1">
      {#if session.input}
        <button type="button" class="tool" aria-label="Clear text" title="Clear text" onclick={() => session.setInput('')}>
          <Trash2 class="size-4" />
        </button>
        <span class="h-4 w-px bg-border"></span>
      {/if}
      <button type="button" class="tool -mr-2" onclick={openFile}>
        <FolderOpen class="size-4" /> Open file
      </button>
    </div>
    <input
      bind:this={picker}
      type="file"
      class="hidden"
      onchange={(event) => {
        openFiles(event.currentTarget.files)
        event.currentTarget.value = ''
      }}
    />
  </div>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <!--
      The mirror: the same text in the same box one layer down, its own glyphs
      invisible, carrying the highlights a textarea cannot hold. Everything that
      moves a line break has to match the textarea exactly — font, padding, wrap
      rules, and the width a scrollbar takes away, which is why both scroll and
      the mirror's own scrollbar sits hidden behind the textarea's. The trailing
      newline matches the empty last line a textarea keeps for the caret.
    -->
    <!-- prettier-ignore -->
    <div
      bind:this={mirror}
      aria-hidden="true"
      class:numbered
      class="pointer-events-none absolute inset-0 overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words editor text-transparent"
      >{#each segments as segment}{#if segment.kind === 'line'}<span aria-hidden="true" class="line-number" data-line={segment.number}></span>{:else if segment.kind === 'text'}{segment.text}{:else}<mark
            class="{markClass(segment.replacement.type)} box-decoration-clone rounded-xs bg-mark text-transparent underline decoration-mark-border decoration-dotted underline-offset-2"
            >{segment.text}</mark
          >{/if}{/each}{'\n'}</div>
    <!--
      Nothing but Leshy may read what is pasted here (invariant 1). CSP does not
      cover the browser itself: Chrome's enhanced spell check uploads the text of
      a spellchecked field to Google, and Grammarly-style extensions read it out
      of the DOM. The Electron shell disables spellcheck on the whole session
      (electron/main.ts); the PWA has to say so per field.
    -->
    <textarea
      bind:this={area}
      class:numbered
      class="relative flex-1 resize-none overflow-y-auto whitespace-pre-wrap break-words bg-transparent editor outline-none"
      aria-label="Original text"
      spellcheck="false"
      autocapitalize="off"
      autocorrect="off"
      autocomplete="off"
      data-gramm="false"
      data-gramm_editor="false"
      data-enable-grammarly="false"
      value={session.input}
      onselect={(event) => {
        const { value, selectionStart, selectionEnd } = event.currentTarget
        selected = value.slice(selectionStart, selectionEnd)
      }}
      onscroll={sync}
      onpaste={({ currentTarget }) => {
        pasted = true
        replace = currentTarget.selectionStart === 0 && currentTarget.selectionEnd === currentTarget.value.length
      }}
      oninput={(event) => {
        selected = ""
        session.setInput(event.currentTarget.value, pasted, replace)
        replace = false
        pasted = false
      }}
    ></textarea>
    {#if !session.input || dragging}
      <div class="empty-state pointer-events-none absolute inset-0" class:bg-card={dragging}>
        <EditorPreview />
        <div>
          <h3>{dragging ? 'Drop your file here' : 'Paste text or drop a file'}</h3>
          <p>JSON, logs, stack traces, or plain text</p>
        </div>
        {#if !dragging}
          <button type="button" class="tool pointer-events-auto mt-5 border border-border" onclick={() => session.setInput(example, true)}>
            <Braces class="size-4" /> Try an example
          </button>
        {/if}
      </div>
    {/if}
  </div>
  <div class="pane-bottom">
    <span class="shrink-0">{lines.toLocaleString()} {lines === 1 ? 'line' : 'lines'} <span class="mx-1.5">·</span> {session.input.length.toLocaleString()} chars</span>
    {#if selected.trim() && session.input.includes(selected)}
      <button type="button" class="tool text-primary" title="Replace every exact match in this document" onclick={redact}>Redact all matches</button>
    {:else if session.fileName}
      <span class="truncate" title={session.fileName}>{session.fileName}</span>
    {:else}
      <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-primary"></span> Auto-scrub</span>
    {/if}
  </div>
</section>

<style>
  .pane:has(textarea:focus-visible), .dragging {
    border-color: var(--ring);
  }

  .empty-state button {
    align-self: start;
    background: var(--chrome);
    box-shadow: var(--shadow);
    color: var(--foreground);
  }

  .empty-state button:hover {
    background: var(--accent);
  }

  @media (max-width: 47.999rem), (max-height: 36rem) {
    .empty-state button { align-self: center; margin-top: 0.75rem; }
  }
</style>
