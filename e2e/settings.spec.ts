import { expect, test } from "@playwright/test";

test.skip(!!process.env["LESHY_EXECUTABLE"], "Uses an isolated browser profile");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
});

test("Settings filters detectors without changing their saved switches", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Settings" });
  const semantic = dialog.getByRole("switch", { name: "Semantic model" });
  await expect(semantic).toBeChecked();
  await dialog.getByText("Semantic model", { exact: true }).click();
  await expect(semantic).not.toBeChecked();

  const detectors = dialog.locator("summary").filter({ hasText: "Detectors" });
  await detectors.click();
  const search = dialog.getByRole("searchbox", { name: "Filter detectors" });
  await search.fill("DE-PHONE");
  const phone = dialog.getByRole("switch", { name: "Phone number (DE)" });
  await phone.click();
  await search.fill("no matches here");
  await expect(dialog.getByText("No matching detectors")).toBeVisible();
  await detectors.click();
  await detectors.click();
  await expect(search).toHaveValue("");
  await search.fill("phone number");
  await expect(phone).not.toBeChecked();
  await dialog.locator("summary").filter({ hasText: "Countries" }).click();
  const country = dialog.getByRole("switch", { name: "Germany" });
  await country.click();
  await expect(phone).toHaveCount(0);
  await country.click();
  await expect(phone).not.toBeChecked();
});

test("Rule forms only report invalid expressions and keep Close in view", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 620 });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByLabel("Locale").selectOption("pl");
  await dialog.getByLabel("Replacement type").selectOption("identifier");
  for (const [section, field, example] of [
    ["Your rules", "Text pattern", String.raw`\bTKT-\d{6}\b`],
    ["Keep as is", "Key pattern", "^build_ref$"],
  ] as const) {
    const form = dialog.getByRole("region", { name: section });
    const add = form.getByRole("button", { name: "Add rule" });
    await expect(add).toBeDisabled();
    const pattern = form.getByLabel(field);
    await expect(pattern).toHaveAttribute("placeholder", example);
    await pattern.fill("[");
    await expect(pattern).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByRole("alert")).toBeVisible();
    await expect(add).toBeDisabled();
    await pattern.fill(example);
    await add.click();
    await expect(form.getByRole("alert")).toHaveCount(0);
    await expect(add).toBeDisabled();
    const toggle = form.getByRole("switch", { name: example });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await form.getByRole("button", { name: "Remove " + example }).click();
    await expect(toggle).toHaveCount(0);
  }
  const close = dialog.getByRole("button", { name: "Close" });
  await expect(close).toBeInViewport();
  await close.click();
  await expect(dialog).toHaveCount(0);
});
