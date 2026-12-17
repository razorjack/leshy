import { initTheme, setTheme, type ThemeSetting, themeSetting } from "../../../src/lib/theme.ts";

/** Runs the app's theme code on the page: one choice for the colors and the screenshots. */
export const startThemeSwitch = (group: HTMLElement): void => {
  const buttons = [...group.querySelectorAll("button")];
  const showChoice = (setting: ThemeSetting): void => {
    for (const button of buttons)
      button.setAttribute("aria-pressed", String(button.value === setting));
  };

  initTheme();
  showChoice(themeSetting());
  for (const button of buttons)
    button.addEventListener("click", () => {
      const setting = button.value as ThemeSetting;
      setTheme(setting);
      showChoice(setting);
    });
  // The hidden theme's screenshots are lazy, so they load before they are asked for.
  group.addEventListener("pointerenter", loadBothThemes, { once: true });
  group.addEventListener("focusin", loadBothThemes, { once: true });
};

const loadBothThemes = (): void => {
  for (const image of document.querySelectorAll<HTMLImageElement>(":is(.for-light, .for-dark) img"))
    image.loading = "eager";
};
