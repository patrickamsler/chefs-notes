import { chmod } from "node:fs/promises";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import type { Amount, Ingredient, Recipe, StepItem } from "../src/api-types.ts";
import { createDirectory, serve, TEST_DATA } from "./helpers.ts";

async function readRecipe(text: string): Promise<Recipe> {
  return (await serve({ "Test.cook": text })).recipe("Test.cook");
}

/** Reads a recipe with only this information block. */
function readInformation(yaml: string): Promise<Recipe> {
  return readRecipe(`---\n${yaml}\n---\n`);
}

function written(amount: Amount | null): string | null {
  return amount && [amount.fixed ? "=" : "", amount.quantity.text, amount.unit && ` ${amount.unit}`].join("");
}

/** An ingredient as one line, such as "garlic, grated: 1 clove". */
function line({ name, preparation, optional, amount }: Ingredient): string {
  return `${[name, preparation, optional && "optional"].filter(Boolean).join(", ")}: ${written(amount)}`;
}

function itemsOfType<T extends StepItem["type"]>(recipe: Recipe, type: T): Extract<StepItem, { type: T }>[] {
  return recipe.sections
    .flatMap((section) => section.blocks)
    .flatMap((block) => (block.type === "step" ? block.items : []))
    .filter((item): item is Extract<StepItem, { type: T }> => item.type === type);
}

test("a full recipe has its information, sections, ingredients and cookware", async () => {
  const server = await serve(join(TEST_DATA, "design"));
  const recipe = await server.recipe("Italian/Late-Summer Panzanella.cook");

  expect(recipe).toMatchObject({
    path: "Italian/Late-Summer Panzanella.cook",
    title: "Late-Summer Panzanella",
    tags: ["salad", "summer"],
    servings: 4,
    time: { total: 35, prep: 20, cook: 15 },
    source: { url: "https://www.youtube.com/watch?v=example" },
    photo: "Italian/Late-Summer Panzanella.jpg",
  });
  expect(recipe.ingredients.map((group) => group.section)).toEqual(["Bread", "Dressing", "Salad"]);
  expect(recipe.ingredients[0]!.ingredients.map(line)).toEqual([
    "day-old sourdough, torn: 400 g",
    "olive oil: 2 tbsp",
    "salt: =1 pinch",
  ]);
  expect(recipe.ingredients[2]!.ingredients.map(line).slice(-3)).toEqual([
    "burrata, optional: 1 ball",
    "flaky salt: null",
    "black pepper: null",
  ]);
  expect(recipe.cookware.map((cookware) => cookware.name)).toEqual(["baking tray", "big bowl"]);
  expect(
    recipe.sections.map(({ name, blocks }) => [
      name,
      blocks.map((block) => (block.type === "step" ? block.number : "note")),
    ]),
  ).toEqual([
    ["Bread", [1]],
    ["Dressing", [1]],
    ["Salad", [1, 2, "note"]],
  ]);
});

test("a recipe without an information block uses the file name", async () => {
  const recipe = await readRecipe("Boil @water.");
  expect(recipe).toMatchObject({
    title: "Test",
    description: null,
    tags: [],
    servings: null,
    time: { total: null, prep: null, cook: null },
    source: null,
    photo: null,
  });
  expect(recipe.sections.map((section) => section.name)).toEqual([null]);
});

test("steps before the first section stand in a section without a name", async () => {
  const recipe = await readRecipe("Boil @water.\n\n== Tea ==\n\nAdd @tea.\n\n== Empty ==\n");
  expect(recipe.sections.map((section) => section.name)).toEqual([null, "Tea", "Empty"]);
  expect(recipe.ingredients.map((group) => group.section)).toEqual([null, "Tea"]);
});

test("tags may be a list or text with commas", async () => {
  expect((await readInformation("tags: [a, 2, a]")).tags).toEqual(["a", "2"]);
  expect((await readInformation("tags: side dish, beans,")).tags).toEqual(["side dish", "beans"]);
});

test("servings use the leading number", async () => {
  expect((await readInformation("servings: 6 portions")).servings).toBe(6);
  expect((await readInformation("servings: a few")).servings).toBeNull();
  expect((await readInformation("servings: 0")).servings).toBeNull();
});

