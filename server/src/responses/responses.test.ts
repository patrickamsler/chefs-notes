import { join } from "node:path";
import { expect, test } from "vitest";
import type { Recipe, RecipeSection, StepItem } from "../api-types.ts";
import type { RecipeEntry } from "../recipe-directory/recipe-directory.ts";
import { toFolderResponse, toRecipeCard, toRecipeResponse } from "./responses.ts";
import { openDirectory, readEntry, TEST_DATA, toLine } from "../test-helpers.ts";

/** Converts a recipe that is expected not to be faulty, or one with this text. */
async function convert(source: string | RecipeEntry): Promise<Recipe> {
  const response = toRecipeResponse(typeof source === "string" ? await readEntry(source) : source);
  if (response.faulty) throw new Error(`Faulty: ${JSON.stringify(response.error)}`);
  return response;
}

function itemsOf({ sections }: Recipe): StepItem[] {
  return sections.flatMap(({ blocks }) => blocks).flatMap((block) => (block.type === "step" ? block.items : []));
}

/** The name of a section with the numbers of its steps. */
function outline({ name, blocks }: RecipeSection) {
  return [name, blocks.map((block) => (block.type === "step" ? block.number : "note"))];
}

test("a recipe without an information block uses the file name", async () => {
  const entry = await readEntry("Boil @water.");
  expect(toRecipeResponse(entry)).toMatchObject({
    path: "Test.cook",
    faulty: false,
    title: "Test",
    description: null,
    tags: [],
    servings: null,
    time: { total: null, prep: null, cook: null },
    source: null,
    photo: null,
  });
  expect(toRecipeCard(entry)).toEqual({
    path: "Test.cook",
    faulty: false,
    title: "Test",
    description: null,
    tags: [],
    servings: null,
    photo: null,
  });
});

test("a recipe and its card have what the information block says", async () => {
  const entry = await readEntry(
    "---\ntitle: Soup\ndescription: Good\ntags: quick\nservings: 2\ntime: 1h\nsource: Grandma\n---\n",
  );
  const shared = { title: "Soup", description: "Good", tags: ["quick"], servings: 2 };
  expect(await convert(entry)).toMatchObject({
    ...shared,
    time: { total: 60, prep: null, cook: null },
    source: { text: "Grandma", url: null },
  });
  expect(toRecipeCard(entry)).toMatchObject(shared);
});

test("steps are numbered in each section, and those before the first stand in one without a name", async () => {
  const recipe = await convert("Boil.\n\n== Tea ==\n\nAdd.\n\nStir.\n\n> Hot.\n\n== Empty ==\n");
  expect(recipe.sections.map(outline)).toEqual([
    [null, [1]],
    ["Tea", [1, 2, "note"]],
    ["Empty", []],
  ]);
  expect((await convert("== Tea ==\n\nAdd.")).sections.map(outline)).toEqual([["Tea", [1]]]);
});

test("step photos are counted across the whole recipe", async () => {
  const { directory } = await openDirectory({
    "a.cook": "Boil.\n\n== Tea ==\n\nAdd.\n\nStir.",
    "a.1.jpg": "",
    "a.3.jpg": "",
  });
  const recipe = await convert((await directory.readRecipe("a.cook"))!);
  const photos = recipe.sections.map(({ blocks }) => blocks.map((block) => block.type === "step" && block.photo));
  expect(photos).toEqual([["a.1.jpg"], [null, "a.3.jpg"]]);
});

test("ingredients are added up in each section that has some, and the steps keep what is written", async () => {
  const recipe = await convert("@oil{1%tbsp} @oil{2%tbsp}\n\n== Next ==\n\n@?oil{=1%tbsp}(warm)\n\n== Empty ==\n");
  expect(recipe.ingredients.map(({ section, ingredients }) => [section, ingredients.map(toLine)])).toEqual([
    [null, ["oil: 3 tbsp"]],
    ["Next", ["oil, warm, optional: =1 tbsp"]],
  ]);
  const ingredients = itemsOf(recipe).filter((item) => item.type === "ingredient");
  expect(ingredients.map(toLine)).toEqual(["oil: 1 tbsp", "oil: 2 tbsp", "oil, warm, optional: =1 tbsp"]);
});

