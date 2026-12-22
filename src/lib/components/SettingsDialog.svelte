<script lang="ts">
  import { onMount } from 'svelte'
  import { ChevronDown, SlidersHorizontal, X } from '@lucide/svelte'
  import userConfig from '../../../leshy.config.ts'
  import { session } from '../../state/session.svelte.ts'
  import { appVersion } from '../version.ts'
  import { randomSalt } from '../salt.ts'
  import { settingsDialog } from '../commands.svelte.ts'
  import { resolveConfig, fakeTypes } from '../../core/config.ts'
  import type { ConfigOverrides, CustomRule, FakeType, KeepRule } from '../../core/config.ts'
  import { packs } from '../../core/packs/index.ts'
  import { LOCALES, locales } from '../../core/generate/locales.ts'
  import type { LocaleSetting } from '../../core/types.ts'
  import * as Dialog from './ui/dialog/index.ts'
  import { Switch } from './ui/switch/index.ts'

  const desktop = import.meta.env.MODE === 'desktop'
  const demo = import.meta.env.MODE === 'demo'
  const SETTINGS_KEY = 'leshy-settings'
  // Pre-v1 storage: overrides and salt under two keys. Read once, then dropped.
  const LEGACY_KEYS = { overrides: 'leshy-overrides', salt: 'leshy-salt' }

  type StoredSettings = {
    v: 1
    disable?: string[]
    enable?: string[]
    countries?: string[]
    locale?: LocaleSetting
    semanticEnabled?: boolean
    salt?: string
    rules?: CustomRule[]
    keepRules?: KeepRule[]
  }

  const loadSettings = (): Partial<StoredSettings> => {
    try {
      const storedSettings = localStorage.getItem(SETTINGS_KEY)
      if (storedSettings) return JSON.parse(storedSettings) as StoredSettings

      const legacyOverrides = JSON.parse(
        localStorage.getItem(LEGACY_KEYS.overrides) ?? '{}',
      ) as Partial<StoredSettings>
      const legacySalt = localStorage.getItem(LEGACY_KEYS.salt)
      if (legacySalt) legacyOverrides.salt = legacySalt
      return legacyOverrides
    } catch {
      return {} // malformed storage reads as no settings
    }
  }

  // The worker resolves the same file; the UI must diff its toggles against
  // that baseline, or a detector enabled in the config shows as off here.
  const baseConfig = resolveConfig(userConfig)
  const detectorDefaults: Record<string, boolean> = Object.fromEntries(
    baseConfig.detectors.map((detector) => [detector.id, detector.enabled]),
  )

  let enabled = $state<Record<string, boolean>>({ ...detectorDefaults })
  let countries = $state<string[]>([...baseConfig.countries])
  let locale = $state<LocaleSetting>(baseConfig.locale)
  let semantic = $state(baseConfig.semantic.enabled)
  let salt = $state(userConfig.salt ?? randomSalt())
  let rules = $state<CustomRule[]>([])
  let keepRules = $state<KeepRule[]>([])

  // Deselecting a country takes its detectors out of the config, so the list
  // below shows exactly what is running rather than every rule Leshy ships.
  const detectors = $derived(resolveConfig(userConfig, { countries }).detectors)

  let detectorQuery = $state('')
  const filteredDetectors = $derived.by(() => {
    const query = detectorQuery.trim().toLowerCase()
    return detectors.filter(({ label, id }) => label.toLowerCase().includes(query) || id.toLowerCase().includes(query))
  })

  // Derive the serialisable overrides from the toggle state relative to the
  // built-in defaults, push them to the session (re-scrubs) and persist them.
  const currentOverrides = (): ConfigOverrides => {
    const disable = baseConfig.detectors
      .filter((detector) => detectorDefaults[detector.id] && !enabled[detector.id])
      .map((detector) => detector.id)
    const enable = baseConfig.detectors
      .filter((detector) => !detectorDefaults[detector.id] && enabled[detector.id])
      .map((detector) => detector.id)
    const overrides: ConfigOverrides = {
      disable,
      enable,
      countries,
      locale,
      semanticEnabled: semantic,
      rules,
      keepRules,
      salt,
    }
    return overrides
  }

  const apply = (debounce = false): void => {
    const overrides = currentOverrides()
    session.setOverrides(overrides, debounce)

    if (demo) return
    const stored: StoredSettings = { v: 1, ...overrides }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored))
    localStorage.removeItem(LEGACY_KEYS.overrides)
    localStorage.removeItem(LEGACY_KEYS.salt)
  }

  onMount(() => {
    if (demo) return apply()
    const saved = loadSettings()
    if (saved.salt) salt = saved.salt
    semantic = saved.semanticEnabled ?? baseConfig.semantic.enabled
    if (saved.countries) {
      countries = saved.countries.filter((id) => packs.some((pack) => pack.id === id))
    }
    if (saved.locale && (saved.locale === 'auto' || locales.includes(saved.locale))) {
      locale = saved.locale
    }
    rules = (saved.rules ?? []).filter(
      (rule) => validPattern(rule.pattern) && validPattern(rule.keys),
    )
    keepRules = (saved.keepRules ?? []).filter(
      (rule) => validPattern(rule.keys) && validPattern(rule.match),
    )
    for (const id of saved.disable ?? []) enabled[id] = false
    for (const id of saved.enable ?? []) enabled[id] = true
    apply()
  })

  // Typing a salt would otherwise re-scrub (model pass included) per keystroke.
  // An empty field would fall back to the public salt, so it changes nothing
  // until a new value is typed.
  const setSalt = (newSalt: string): void => {
    if (!newSalt) return
    salt = newSalt
    apply(true)
  }

  // A regex the worker cannot compile would fail every scrub, so it never
  // leaves the form. Ids are unique per browser; nothing else keys on them.
  const validPattern = (pattern: string | undefined): boolean => {
    if (!pattern) return true
    try {
      new RegExp(pattern)
      return true
    } catch {
      return false
    }
  }
  const patternStatus = (pattern: string, keys: string) => {
    const invalidPattern = !validPattern(pattern)
    const invalidKey = !validPattern(keys)
    const invalid = invalidPattern || invalidKey
    const ready = !invalid && (pattern !== '' || keys !== '')
    return { invalidPattern, invalidKey, invalid, ready }
  }

  const nextId = (prefix: string): string => {
    let highestId = 0
    for (const rule of [...rules, ...keepRules]) {
      const numericId = Number(rule.id.split('-')[1]) || 0
      highestId = Math.max(highestId, numericId)
    }
    return `${prefix}-${highestId + 1}`
  }

  let draft = $state({ label: '', pattern: '', keys: '', type: 'secret' as FakeType })
  const draftStatus = $derived(patternStatus(draft.pattern, draft.keys))
  const addRule = (): void => {
    if (!draftStatus.ready) return
    const rule: CustomRule = {
      id: nextId('rule'),
      label: draft.label.trim() || draft.pattern || draft.keys,
      type: draft.type,
      enabled: true,
    }
    if (draft.pattern) rule.pattern = draft.pattern
    if (draft.keys) rule.keys = draft.keys
    rules = [...rules, rule]
    draft = { label: '', pattern: '', keys: '', type: draft.type }
    apply()
  }

  let keepDraft = $state({ label: '', keys: '', match: '' })
  const keepStatus = $derived(patternStatus(keepDraft.match, keepDraft.keys))
  const addKeep = (): void => {
    if (!keepStatus.ready) return
    const keepRule: KeepRule = {
      id: nextId('keep'),
      label: keepDraft.label.trim() || keepDraft.keys || keepDraft.match,
      enabled: true,
    }
    if (keepDraft.keys) keepRule.keys = keepDraft.keys
    if (keepDraft.match) keepRule.match = keepDraft.match
    keepRules = [...keepRules, keepRule]
    keepDraft = { label: '', keys: '', match: '' }
    apply()
  }

  const field =
    'min-w-0 w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive'
  const addButton =
    'shrink-0 rounded-md border border-input px-3 py-1.5 text-xs font-medium enabled:hover:bg-muted disabled:opacity-50'
  const ruleLabel = 'flex min-w-0 flex-col gap-1 text-xs text-muted-foreground'
  const disclosure = 'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted focus-visible:outline-ring'
  const row = 'flex items-center justify-between gap-4 px-3 py-2'

  const setDetector = (id: string, isEnabled: boolean): void => {
    enabled[id] = isEnabled
    apply()
  }

  const setCountry = (id: string, isSelected: boolean): void => {
    if (isSelected) countries = [...countries, id]
    else countries = countries.filter((country) => country !== id)
    apply()
  }

  const describeRule = (rule: CustomRule): string => {
    const descriptions: string[] = []
    if (rule.pattern) descriptions.push(`/${rule.pattern}/`)
    if (rule.keys) descriptions.push(`key /${rule.keys}/i`)
    return `${descriptions.join(' · ')} → ${rule.type}`
  }

  const describeKeepRule = (rule: KeepRule): string => {
    const descriptions: string[] = []
    if (rule.keys) descriptions.push(`key /${rule.keys}/i`)
    if (rule.match) descriptions.push(`value /${rule.match}/`)
    return descriptions.join(' · ')
  }

  const setRuleEnabled = (rule: CustomRule | KeepRule, isEnabled: boolean): void => {
    rule.enabled = isEnabled
    apply()
  }

  const removeRule = (id: string): void => {
    rules = rules.filter((rule) => rule.id !== id)
    apply()
  }

  const removeKeepRule = (id: string): void => {
    keepRules = keepRules.filter((rule) => rule.id !== id)
    apply()
  }