test.each([
  ["35m", 35],
  ["1h30m", 90],
  ["1h", 60],
  ["1.5 hours", 90],
  ["10 min", 10],
  ["20 minutes", 20],
  ["1 hour 5 minutes", 65],
  ["45", 45],
  ["overnight", "overnight"],
  ["2 days", "2 days"],
])("the time %s is read as %s", async (text, expected) => {
  expect((await readInformation(`time: ${text}`)).time.total).toBe(expected);
});

test("without a total, prep and cook time are added up", async () => {
  expect((await readInformation("prep time: 10 min\ncook time: 1h")).time).toEqual({ total: 70, prep: 10, cook: 60 });
  expect((await readInformation("prep time: 10 min")).time).toEqual({ total: null, prep: 10, cook: null });
  expect((await readInformation("prep time: a while\ncook time: 1h")).time.total).toBeNull();
});

test("only a web address in the source is a link", async () => {
  expect((await readInformation("source: Grandma's recipe book")).source).toEqual({
    text: "Grandma's recipe book",
    url: null,
  });
  expect((await readInformation("source: javascript:alert(1)")).source?.url).toBeNull();
});

test("smaller problems are logged and the recipe is shown", async () => {
  const server = await serve({ "a.cook": "---\ntitle: [1]\ndescription: Good\n---\n" });
  expect(await server.recipe("a.cook")).toMatchObject({ title: "a", description: "Good" });
  expect(server.warnings.join()).toContain("title");
});

test("equal ingredients of a section are added up", async () => {
  const recipe = await readRecipe(
    [
      "@oil{1%tbsp} @oil{2-3%tbsp} @oil{1%tsp} @oil{1%tbsp}(warm) @?oil{1%tbsp} @oil{=1%tbsp} @oil",
      "@salt @salt @flour{1/2%cup} @flour{1 1/4%cup} @milk{0.1%l} @milk{0.2%l} @herbs{some} @herbs{some}",
      "",
      "= Next",
      "",
      "@oil{1%tbsp}",
    ].join("\n"),
  );
  expect(recipe.ingredients.map((group) => group.ingredients.map(line))).toEqual([
    [
      "oil: 3-4 tbsp",
      "oil: 1 tsp",
      "oil, warm: 1 tbsp",
      "oil, optional: 1 tbsp",
      "oil: =1 tbsp",
      "oil: null",
      "salt: null",
      "flour: 1 3/4 cup",
      "milk: 0.3 l",
      "herbs: some",
      "herbs: some",
    ],
    ["oil: 1 tbsp"],
  ]);
  expect(recipe.ingredients[0]!.ingredients[0]!.amount!.quantity).toMatchObject({ type: "range", start: 3, end: 4 });
  // The steps keep what is written.
  expect(itemsOfType(recipe, "ingredient").slice(0, 2).map(line)).toEqual(["oil: 1 tbsp", "oil: 2-3 tbsp"]);
});

test("cookware is listed once", async () => {
  const recipe = await readRecipe("Use a #pan{}, the #pan and #bowls{2}.");
  expect(recipe.cookware.map(({ name, amount }) => [name, written(amount)])).toEqual([
    ["pan", null],
    ["bowls", "2"],
  ]);
});

test("a recipe reference names its target, from the recipe directory or the own folder", async () => {
  const server = await serve({
    "Main/a.cook":
      "@./Sauces/Red{1%l} @./b{} @../Sauces/Red.cook{} @./Sauces/Missing{} @../../etc/passwd{} @Sauces/Red{}",
    "Main/b.cook": "",
    "Sauces/Red.cook": "",
  });
  const recipe = await server.recipe("Main/a.cook");
  expect(itemsOfType(recipe, "ingredient").map(({ name, recipe }) => [name, recipe])).toEqual([
    ["Red", "Sauces/Red.cook"],
    ["b", "Main/b.cook"],
    ["Red", "Sauces/Red.cook"],
    ["Missing", null],
    ["passwd", null],
    ["Sauces/Red", null],
  ]);
  expect(recipe.ingredients[0]!.ingredients[0]).toMatchObject({ name: "Red" });
});

test("step photos are counted across the whole recipe", async () => {
  const server = await serve(join(TEST_DATA, "design"));
  const recipe = await server.recipe("Asian/Teriyaki Salmon Bowl.cook");
  const photos = recipe.sections.map((section) =>
    section.blocks.map((block) => (block.type === "step" ? block.photo : "note")),
  );
  expect(photos).toEqual([[null], ["Asian/Teriyaki Salmon Bowl.2.jpg"], [null, null, "note", null]]);
  expect(recipe.photo).toBeNull();
});

