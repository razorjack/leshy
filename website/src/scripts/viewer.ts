/** Switches the example's format and version, and shows where the value under the pointer repeats. */
export const startViewer = (viewer: HTMLElement): void => {
  const title = viewer.querySelector<HTMLElement>("[data-title]")!;
  const texts = [...viewer.querySelectorAll<HTMLElement>("[data-format]")];

  const show = (format: string, view: string): void => {
    for (const text of texts)
      text.hidden = text.dataset["format"] !== format || text.dataset["view"] !== view;
  };
  const formats = startChoice(viewer.querySelector(".formats")!, (button) => {
    title.textContent = button.textContent!.trim();
    show(button.value, views.chosen());
  });
  const views = startChoice(viewer.querySelector(".switcher")!, (button) =>
    show(formats.chosen(), button.value),
  );

  viewer.addEventListener("pointerover", ({ target }) => {
    const mark = (target as Element).closest(".mark");
    const value = mark?.textContent;
    for (const other of viewer.querySelectorAll(".mark"))
      other.classList.toggle("same-value", other.textContent === value);
  });
};

/** A row of buttons of which one is pressed. */
const startChoice = (group: Element, choose: (button: HTMLButtonElement) => void) => {
  const buttons = [...group.querySelectorAll("button")];
  for (const button of buttons)
    button.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      choose(button);
    });
  return {
    chosen: () => buttons.find((button) => button.getAttribute("aria-pressed") === "true")!.value,
  };
};
