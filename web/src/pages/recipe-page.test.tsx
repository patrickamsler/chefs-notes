import { screen, waitFor, within } from "@testing-library/react";
import type { Amount, FaultyRecipe, FileError, IngredientMention } from "server";
import { expect, test } from "vitest";
import { answer, browser, openPage, recipe, step } from "../test-helpers.tsx";

const grams = (value: number): Amount => ({
  quantity: { type: "number", text: String(value), value },
  unit: "g",
  fixed: false,
});

function mention(name: string, changes: Partial<IngredientMention> = {}): IngredientMention {
  return { type: "ingredient", name, amount: null, preparation: null, optional: false, recipe: null, ...changes };
}

async function openRecipe(changes: Parameters<typeof recipe>[0]): Promise<HTMLElement> {
  answer("/api/recipes/Soups/Soup.cook", recipe({ path: "Soups/Soup.cook", ...changes }));
  openPage("/recipes/Soups/Soup.cook");
  await screen.findByRole("heading", { level: 1 });
  return screen.getByRole("main");
}

test("the header shows what is known about the recipe", async () => {
  const main = await openRecipe({
    title: "Leek Soup",
    description: "The classic.",
    tags: ["soup", "winter", "quick", "cheap"],
    time: { total: 95, prep: 20, cook: 75 },
    source: { text: "https://www.example.com/soup", url: "https://www.example.com/soup" },
    photo: "Soups/Soup.jpg",
  });
  expect(screen.getByRole("heading", { level: 1, name: "Leek Soup" })).toBeTruthy();
  // The title is set just after the page appears.
  await waitFor(() => expect(document.title).toBe("Leek Soup – Chef’s Notes"));
  expect(screen.getByText("The classic.")).toBeTruthy();
  expect(screen.getByText("cheap")).toBeTruthy();
  expect(main.textContent).toContain("1 h 35 min (prep 20 min, cook 1 h 15 min)");
  const source = screen.getByRole("link", { name: "example.com" });
  expect(source.getAttribute("href")).toBe("https://www.example.com/soup");
  expect(source.getAttribute("rel")).toContain("noopener");
  expect(screen.getByRole("img", { name: "Leek Soup" }).getAttribute("src")).toBe("/api/photos/Soups/Soup.jpg");
  const breadcrumb = within(screen.getByRole("navigation", { name: "Folders" }));
  expect(breadcrumb.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/", "/folders/Soups"]);
});

test("a single time is shown with its label, and a source without address as text", async () => {
  const main = await openRecipe({
    time: { total: null, prep: null, cook: "overnight" },
    source: { text: "Grandma's recipe book", url: null },
  });
  expect(main.textContent).toContain("cook overnight");
  expect(screen.getByText("Grandma's recipe book")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Grandma/ })).toBeNull();
});

test("the ingredient list shows amounts, preparations and markings by section", async () => {
  await openRecipe({
    servings: 4,
    ingredients: [
      {
        section: "Bread",
        ingredients: [
          { name: "sourdough", amount: grams(400), preparation: "torn", optional: true },
          {
            name: "salt",
            amount: { quantity: { type: "number", text: "1 1/2", value: 1.5 }, unit: "pinch", fixed: true },
            preparation: null,
            optional: false,
          },
          {
            name: "water",
            amount: { quantity: { type: "range", text: "1/2 - 3", start: 0.5, end: 3 }, unit: null, fixed: false },
            preparation: null,
            optional: false,
          },
        ],
      },
    ],
    cookware: [
      { type: "cookware", name: "baking tray", amount: null, optional: false },
      { type: "cookware", name: "big bowl", amount: null, optional: false },
    ],
  });
  const list = screen.getByRole("complementary", { name: "Ingredients" });
  expect(within(list).getByText("Written for 4 servings")).toBeTruthy();
  expect(within(list).getByRole("heading", { level: 3, name: "Bread" })).toBeTruthy();
  const rows = ["sourdough", "salt", "water"].map((name) => within(list).getByText(name).parentElement!);
  expect(rows.map((row) => row.textContent)).toEqual([
    "sourdough, torn, optional400 g",
    "salt1½ pinchfixed",
    "water½–3",
  ]);
  expect(within(list).getByText("baking tray, big bowl")).toBeTruthy();
});

test("a recipe without servings, sections and cookware leaves them out", async () => {
  await openRecipe({
    ingredients: [{ section: null, ingredients: [{ name: "a", amount: null, preparation: null, optional: false }] }],
    sections: [{ name: null, blocks: [step([{ type: "text", value: "Boil." }])] }],
  });
  expect(screen.getByText("No servings given in the recipe")).toBeTruthy();
  expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Soup", "Ingredients"]);
});

