import { expect, type Page, test } from "@playwright/test";

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

for (const [device, width] of [
  ["desktop", 1280],
  ["mobile", 390],
] as const) {
  test(`search while typing and come back to the results on ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/folders/Italian");
    const field = page.getByRole("textbox", { name: "Search recipes" });
    await field.click();
    // Opening the search page must not lose a letter.
    await page.keyboard.type("sesame");
    await expect(page.getByText("3 recipes in all folders")).toBeVisible();
    await expect(field).toHaveValue("sesame");
    await expect(field).toBeFocused();
    await expect(page).toHaveURL("/search?q=sesame");

    await page.reload();
    await expect(page.getByText("3 recipes in all folders")).toBeVisible();
    await page.getByRole("link", { name: "Miso Butter Mushrooms" }).click();
    await expect(heading(page, "Miso Butter Mushrooms")).toBeVisible();
    await page.goBack();
    await expect(field).toHaveValue("sesame");
    await expect(page.getByText("3 recipes in all folders")).toBeVisible();

    await page.goBack();
    await expect(heading(page, "Italian")).toBeVisible();
    await expect(field).toHaveValue("");
  });
}

// Keyboards for Japanese compose text, and those of phones often do so for any language.
for (const [device, width] of [
  ["desktop", 1280],
  ["mobile", 390],
] as const) {
  test(`composed text can start a search on ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/folders/Italian");
    const field = page.getByRole("textbox", { name: "Search recipes" });
    await field.click();
    const keyboard = await page.context().newCDPSession(page);
    for (const text of ["s", "se", "ses"]) {
      await keyboard.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
      await expect(page).toHaveURL(`/search?q=${text}`);
      await expect(field).toHaveValue(text);
    }
    await keyboard.send("Input.insertText", { text: "sesame" });
    await expect(field).toHaveValue("sesame");
    await expect(field).toBeFocused();
    await expect(page.getByText("3 recipes in all folders")).toBeVisible();
  });
}
