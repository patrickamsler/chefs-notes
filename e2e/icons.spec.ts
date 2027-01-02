import { expect, test } from "@playwright/test";
import { ICON_NAMES } from "../web/src/components/shared/icon-names.ts";

test("the icon font is small and has every icon", async ({ page }) => {
  const fontSizes: Promise<number>[] = [];
  page.on("response", (response) => {
    if (/icons|symbols/.test(response.url())) fontSizes.push(response.body().then((body) => body.length));
  });
  await page.goto("/");
  // A name that the font doesn't have is written in letters, which are not exactly as wide as one icon.
  const widths = await page.evaluate(async (names) => {
    const font = '100px "Material Symbols Rounded"';
    await document.fonts.load(font);
    const context = document.createElement("canvas").getContext("2d")!;
    context.font = font;
    return names.map((name) => [name, context.measureText(name).width]);
  }, ICON_NAMES);

  expect(widths).toEqual(ICON_NAMES.map((name) => [name, 100]));
  expect(fontSizes).toHaveLength(1);
  expect(await fontSizes[0]).toBeLessThan(50_000);
});
