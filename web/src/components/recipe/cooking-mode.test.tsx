import { fireEvent, screen, within } from "@testing-library/react";
import type { Ingredient, Recipe, StepItem } from "server";
import { expect, test, vi } from "vitest";
import { answer, openPage, recipe, step } from "../../test-helpers.tsx";

const text = (value: string): StepItem => ({ type: "text", value });
const note = (value: string) => ({
  type: "note" as const,
  runs: [{ value, strong: false, emphasis: false, link: null }],
});
const bread: Ingredient = {
  name: "bread",
  amount: { quantity: { type: "number", text: "400", value: 400 }, unit: "g", fixed: false },
  preparation: "torn",
  optional: false,
};

const salad: Partial<Recipe> = {
  path: "Italian/Salad.cook",
  title: "Panzanella",
  servings: 4,
  sections: [
    {
      name: "Bread",
      blocks: [
        note("Use old bread."),
        step([text("Toast the "), { type: "ingredient", recipe: null, ...bread }, text(".")]),
      ],
    },
    {
      name: "Salad",
      blocks: [
        step(
          [
            text("Pour over the "),
            {
              type: "ingredient",
              name: "Dressing",
              recipe: "Dressing.cook",
              amount: null,
              preparation: null,
              optional: false,
            },
          ],
          { photo: "Italian/Salad.2.jpg" },
        ),
        note("Be generous."),
        note("Really."),
        step([text("Serve.")], { number: 2 }),
      ],
    },
  ],
};

async function openRecipe(changes: Partial<Recipe> = salad): Promise<void> {
  const opened = recipe(changes);
  answer(`/api/recipes/${opened.path}`, opened);
  openPage(`/recipes/${opened.path}`);
  await screen.findByRole("heading", { level: 1 });
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const progress = () => screen.getByRole("progressbar").getAttribute("aria-label");
const main = () => screen.getByRole("main");

test("cooking mode goes through the steps of all sections and ends on the recipe page", async () => {
  await openRecipe();
  const request = vi.spyOn(globalThis, "fetch");
  click("Start cooking");
  expect(screen.getByRole("heading", { level: 2, name: "Bread" })).toBeTruthy();
  expect(screen.getByText("Step 1 of 1")).toBeTruthy();
  expect(progress()).toBe("Step 1 of 3 in the whole recipe");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Previous" }).disabled).toBe(true);

  click("Next step");
  expect(screen.getByRole("heading", { level: 2, name: "Salad" })).toBeTruthy();
  expect(screen.getByText("Step 1 of 2")).toBeTruthy();
  expect(progress()).toBe("Step 2 of 3 in the whole recipe");

  click("Next step");
  expect(screen.getByText("Step 2 of 2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Next step" })).toBeNull();
  click("Previous");
  expect(screen.getByText("Step 1 of 2")).toBeTruthy();
  click("Next step");
  click("Finish");
  expect(await screen.findByRole("heading", { level: 1, name: "Panzanella" })).toBeTruthy();

  // It starts at the first step again.
  click("Start cooking");
  expect(progress()).toBe("Step 1 of 3 in the whole recipe");
  click("Next step");
  click("Exit cooking mode");
  expect(await screen.findByRole("heading", { level: 1, name: "Panzanella" })).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
});

test("a step shows its photo and the notes after it, and doesn't link to other recipes", async () => {
  await openRecipe();
  click("Start cooking");
  // Nothing comes before this note, so it belongs to the first step.
  expect(screen.getByRole("note").textContent).toContain("Use old bread.");
  expect(screen.queryByAltText("Photo for this step")).toBeNull();

  click("Next step");
  expect(screen.getAllByRole("note").map((note) => note.textContent)).toEqual([
    expect.stringContaining("Be generous."),
    expect.stringContaining("Really."),
  ]);
  expect(screen.getByAltText("Photo for this step").getAttribute("src")).toBe("/api/photos/Italian/Salad.2.jpg");
  expect(within(main()).getAllByText("Dressing")).toHaveLength(2);
  expect(within(main()).queryByRole("link")).toBeNull();

  click("Next step");
  expect(screen.queryByRole("note")).toBeNull();
  expect(screen.queryByRole("heading", { name: "For this step" })).toBeNull();
});

test("amounts use the servings chosen on the recipe page", async () => {
  await openRecipe();
  click("Start cooking");
  expect(within(main()).getByText("400 g").parentElement!.textContent).toBe("bread, torn400 g");
  expect(screen.getByRole("banner").textContent).toContain("4 servings");
  expect(screen.getByRole("banner").textContent).not.toContain("written");
  click("Exit cooking mode");

  fireEvent.click(await screen.findByRole("button", { name: "More" }));
  click("More");
  click("Start cooking");
  expect(within(main()).getByText("600 g")).toBeTruthy();
  expect(screen.getByRole("banner").textContent).toContain("6 servings (written for 4)");
});

test("without sections only the steps are counted, and without servings the multiplier is shown", async () => {
  await openRecipe({ sections: [{ name: null, blocks: [step([text("Boil.")])] }] });
  click("More");
  click("Start cooking");
  expect(within(main()).queryByRole("heading")).toBeNull();
  expect(screen.getByText("Step 1 of 1")).toBeTruthy();
  expect(screen.getByRole("banner").textContent).toContain("×2");
  expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();
});

test("a recipe without steps can't be cooked", async () => {
  await openRecipe({ sections: [{ name: null, blocks: [note("To do.")] }] });
  expect(screen.queryByRole("button", { name: "Start cooking" })).toBeNull();
});
