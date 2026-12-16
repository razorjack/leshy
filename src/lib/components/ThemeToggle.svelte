<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte'
  import { setTheme, themeSetting, type ThemeSetting } from '../theme.ts'

  const themes = [
    { setting: 'light', label: 'Light', icon: Sun },
    { setting: 'dark', label: 'Dark', icon: Moon },
    { setting: 'system', label: 'Follow system', icon: Monitor },
  ] as const
  let selected = $state<ThemeSetting>(themeSetting())
</script>

<div class="switcher" role="group" aria-label="Theme">
  {#each themes as theme (theme.setting)}
    <button
      type="button"
      title={theme.label}
      aria-label={theme.label}
      aria-pressed={selected === theme.setting}
      onclick={() => {
        selected = theme.setting
        setTheme(selected)
      }}
    >
      <theme.icon class="size-4" />
    </button>
  {/each}
</div>