test("steps show times, their ingredients and photo, and link to other recipes", async () => {
  await openRecipe({
    sections: [
      {
        name: "Sauce",
        blocks: [
          step(
            [
              { type: "text", value: "Fry " },
              mention("salmon", { amount: grams(400) }),
              { type: "text", value: " in a " },
              { type: "cookware", name: "pan", amount: null, optional: false },
              { type: "text", value: " for " },
              {
                type: "timer",
                name: null,
                amount: { quantity: { type: "range", text: "8-10", start: 8, end: 10 }, unit: "minutes", fixed: false },
              },
              { type: "text", value: ".\nAdd " },
              mention("Teriyaki Sauce", { recipe: "Basics/Teriyaki Sauce.cook" }),
              { type: "text", value: " or " },
              mention("Missing Sauce"),
            ],
            { photo: "Soups/Soup.1.jpg" },
          ),
        ],
      },
    ],
  });
  expect(screen.getByRole("heading", { level: 2, name: "Sauce" })).toBeTruthy();
  const text = screen.getByText(/^Fry/);
  expect(text.textContent).toBe("Fry salmon in a pan for timer8–10 minutes.Add Teriyaki Sauce or Missing Sauce");
  expect(text.querySelectorAll("br")).toHaveLength(1);
  expect(within(text).getByRole("link").getAttribute("href")).toBe("/recipes/Basics/Teriyaki%20Sauce.cook");
  expect(within(text).getAllByRole("link")).toHaveLength(1);
  expect(screen.getByText("400 g").parentElement!.textContent).toBe("salmon 400 g");
  expect(screen.getByAltText("Photo for this step").getAttribute("src")).toBe("/api/photos/Soups/Soup.1.jpg");
});

test("notes keep their formatting, and only web and mail addresses become links", async () => {
  const run = (value: string, changes = {}) => ({ value, strong: false, emphasis: false, link: null, ...changes });
  await openRecipe({
    sections: [
      {
        name: null,
        blocks: [
          {
            type: "note",
            runs: [
              run("Use "),
              run("good", { strong: true, emphasis: true }),
              run(" bread, see "),
              run("here", { link: "https://example.com" }),
              run(" or "),
              run("there", { link: "javascript:alert(1)" }),
            ],
          },
        ],
      },
    ],
  });
  const note = screen.getByRole("note");
  expect(note.textContent).toContain("Use good bread, see here or there");
  expect(note.querySelector("strong em")!.textContent).toBe("good");
  expect(
    within(note)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["here"]);
});

const faulty = (error: FileError, text: string | null): FaultyRecipe => ({
  path: "Basics/Vegetable Stock.cook",
  faulty: true,
  title: "Vegetable Stock",
  file: "/srv/recipes/Basics/Vegetable Stock.cook",
  text,
  error,
});

test("a faulty recipe shows the error and the file", async () => {
  browser.desktop = false;
  const error: FileError = { kind: "unclosed-information-block", line: 1, closeAfterLine: 3 };
  answer("/api/recipes/Basics/Vegetable%20Stock.cook", faulty(error, "---\ntitle: Vegetable Stock\nservings: 6\n"));
  openPage("/recipes/Basics/Vegetable%20Stock.cook");

  const alert = await screen.findByRole("alert");
  expect(screen.getByRole("heading", { level: 1, name: "Vegetable Stock" })).toBeTruthy();
  expect(alert.textContent).toContain("This recipe can’t be shown");
  expect(alert.textContent).toContain(
    "The information block starts on line 1 but is never closed. Add a line with --- after line 3, then save the file.",
  );
  expect(screen.getByText("/srv/recipes/Basics/Vegetable Stock.cook")).toBeTruthy();
  const lines = [...screen.getByRole("region", { name: "File content" }).children];
  expect(lines.map((line) => line.textContent)).toEqual([" 1  ---", " 2  title: Vegetable Stock", " 3  servings: 6"]);
  const [bad, ...others] = lines.map((line) => line.className);
  expect(new Set(others).size).toBe(1);
  expect(others).not.toContain(bad);
  expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/folders/Basics");
});

test("a recipe file that can't be read shows no content", async () => {
  answer("/api/recipes/a.cook", faulty({ kind: "unreadable" }, null));
  openPage("/recipes/a.cook");
  expect((await screen.findByRole("alert")).textContent).toContain("Check its permissions on the server.");
  expect(screen.queryByRole("region", { name: "File content" })).toBeNull();
});