test("the folder photo is also the photo of a recipe named folder", async () => {
  const server = await serve({ "A/folder.cook": "", "A/FOLDER.jpg": "", "A/other.cook": "" });
  expect((await server.recipe("A/folder.cook")).photo).toBe("A/FOLDER.jpg");
  expect((await server.recipe("A/other.cook")).photo).toBeNull();
});

test("an unclosed information block makes a recipe faulty", async () => {
  const directory = join(TEST_DATA, "design");
  const server = await serve(directory);
  const recipe = await server.faultyRecipe("Basics/Vegetable Stock.cook");
  expect(recipe).toMatchObject({
    title: "Vegetable Stock",
    file: join(directory, "Basics/Vegetable Stock.cook"),
    error: { kind: "unclosed-information-block", line: 1, closeAfterLine: 3 },
  });
  expect(recipe.text).toMatch(/^---\ntitle: Vegetable Stock\n/);

  const basics = await server.folder("Basics");
  expect(basics.recipes).toMatchObject([{ title: "Vegetable Stock", faulty: true }]);
  expect(basics.recipeCount).toBe(2);
});

test("invalid YAML makes a recipe faulty, with its line", async () => {
  const server = await serve({ "File name.cook": "---\ntitle: Soup\ntags: [a, b\n---\nBoil.\n", "b.cook": "Boil." });
  const recipe = await server.faultyRecipe("File name.cook");
  expect(recipe.title).toBe("File name");
  expect(recipe.error).toMatchObject({ kind: "invalid-information-block", line: 3 });
  expect((await server.recipe("b.cook")).title).toBe("b");
});

test("a file that isn't UTF-8 is faulty, with its line", async () => {
  const server = await serve({ "a.cook": Buffer.from("Boil\nthe cr\u00e8me", "latin1") });
  const recipe = await server.faultyRecipe("a.cook");
  expect(recipe.error).toEqual({ kind: "not-utf-8", line: 2 });
  expect(recipe.text).toContain("Boil");
});

test("a file that can't be read is faulty", async () => {
  const directory = await createDirectory({ "a.cook": "" });
  await chmod(join(directory, "a.cook"), 0);
  onTestFinished(() => chmod(join(directory, "a.cook"), 0o600));
  const server = await serve(directory);
  expect(await server.faultyRecipe("a.cook")).toMatchObject({ error: { kind: "unreadable" }, text: null });
  expect((await server.folder()).recipes).toMatchObject([{ title: "a", faulty: true }]);
});

test("unknown recipes and other files are not found", async () => {
  const server = await serve({ "a.cook": "", "b.menu": "", "A/b.cook": "" });
  for (const path of ["b.cook", "b.menu", "A", "a", ""]) {
    expect((await server.get(`/api/recipes/${path}`)).statusCode, path).toBe(404);
  }
});

test("names with special characters and long paths work", async () => {
  const path = `${"Long name ".repeat(12)}/100% Käse? #1 & \u0065\u0301clair.cook`;
  const server = await serve({ [path]: "" });
  expect((await server.recipe(path)).title).toBe("100% Käse? #1 & \u0065\u0301clair");
  expect((await server.recipe(path.normalize("NFC"))).path).toBe(path);
});

test("references to different recipes of the same name are not added up", async () => {
  const recipe = await readRecipe("@./A/Stock{1%l} @./B/Stock{2%l} @Stock{3%l} @./A/Stock{4%l}");
  expect(recipe.ingredients[0]!.ingredients.map(line)).toEqual(["Stock: 5 l", "Stock: 2 l", "Stock: 3 l"]);
});

test("numbers in the information block stay as written", async () => {
  const recipe = await readInformation("title: 007\nsource: 0123\ntags: [1.0, 2e3]\ndescription:\nprep time: 1.50");
  expect(recipe).toMatchObject({ title: "007", source: { text: "0123" }, tags: ["1.0", "2e3"], description: null });
  expect(recipe.time.prep).toBe("1.50");
  expect((await readInformation("title: ~\ntags: null")).title).toBe("Test");
});
