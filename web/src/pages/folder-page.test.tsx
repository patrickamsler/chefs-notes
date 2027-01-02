import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { answer, browser, card, folder, openPage } from "../test-helpers.tsx";

test("home shows the folders and recipes as links", async () => {
  answer(
    "/api/folders",
    folder({
      folders: [
        { path: "Asian", name: "Asian", recipeCount: 4, photo: null },
        { path: "Main dishes", name: "Main dishes", recipeCount: 1, photo: "Main dishes/folder.jpg" },
      ],
      recipes: [
        card({
          path: "Sunday Zopf.cook",
          title: "Sunday Zopf",
          description: "The Swiss Sunday braid.",
          tags: ["bread", "breakfast", "swiss", "sweet", "easy"],
          servings: 8,
          photo: "100% Zopf #1.jpg",
        }),
      ],
      recipeCount: 6,
    }),
  );
  openPage("/");

  expect(await screen.findByRole("heading", { level: 1, name: "Recipes" })).toBeTruthy();
  expect(screen.getByText("2 folders, 6 recipes")).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Folders" })).toBeNull();

  const [asian, main, zopf] = within(screen.getByRole("main")).getAllByRole("link");
  expect(asian!.getAttribute("href")).toBe("/folders/Asian");
  expect(asian!.textContent).toContain("4 recipes");
  expect(main!.getAttribute("href")).toBe("/folders/Main%20dishes");
  expect(main!.textContent).toContain("1 recipe");
  expect(main!.querySelector("img")!.getAttribute("src")).toBe("/api/photos/Main%20dishes/folder.jpg");

  expect(zopf!.getAttribute("href")).toBe("/recipes/Sunday%20Zopf.cook");
  expect(zopf!.textContent).toContain("The Swiss Sunday braid.");
  expect(within(zopf!).getByLabelText("Serves 8")).toBeTruthy();
  expect(within(zopf!).getByText("swiss")).toBeTruthy();
  expect(within(zopf!).queryByText("sweet")).toBeNull();
  expect(within(zopf!).getByText("+2")).toBeTruthy();
  expect(zopf!.querySelector("img")!.getAttribute("src")).toBe("/api/photos/100%25%20Zopf%20%231.jpg");
  expect(zopf!.querySelector("img")!.getAttribute("loading")).toBe("lazy");
});

test("a folder shows the way back to the folders above it", async () => {
  answer("/api/folders/Italian/50%25%20Desserts", folder({ path: "Italian/50% Desserts", recipeCount: 1 }));
  openPage("/folders/Italian/50%25%20Desserts");

  expect(await screen.findByRole("heading", { level: 1, name: "50% Desserts" })).toBeTruthy();
  expect(screen.getByText("1 recipe")).toBeTruthy();
  const breadcrumb = within(screen.getByRole("navigation", { name: "Folders" }));
  expect(breadcrumb.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Recipes", "/"],
    ["Italian", "/folders/Italian"],
  ]);
  expect(breadcrumb.getByText("50% Desserts").getAttribute("aria-current")).toBe("page");
});

test("opening a card loads that page", async () => {
  answer(
    "/api/folders",
    folder({ folders: [{ path: "Soups", name: "Soups", recipeCount: 1, photo: null }], recipeCount: 1 }),
  );
  const recipes = [card({ path: "Soups/Leek.cook", title: "Leek" })];
  answer("/api/folders/Soups", folder({ path: "Soups", recipes, recipeCount: 1 }));
  openPage("/");
  fireEvent.click(await screen.findByRole("link", { name: /Soups/ }));
  expect(await screen.findByRole("link", { name: /Leek/ })).toBeTruthy();
});

test("mobile shows a back arrow to the folder above instead of the logo", async () => {
  browser.desktop = false;
  answer("/api/folders/Italian/Desserts", folder({ path: "Italian/Desserts", recipeCount: 1 }));
  answer("/api/folders", folder({ recipeCount: 1 }));
  openPage("/folders/Italian/Desserts");
  await screen.findByRole("heading", { level: 1 });
  expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/folders/Italian");
  expect(screen.queryByRole("link", { name: "Chef’s Notes, all recipes" })).toBeNull();
});

test("a faulty recipe is marked", async () => {
  answer("/api/folders", folder({ recipes: [card({ faulty: true, title: "Vegetable Stock" })], recipeCount: 1 }));
  openPage("/");
  const link = await screen.findByRole("link", { name: /Vegetable Stock/ });
  expect(within(link).getByText("error").className).toBe("icon");
  expect(link.textContent).toContain("Can’t be shown");
});

test("an empty recipe directory says where to put recipes", async () => {
  answer("/api/folders", folder());
  openPage("/");
  expect(await screen.findByRole("heading", { name: "This folder is empty" })).toBeTruthy();
  expect(screen.getByText("Put a .cook file in /srv/recipes and it shows up here.")).toBeTruthy();
});

test("an unreadable recipe directory can be tried again", async () => {
  browser.desktop = false;
  answer("/api/folders/Asian", { error: "unreadable-recipe-directory", directory: "/srv/recipes" }, 503);
  openPage("/folders/Asian");
  expect(await screen.findByRole("heading", { level: 1, name: "Can’t read the recipe folder" })).toBeTruthy();
  expect(screen.getByText(/The app is set to use \/srv\/recipes, but/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Chef’s Notes, all recipes" })).toBeTruthy();

  answer("/api/folders/Asian", folder({ path: "Asian", recipeCount: 1 }));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Asian" })).toBeTruthy();
});

test.each(["/folders/Unknown", "/recipes/Unknown.cook", "/unknown", "/recipes/100%"])(
  "the unknown address %s shows its own screen",
  async (address) => {
    openPage(address);
    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "All recipes" }).getAttribute("href")).toBe("/");
  },
);

test("a failing server is not mistaken for a missing page", async () => {
  answer("/api/folders", { error: "Internal Server Error" }, 500);
  openPage("/");
  expect(await screen.findByRole("heading", { level: 1, name: "Something went wrong" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
