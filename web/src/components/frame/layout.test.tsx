import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, browser, card, folder, goBack, openPage, recipe, step } from "../../test-helpers.tsx";

const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Search recipes" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });

beforeEach(() => {
  const soup = { ...card(), match: { ingredient: null, tags: [] } };
  answer("/api/folders", folder({ recipes: [card()], recipeCount: 1 }));
  answer("/api/folders/Asian", folder({ path: "Asian", recipeCount: 1 }));
  answer("/api/search?q=s", { query: "s", recipes: [soup] });
  answer("/api/search?q=so", { query: "so", recipes: [soup] });
  const blocks = [step([{ type: "text", value: "Boil." }])];
  answer("/api/recipes/Soup.cook", recipe({ servings: 4, sections: [{ name: null, blocks }] }));
});

test.each([true, false])("the search field stays the same while a search opens (desktop: %s)", async (desktop) => {
  browser.desktop = desktop;
  openPage("/folders/Asian");
  await heading("Asian");
  const before = field();
  type("s");
  await heading("Search");
  expect(field()).toBe(before);
});

test.each([true, false])("going back empties the search field and takes its focus (desktop: %s)", async (desktop) => {
  browser.desktop = desktop;
  openPage("/folders/Asian");
  await heading("Asian");
  field().focus();
  type("s");
  await heading("Search");
  expect(document.activeElement).toBe(field());
  goBack();
  await heading("Asian");
  expect(field().value).toBe("");
  expect(document.activeElement).not.toBe(field());
});

test("clearing the search keeps the focus on the page it leads back to", async () => {
  openPage("/folders/Asian");
  await heading("Asian");
  field().focus();
  type("s");
  await heading("Search");
  click("Clear search");
  await heading("Asian");
  expect(document.activeElement).toBe(field());
});

test("a search that waits for a pause in typing ends when another page opens", async () => {
  openPage("/search?q=s");
  const link = await screen.findByRole("link", { name: /Soup/ });
  type("so");
  fireEvent.click(link);
  await heading("Soup");
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(screen.getByRole("heading", { level: 1, name: "Soup" })).toBeTruthy();
  expect(field().value).toBe("");
});

test("another page and the way out of cooking mode start at the top", async () => {
  openPage("/");
  await heading("Recipes");
  screen.getByRole("main").scrollTop = 300;
  fireEvent.click(screen.getByRole("link", { name: /Soup/ }));
  await heading("Soup");
  expect(screen.getByRole("main").scrollTop).toBe(0);

  screen.getByRole("main").scrollTop = 300;
  click("Start cooking");
  click("Exit cooking mode");
  expect(screen.getByRole("main").scrollTop).toBe(0);
});

test("cooking mode replaces the frame and keeps the servings without storage", async () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
  openPage("/recipes/Soup.cook");
  await heading("Soup");
  click("More");
  click("Start cooking");
  expect(screen.getByText("5 servings (written for 4)")).toBeTruthy();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getAllByRole("banner")).toHaveLength(1);
  expect(screen.queryByRole("search")).toBeNull();
  click("Finish");
  expect(screen.getByRole("group", { name: "Servings" }).textContent).toContain("5 servings");
  expect(screen.getByRole("search")).toBeTruthy();
});