</script>

{#snippet selectArrow()}
  <ChevronDown aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 forced-colors:hidden" />
{/snippet}

{#snippet ruleHint(status: ReturnType<typeof patternStatus>)}
  {#if status.invalid}
    <span role="alert" class="text-xs text-destructive">Invalid regular expression</span>
  {:else if !status.ready}
    <span class="text-xs text-muted-foreground">Enter at least one pattern.</span>
  {/if}
{/snippet}

{#snippet savedRule(rule: CustomRule | KeepRule, description: string, remove: (id: string) => void)}
  <li class={row}>
    <span class="flex min-w-0 flex-col">
      <span class="truncate text-sm" title={rule.label}>{rule.label}</span>
      <span class="truncate font-mono text-xs text-muted-foreground" title={description}>
        {description}
      </span>
    </span>
    <span class="flex shrink-0 items-center gap-4">
      <Switch
        checked={rule.enabled}
        onCheckedChange={(value) => setRuleEnabled(rule, value)}
        aria-label={rule.label}
      />
      <button
        type="button"
        class="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
        aria-label="Remove {rule.label}"
        onclick={() => remove(rule.id)}
      >
        <X class="size-4" aria-hidden="true" />
      </button>
    </span>
  </li>
{/snippet}

<Dialog.Root bind:open={settingsDialog.open}>
  <Dialog.Trigger
    class="tool settings"
    aria-label="Settings"
  >
    <SlidersHorizontal class="size-4" /> <span class="hidden sm:inline">Settings</span>
  </Dialog.Trigger>
  <Dialog.Content class="max-h-[85svh] max-w-lg w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-lg">
    <Dialog.Header class="gap-1 border-b px-4 py-3 sm:px-6">
      <div class="flex items-baseline gap-3 pr-7">
        <Dialog.Title class="text-xl font-semibold tracking-tight">Settings</Dialog.Title>
        {#if desktop}
          <span class="text-sm text-muted-foreground">Leshy {appVersion}</span>
        {/if}
      </div>
      <Dialog.Description>
        {#if demo}
          Settings reset when you close the demo.
        {:else if desktop}
          Everything runs locally. Toggles, rules and salt stay on this device.
        {:else}
          Everything runs locally. Toggles, rules and salt are stored only in this browser.
        {/if}
      </Dialog.Description>
    </Dialog.Header>

    <div class="min-w-0 space-y-5 overflow-y-auto p-4 [scrollbar-width:thin] [scrollbar-color:var(--input)_transparent] sm:px-6 sm:pb-6">
      <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
        <label for="salt" class="text-sm font-medium min-[440px]:col-span-full">Salt</label>
        <input
          id="salt"
          type="text"
          value={salt}
          spellcheck="false"
          autocomplete="off"
          class="min-w-0 max-[440px]:col-span-full max-[440px]:row-start-2 max-[440px]:text-xs rounded-lg border border-input bg-card px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          oninput={(event) => setSalt(event.currentTarget.value)}
          onblur={(event) => (event.currentTarget.value = salt)}
        />
        <button type="button" class="{addButton} self-stretch" onclick={() => setSalt(randomSalt())}>
          New salt
        </button>
        <span class="col-span-full text-xs text-muted-foreground">
          {demo ? 'Random for each demo session.' : 'Random for each install.'} Use the same salt on
          another device for consistent replacements. Keep it private. Anyone with the salt
          can test guesses against your scrubbed text.
        </span>
      </div>

      <div class="flex flex-col gap-1">
        <label for="locale" class="text-sm font-medium">Locale</label>
        <div class="relative">
          <select
            id="locale"
            value={locale}
            aria-describedby="locale-help"
            class="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onchange={(event) => {
              locale = event.currentTarget.value as LocaleSetting
              apply()
            }}
          >
            <option value="auto">Automatic (from the text)</option>
            {#each locales as localeId (localeId)}
              <option value={localeId}>{LOCALES[localeId].label}</option>
            {/each}
          </select>
          {@render selectArrow()}
        </div>
        <span id="locale-help" class="text-xs text-muted-foreground">Sets the language of generated replacements.</span>
      </div>

      <div class="divide-y divide-border rounded-xl border border-border bg-card">
        <div class="flex items-center justify-between gap-4 px-3 py-3">
          <div>
            <label for="semantic-model" class="text-sm font-medium">Semantic model</label>
            <p id="semantic-help" class="text-xs text-muted-foreground">Detects names, addresses and organizations in free text.</p>
          </div>
          <Switch
            id="semantic-model"
            aria-describedby="semantic-help"
            checked={semantic}
            onCheckedChange={(value) => {
              semantic = value
              apply()
            }}
          />
        </div>

        <details class="group">
          <summary class={disclosure}>
            Countries
            <span class="ml-auto text-xs font-normal text-muted-foreground">{countries.length} of {packs.length} selected</span>
            <ChevronDown class="mx-2 size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p class="px-3 pb-2 text-xs text-muted-foreground">Turn on local rules for national IDs, addresses and field names.</p>
          <ul class="divide-y divide-border border-t">
            {#each packs as pack (pack.id)}
              <li class={row}>
                <span class="flex min-w-0 flex-col">
                  <span class="text-sm">{pack.label}</span>
                  <span class="flex flex-wrap gap-x-3 font-mono text-xs text-muted-foreground">
                    {#each pack.detectors as detector (detector.id)}
                      <span class="wrap-anywhere">{detector.id}</span>
                    {/each}
                  </span>
                </span>
                <Switch
                  checked={countries.includes(pack.id)}
                  onCheckedChange={(value) => setCountry(pack.id, value)}
                  aria-label={pack.label}
                />
              </li>
            {/each}
          </ul>
        </details>

        <details class="group" ontoggle={() => (detectorQuery = '')}>
          <summary class={disclosure}>
            Detectors
            <span class="ml-auto text-xs font-normal text-muted-foreground">{detectors.filter((detector) => enabled[detector.id]).length} of {detectors.length} enabled</span>
            <ChevronDown class="mx-2 size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div class="px-3 pb-3">
            <input
              type="search"
              class={field}
              aria-label="Filter detectors"
              placeholder="Filter by name or ID"
              bind:value={detectorQuery}
              spellcheck="false"
              autocomplete="off"
            />
          </div>
          <ul class="divide-y divide-border border-t">
            {#each filteredDetectors as detector (detector.id)}
              <li class={row}>
                <span class="flex min-w-0 flex-col wrap-anywhere">
                  <span class="text-sm">{detector.label}</span>
                  <span class="font-mono text-xs text-muted-foreground">{detector.id}</span>
                </span>
                <Switch
                  checked={enabled[detector.id]}
                  onCheckedChange={(value) => setDetector(detector.id, value)}
                  aria-label={detector.label}
                />
              </li>
            {:else}
              <li class="p-3 text-sm text-muted-foreground">No matching detectors</li>
            {/each}
          </ul>
        </details>
      </div>

      <section aria-labelledby="rules-title" class="space-y-2">
        <div class="space-y-1">
          <h3 id="rules-title" class="text-sm font-medium">Your rules</h3>
          <p class="text-xs text-muted-foreground">
            Replace text that matches a regular expression or values under matching keys.
            Either pattern can trigger a replacement.
          </p>
        </div>
        {#if rules.length > 0}
          <ul class="divide-y divide-border rounded-xl border border-border bg-card">
            {#each rules as rule (rule.id)}
              {@render savedRule(rule, describeRule(rule), removeRule)}
            {/each}
          </ul>
        {/if}
        <div class="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-3 min-[480px]:grid-cols-2">
          <label class={ruleLabel}>
            Label
            <input type="text" placeholder="Optional" class={field} bind:value={draft.label} />
          </label>
          <label class={ruleLabel}>
            Replacement type
            <span class="relative text-foreground">
              <select class={field} bind:value={draft.type}>
                {#each fakeTypes as fakeType (fakeType)}
                  <option value={fakeType}>{fakeType}</option>
                {/each}
              </select>
              {@render selectArrow()}
            </span>
          </label>
          <label class={ruleLabel}>
            Text pattern
            <input
              type="text"
              placeholder={String.raw`\bTKT-\d{6}\b`}
              class="{field} font-mono"
              spellcheck="false"
              aria-invalid={draftStatus.invalidPattern}
              bind:value={draft.pattern}
            />
          </label>
          <label class={ruleLabel}>
            Key pattern
            <input
              type="text"
              placeholder="^badge_no$"
              class="{field} font-mono"
              spellcheck="false"
              aria-invalid={draftStatus.invalidKey}
              bind:value={draft.keys}
            />
          </label>
          <div class="col-span-full flex items-center justify-between gap-2">
            {@render ruleHint(draftStatus)}
            <button type="button" class="{addButton} ml-auto" disabled={!draftStatus.ready} onclick={addRule}>
              Add rule
            </button>
          </div>
        </div>
      </section>

      <section aria-labelledby="keep-title" class="space-y-2">
        <div class="space-y-1">
          <h3 id="keep-title" class="text-sm font-medium">Keep as is</h3>
          <p class="text-xs text-muted-foreground">
            Keep matching values unchanged. If you enter both patterns, both must match.
            A validated ID can still be replaced.
          </p>
        </div>
        {#if keepRules.length > 0}
          <ul class="divide-y divide-border rounded-xl border border-border bg-card">
            {#each keepRules as keepRule (keepRule.id)}
              {@render savedRule(keepRule, describeKeepRule(keepRule), removeKeepRule)}
            {/each}
          </ul>
        {/if}
        <div class="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-3 min-[480px]:grid-cols-2">
          <label class="{ruleLabel} col-span-full">
            Label
            <input type="text" placeholder="Optional" class={field} bind:value={keepDraft.label} />
          </label>
          <label class={ruleLabel}>
            Key pattern
            <input
              type="text"
              placeholder="^build_ref$"
              class="{field} font-mono"
              spellcheck="false"
              aria-invalid={keepStatus.invalidKey}
              bind:value={keepDraft.keys}
            />
          </label>
          <label class={ruleLabel}>
            Value pattern
            <input
              type="text"
              placeholder="^v\d+\."
              class="{field} font-mono"
              spellcheck="false"
              aria-invalid={keepStatus.invalidPattern}
              bind:value={keepDraft.match}
            />
          </label>
          <div class="col-span-full flex items-center justify-between gap-2">
            {@render ruleHint(keepStatus)}
            <button type="button" class="{addButton} ml-auto" disabled={!keepStatus.ready} onclick={addKeep}>
              Add rule
            </button>
          </div>
        </div>
      </section>
    </div>
  </Dialog.Content>
</Dialog.Root>

<style>
  @media (forced-colors: none) {
    select {
      appearance: none;
      padding-right: 2.25rem;
    }
  }
</style>
