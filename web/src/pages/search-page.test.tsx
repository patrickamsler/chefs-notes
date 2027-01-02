import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { SearchResponse, SearchResult } from "server";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, browser, card, folder, openPage, recipe } from "../test-helpers.tsx";

const result = ({ match, ...changes }: Partial<SearchResult>): SearchResult => ({
  ...card(changes),
  match: match ?? { ingredient: null, tags: [] },
});
const found = (query: string, ...recipes: SearchResult[]): SearchResponse => ({ query, recipes });

const noodles = result({
  path: "Asian/Noodles.cook",
  title: "Noodles",
  tags: ["noodles", "quick", "vegan", "cold", "summer"],
  match: { ingredient: "sesame oil", tags: ["summer"] },
});

const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Search recipes" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });
const main = () => within(screen.getByRole("main"));

beforeEach(() => {
  answer("/api/folders", folder({ recipeCount: 1 }));
  answer("/api/folders/Asian", folder({ path: "Asian", recipeCount: 1 }));
  answer("/api/search?q=", found(""));
});

test("the results show the matches, the folder and the number of recipes", async () => {
  answer(
    "/api/search?q=sesame%20%26%20summer",
    found("sesame & summer", noodles, result({ path: "Top.cook", title: "Top", tags: ["a"] })),
  );
  openPage("/search?q=sesame%20%26%20summer");
  expect(await screen.findByText("2 recipes in all folders")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1, name: "Search" })).toBeTruthy();
  expect(field().value).toBe("sesame & summer");

  const [first, second] = main().getAllByRole("link");
  expect(first!.getAttribute("href")).toBe("/recipes/Asian/Noodles.cook");
  expect(first!.textContent).toContain("Ingredient: sesame oil");
  expect(within(first!).getByText("Asian")).toBeTruthy();
  // The matching tag takes the place of the third one.
  const tags = [...first!.querySelectorAll(".tag")];
  expect(tags.map((tag) => tag.textContent)).toEqual(["noodles", "quick", "summer"]);
  expect(tags.map((tag) => tag.classList.contains("tag--match"))).toEqual([false, false, true]);
  expect(within(first!).getByText("+2")).toBeTruthy();
  expect(second!.textContent).not.toContain("Ingredient");
});

test.each([true, false])("typing in a folder searches, and clearing leads back (desktop: %s)", async (desktop) => {
  browser.desktop = desktop;
  answer("/api/search?q=s", found("s", noodles));
  answer("/api/search?q=sesame", found("sesame", noodles, result({})));
  openPage("/folders/Asian");
  await heading("Asian");
  expect(screen.getAllByRole("search")).toHaveLength(1);
  expect(main().queryByRole("search") !== null).toBe(!desktop);
  expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();

  field().focus();
  type("s");
  await heading("Search");
  expect(document.activeElement).toBe(field());
  expect(await screen.findByText("1 recipe in all folders")).toBeTruthy();
  type("sesame");
  expect(field().value).toBe("sesame");
  expect(await screen.findByText("2 recipes in all folders")).toBeTruthy();
  expect(document.activeElement).toBe(field());

  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  await heading("Asian");
  expect(field().value).toBe("");
});

test("a search on a recipe page starts empty and leads back to the recipe", async () => {
  answer("/api/search?q=n", found("n", noodles));
  answer("/api/search?q=noo", found("noo", noodles));
  answer("/api/recipes/Asian/Noodles.cook", recipe({ path: "Asian/Noodles.cook", title: "Noodles" }));
  openPage("/");
  await heading("Recipes");
  type("n");
  type("noo");
  fireEvent.click(await screen.findByRole("link", { name: /Noodles/ }));
  await heading("Noodles");
  expect(field().value).toBe("");

  type("noo");
  expect(await screen.findByText("1 recipe in all folders")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  await heading("Noodles");
});

test("without results the search can be cleared, which leads home from a bookmark", async () => {
  answer("/api/search?q=tofu", found("tofu"));
  openPage("/search?q=tofu");
  expect(await screen.findByRole("heading", { level: 2, name: "No recipes match “tofu”" })).toBeTruthy();
  expect(screen.getByText("0 recipes in all folders")).toBeTruthy();
  fireEvent.click(main().getByRole("button", { name: "Clear search" }));
  await heading("Recipes");
});

test("deleting the text stays on the search page", async () => {
  answer("/api/search?q=tofu", found("tofu"));
  openPage("/search?q=tofu");
  await screen.findByText("0 recipes in all folders");
  type("");
  await waitFor(() => expect(screen.queryByText(/in all folders$/)).toBeNull());
  expect(screen.getByRole("heading", { level: 1, name: "Search" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /No recipes/ })).toBeNull();
});

test("an older response never replaces a newer one", async () => {
  const responses = new Map<string, (response: Response) => void>();
  vi.stubGlobal("fetch", (address: string) => new Promise((resolve) => responses.set(address, resolve)));
  const respond = async (address: string, body: SearchResponse) => {
    await waitFor(() => expect(responses.has(address)).toBe(true));
    responses.get(address)!(new Response(JSON.stringify(body)));
  };
  openPage("/search?q=old");
  await waitFor(() => expect(responses.size).toBe(1));
  type("new");
  await respond("/api/search?q=new", found("new", noodles));
  expect(await screen.findByText("1 recipe in all folders")).toBeTruthy();
  await respond("/api/search?q=old", found("old"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText("1 recipe in all folders")).toBeTruthy();
});

test("a first keystroke without a letter, such as a dead key, waits for the rest", async () => {
  answer("/api/search?q=%C3%A9", found("é"));
  openPage("/");
  await heading("Recipes");
  type("´");
  expect(field().value).toBe("´");
  expect(screen.getByRole("heading", { level: 1, name: "Recipes" })).toBeTruthy();
  type("é");
  expect(await screen.findByText("0 recipes in all folders")).toBeTruthy();
});

test("a faulty recipe shows its folder in the results", async () => {
  answer("/api/search?q=stock", found("stock", result({ path: "Basics/Stock.cook", title: "Stock", faulty: true })));
  openPage("/search?q=stock");
  const link = await screen.findByRole("link", { name: /Stock/ });
  expect(link.textContent).toContain("Can’t be shown");
  expect(within(link).getByText("Basics")).toBeTruthy();
});

test("recipe pages have a search field only on desktop, and an unreadable directory has none", async () => {
  answer("/api/recipes/Soup.cook", recipe());
  const { unmount } = openPage("/recipes/Soup.cook");
  await heading("Soup");
  expect(screen.getByRole("search")).toBeTruthy();
  unmount();

  browser.desktop = false;
  const mobile = openPage("/recipes/Soup.cook");
  await heading("Soup");
  expect(screen.queryByRole("search")).toBeNull();
  mobile.unmount();

  browser.desktop = true;
  answer("/api/search?q=a", { error: "unreadable-recipe-directory", directory: "/srv/recipes" }, 503);
  openPage("/search?q=a");
  await heading("Can’t read the recipe folder");
  expect(screen.queryByRole("search")).toBeNull();
});
