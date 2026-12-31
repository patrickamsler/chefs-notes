import { expect, test } from "@playwright/test";

test("browse, change the servings, cook and run a timer", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("link", { name: "Italian" }).click();
  await page.getByRole("link", { name: "Late-Summer Panzanella" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Late-Summer Panzanella" })).toBeVisible();

  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: "Start cooking" }).click();
  await expect(page.getByText("6 servings (written for 4)")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bread" })).toBeVisible();
  await expect(page.getByText("600 g")).toBeVisible();

  const timers = page.getByRole("region", { name: "Timers" });
  await page.getByRole("button", { name: "Start timer, 8–10 minutes" }).click();
  await expect(timers).toContainText(/Bread, step 1(8:00|7:5\d)/);

  // A reload stays at the step, and the timer goes on.
  await page.getByRole("button", { name: "Next step" }).click();
  await page.clock.fastForward("03:00");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dressing" })).toBeVisible();
  await expect(timers).toContainText(/Bread, step 1(5:00|4:5\d)/);

  // The browser's back button leaves cooking mode.
  await page.goBack();
  await expect(page.getByRole("button", { name: "Start cooking" })).toBeVisible();
  await page.getByRole("link", { name: "Italian" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Italian" })).toBeVisible();
  await page.clock.fastForward("06:00");
  await expect(timers).toContainText("Bread, step 1 is done0:00");

  await timers.getByRole("button", { name: "Go to Bread, step 1" }).click();
  await expect(page.getByRole("heading", { name: "Bread" })).toBeVisible();
  await timers.getByRole("button", { name: "Remove timer" }).click();
  await expect(timers).toHaveCount(0);

  for (let step = 1; step < 4; step++) await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Late-Summer Panzanella" })).toBeVisible();
});
