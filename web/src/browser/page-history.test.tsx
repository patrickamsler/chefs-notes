import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { answer, folder, goBack, openPage, recipe, step } from "../test-helpers.tsx";

const COMPOSED = "Crème.cook".normalize("NFC");
const DECOMPOSED = COMPOSED.normalize("NFD");

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });
const progress = () => screen.getByRole("progressbar").getAttribute("aria-label");

function answerRecipe(path: string, address = path): void {
  const steps = ["Boil.", "Stir.", "Serve."].map((value, index) =>
    step([{ type: "text", value }], { number: index + 1 }),
  );
  const body = recipe({ path, title: "Dessert", sections: [{ name: null, blocks: steps }] });
  answer(`/api/recipes/${encodeURIComponent(address)}`, body);
}

function saveTimer(path: string): void {
  const timer = { id: 1, recipe: path, step: 2, label: "Dessert, step 2", state: "paused", left: 60_000 };
  localStorage.setItem("timers", JSON.stringify([timer]));
}

/** Opens the recipe at an address that writes the accent differently than its file name. */
async function openOtherSpelling() {
  answerRecipe(DECOMPOSED, COMPOSED);
  answerRecipe(DECOMPOSED);
  openPage(`/recipes/${encodeURIComponent(COMPOSED)}`);
  await heading("Dessert");
  return vi.spyOn(globalThis, "fetch");
}

test("cooking doesn't load the recipe again when its address writes an accent differently", async () => {
  const request = await openOtherSpelling();
  click("Start cooking");
  click("Next step");
  click("Next step");
  expect(progress()).toBe("Step 3 of 3 in the whole recipe");
  click("Finish");
  await heading("Dessert");
  expect(request).not.toHaveBeenCalled();
});

test("a timer of the open recipe doesn't load it again when its address writes an accent differently", async () => {
  saveTimer(DECOMPOSED);
  const request = await openOtherSpelling();
  click("Go to Dessert, step 2");
  expect(progress()).toBe("Step 2 of 3 in the whole recipe");
  click("Exit cooking mode");
  await heading("Dessert");
  expect(request).not.toHaveBeenCalled();
});

test("going back once leaves cooking mode from any step", async () => {
  answerRecipe("Dessert.cook");
  openPage("/recipes/Dessert.cook");
  await heading("Dessert");
  click("Start cooking");
  click("Next step");
  click("Next step");
  goBack();
  expect(screen.getByRole("button", { name: "Start cooking" })).toBeTruthy();
});

test("a timer opened from a folder ends on its recipe, and going back leads to the folder", async () => {
  saveTimer("Dessert.cook");
  answerRecipe("Dessert.cook");
  answer("/api/folders/Asian", folder({ path: "Asian", recipeCount: 1 }));
  openPage("/folders/Asian");
  await heading("Asian");
  click("Go to Dessert, step 2");
  await screen.findByRole("progressbar");
  click("Next step");
  click("Finish");
  await heading("Dessert");
  goBack();
  await heading("Asian");
});

test("going back after clearing a bookmarked search doesn't return to the search", async () => {
  answer("/api/folders", folder({ recipeCount: 1 }));
  answer("/api/folders/Asian", folder({ path: "Asian", recipeCount: 1 }));
  answer("/api/search?q=tofu", { query: "tofu", recipes: [] });
  openPage("/folders/Asian", "/search?q=tofu");
  await heading("Search");
  fireEvent.click(screen.getAllByRole("button", { name: "Clear search" })[0]!);
  await heading("Recipes");
  goBack();
  await heading("Asian");
});
