import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import type { Amount, Ingredient, Recipe } from "server";
import { expect, test, vi } from "vitest";
import { answer, openPage, recipe, step } from "../test-helpers.tsx";

const amount = (value: number, unit: string): Amount => ({
  quantity: { type: "number", text: String(value), value },
  unit,
  fixed: false,
});
const rice: Ingredient = { name: "rice", amount: amount(350, "g"), preparation: null, optional: false };
const oil: Ingredient = { name: "oil", amount: null, preparation: null, optional: false };

async function openRecipe(servings: number | null, path = "Rice.cook"): Promise<void> {
  const changes: Partial<Recipe> = {
    path,
    servings,
    ingredients: [{ section: null, ingredients: [rice, oil] }],
    sections: [
      {
        name: null,
        blocks: [
          step([
            { type: "text", value: "Cook the " },
            { type: "ingredient", recipe: null, ...rice },
            { type: "text", value: " in " },
            { type: "ingredient", recipe: null, ...oil },
            { type: "text", value: " for " },
            { type: "timer", name: null, amount: amount(20, "minutes") },
          ]),
        ],
      },
    ],
  };
  answer(`/api/recipes/${path}`, recipe(changes));
  openPage(`/recipes/${path}`);
  await screen.findByRole("heading", { level: 1 });
}

const list = () => within(screen.getByRole("complementary", { name: "Ingredients" }));
const stepper = (name = "Servings") => screen.getByRole("group", { name }).textContent;
const less = () => screen.getByRole<HTMLButtonElement>("button", { name: "Less" });
const more = () => screen.getByRole<HTMLButtonElement>("button", { name: "More" });

function click(button: HTMLElement, times = 1): void {
  for (let i = 0; i < times; i++) fireEvent.click(button);
}

test("changing the servings scales the list and the steps, but no times", async () => {
  await openRecipe(4);
  const request = vi.spyOn(globalThis, "fetch");
  expect(stepper()).toContain("4 servings");
  expect(screen.queryByRole("button", { name: /Reset/ })).toBeNull();

  click(more(), 2);
  expect(stepper()).toContain("6 servings");
  expect(list().getByText("525 g")).toBeTruthy();
  expect(screen.getAllByText("525 g")).toHaveLength(2);
  expect(list().getByText("oil").parentElement!.textContent).toBe("oil");
  expect(screen.getByText(/20 minutes/)).toBeTruthy();
  expect(list().getByText("Written for 4 servings")).toBeTruthy();
  expect(request).not.toHaveBeenCalled();

  click(screen.getByRole("button", { name: "Reset to 4 servings" }));
  expect(stepper()).toContain("4 servings");
  expect(screen.getAllByText("350 g")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: /Reset/ })).toBeNull();
});

test("servings go from 1 to 24", async () => {
  await openRecipe(2);
  click(less());
  expect(stepper()).toContain("1 serving");
  expect(stepper()).not.toContain("1 servings");
  expect(less().disabled).toBe(true);

  click(more(), 30);
  expect(stepper()).toContain("24 servings");
  expect(more().disabled).toBe(true);
  expect(less().disabled).toBe(false);
});

test("a recipe without servings is multiplied by 1 to 8", async () => {
  await openRecipe(null);
  expect(stepper("Batch size")).toContain("×1");
  expect(less().disabled).toBe(true);

  click(more());
  expect(stepper("Batch size")).toContain("×2");
  expect(screen.getAllByText("700 g")).toHaveLength(2);
  click(more(), 10);
  expect(stepper("Batch size")).toContain("×8");
  expect(more().disabled).toBe(true);
  expect(list().getByText("No servings given in the recipe")).toBeTruthy();

  click(screen.getByRole("button", { name: "Reset to ×1" }));
  expect(screen.getAllByText("350 g")).toHaveLength(2);
});

test("a recipe written for more than 24 servings can be made smaller and reset", async () => {
  await openRecipe(30);
  expect(more().disabled).toBe(true);
  click(less());
  expect(stepper()).toContain("29 servings");
  click(more());
  expect(stepper()).toContain("30 servings");
});

test("a recipe written for part of a serving steps to whole servings", async () => {
  await openRecipe(2.5);
  click(more());
  expect(stepper()).toContain("3 servings");
  click(less());
  expect(stepper()).toContain("2 servings");
});

test("each recipe keeps its own servings after a reload", async () => {
  await openRecipe(4, "Rice.cook");
  click(more());
  cleanup();

  await openRecipe(4, "Other.cook");
  expect(stepper()).toContain("4 servings");
  cleanup();

  await openRecipe(4, "Rice.cook");
  expect(stepper()).toContain("5 servings");
  click(screen.getByRole("button", { name: /Reset/ }));
  cleanup();

  // The recipe was reset, so it follows the file.
  await openRecipe(6, "Rice.cook");
  expect(stepper()).toContain("6 servings");
});

test("saved servings that are out of range are ignored", async () => {
  localStorage.setItem("servings:Rice.cook", "400");
  await openRecipe(4);
  expect(stepper()).toContain("4 servings");
  cleanup();

  localStorage.setItem("servings:Rice.cook", "many");
  await openRecipe(4);
  expect(stepper()).toContain("4 servings");
});

test("without storage the servings can still be changed", async () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
  await openRecipe(4);
  click(more());
  expect(stepper()).toContain("5 servings");
});