test("cookware is listed once", async () => {
  const recipe = await convert("Use a #pan{}, the #pan and #bowls{2}.");
  expect(recipe.cookware.map(({ name, amount }) => [name, amount?.quantity.text])).toEqual([
    ["pan", undefined],
    ["bowls", "2"],
  ]);
});

test("a recipe reference has the name and the path of its recipe", async () => {
  const { directory } = await openDirectory({
    "a.cook": "@./Sauces/Red.cook{1%l} @./Sauces/Missing{} @Sauces/Red{}",
    "Sauces/Red.cook": "",
  });
  const recipe = await convert((await directory.readRecipe("a.cook"))!);
  const ingredients = itemsOf(recipe).filter((item) => item.type === "ingredient");
  expect(ingredients.map(({ name, recipe }) => [name, recipe])).toEqual([
    ["Red", "Sauces/Red.cook"],
    ["Missing", null],
    // Without the leading dot it is an ordinary ingredient.
    ["Sauces/Red", null],
  ]);
  expect(recipe.ingredients[0]!.ingredients.map(({ name }) => name)).toEqual(["Red", "Missing", "Sauces/Red"]);
});

test("references to different recipes of the same name are not added up", async () => {
  const recipe = await convert("@./A/Stock{1%l} @./B/Stock{2%l} @Stock{3%l} @./A/Stock{4%l}");
  expect(recipe.ingredients[0]!.ingredients.map(toLine)).toEqual(["Stock: 5 l", "Stock: 2 l", "Stock: 3 l"]);
});

test("sorting ignores case and accents and reads numbers as numbers", async () => {
  const { directory } = await openDirectory({
    "Bread 10.cook": "",
    "bread 2.cook": "",
    "Z.cook": "---\ntitle: Äpfel\n---\n",
    "Apfelmus.cook": "",
    "b/x.cook": "",
    "Á/x.cook": "",
    "C/x.cook": "",
  });
  const top = toFolderResponse((await directory.readFolder(""))!);
  expect(top.folders.map(({ name }) => name)).toEqual(["Á", "b", "C"]);
  expect(top.recipes.map(({ title }) => title)).toEqual(["Äpfel", "Apfelmus", "bread 2", "Bread 10"]);
});

test("names that differ only in case or accents are sorted by their path", async () => {
  const { directory } = await openDirectory({
    "1.cook": "---\ntitle: Äpfel\n---\n",
    "2.cook": "---\ntitle: apfel\n---\n",
    "3.cook": "---\ntitle: Apfel\n---\n",
  });
  const folder = (await directory.readFolder(""))!;
  // In the opposite order, so that only sorting can put them right.
  const reversed = folder.recipes.toSorted((a, b) => (a.path < b.path ? 1 : -1));
  const { recipes } = toFolderResponse({ ...folder, recipes: reversed });
  expect(recipes.map(({ path }) => path)).toEqual(["1.cook", "2.cook", "3.cook"]);
});

test("a folder keeps its path, location and number of recipes", async () => {
  const { directory, location } = await openDirectory({ "A/a.cook": "", "A/B/b.cook": "" });
  expect(toFolderResponse((await directory.readFolder("A"))!)).toMatchObject({
    path: "A",
    directory: join(location, "A"),
    folders: [{ path: "A/B", name: "B", recipeCount: 1, photo: null }],
    recipes: [{ path: "A/a.cook" }],
    recipeCount: 2,
  });
});

test("a faulty recipe has its file name as title, and its error and text in place of the content", async () => {
  const location = join(TEST_DATA, "design");
  const { directory } = await openDirectory(location);
  const entry = (await directory.readRecipe("Basics/Vegetable Stock.cook"))!;
  expect(toRecipeResponse(entry)).toEqual({
    path: "Basics/Vegetable Stock.cook",
    faulty: true,
    title: "Vegetable Stock",
    file: join(location, "Basics/Vegetable Stock.cook"),
    text: expect.stringMatching(/^---\ntitle: Vegetable Stock\n/),
    error: { kind: "unclosed-information-block", line: 1, closeAfterLine: 3 },
  });
  expect(toRecipeCard(entry)).toMatchObject({ faulty: true, title: "Vegetable Stock", tags: [], servings: null });
});
