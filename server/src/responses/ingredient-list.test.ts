import { parseRecipe } from "cooklang";
import { expect, test } from "vitest";
import { listIngredientNames, listIngredients } from "./ingredient-list.ts";
import { toLine } from "../test-helpers.ts";

function parse(source: string) {
  const result = parseRecipe(source);
  if (!result.ok) throw new Error(result.error.kind);
  return result.recipe.blocks;
}

/** The ingredient list of a recipe without sections. */
function listOf(source: string) {
  const [group, ...others] = listIngredients(parse(source));
  if (!group || group.section !== null || others.length > 0) throw new Error("Expected a single group without a name");
  return group.ingredients;
}

const linesOf = (source: string) => listOf(source).map(toLine);

test("equal ingredients are added up where the first one stands", () => {
  expect(linesOf("@oil{1%tbsp} @leek{2} @oil{3%tbsp}")).toEqual(["oil: 4 tbsp", "leek: 2"]);
});

test("a number and a range add up to a range", () => {
  const [oil] = listOf("@oil{1%tbsp} @oil{2-3%tbsp}");
  expect(oil!.amount!.quantity).toEqual({ type: "range", text: "3-4", start: 3, end: 4 });
});

test("ingredients that differ in more than the quantity stay apart", () => {
  expect(linesOf("@oil{1%tbsp} @oil{1%tsp} @oil{1%tbsp}(warm) @?oil{1%tbsp} @oil{=1%tbsp} @oil")).toEqual([
    "oil: 1 tbsp",
    "oil: 1 tsp",
    "oil, warm: 1 tbsp",
    "oil, optional: 1 tbsp",
    "oil: =1 tbsp",
    "oil: null",
  ]);
});

test("an ingredient without an amount is listed once", () => {
  expect(linesOf("@salt @salt")).toEqual(["salt: null"]);
});

test("amounts in words are not added up", () => {
  expect(linesOf("@herbs{some} @herbs{some}")).toEqual(["herbs: some", "herbs: some"]);
});

test("fractions add up to a fraction, and decimals without rounding errors", () => {
  expect(linesOf("@flour{1/2%cup} @flour{1 1/4%cup}")).toEqual(["flour: 1 3/4 cup"]);
  expect(linesOf("@milk{0.1%l} @milk{0.2%l}")).toEqual(["milk: 0.3 l"]);
});

test("each section that has ingredients gets its own list", () => {
  const groups = listIngredients(
    parse("@oil{1%tbsp} @oil{2%tbsp}\n\n== Next ==\n\n@?oil{=1%tbsp}(warm)\n\n== Empty ==\n"),
  );
  expect(groups.map(({ section, ingredients }) => [section, ingredients.map(toLine)])).toEqual([
    [null, ["oil: 3 tbsp"]],
    ["Next", ["oil, warm, optional: =1 tbsp"]],
  ]);
});

test("references to different recipes of the same name are not added up", () => {
  expect(linesOf("@./A/Stock{1%l} @./B/Stock{2%l} @Stock{3%l} @./A/Stock{4%l}")).toEqual([
    "Stock: 5 l",
    "Stock: 2 l",
    "Stock: 3 l",
  ]);
});

test("only a recipe reference is shortened to the name of its recipe", () => {
  const source = "@./Sauces/Red.cook{1%l} @./Sauces/Missing{} @Sauces/Red{}";
  expect(listOf(source).map(({ name }) => name)).toEqual(["Red", "Missing", "Sauces/Red"]);
});

test("the names are in the order they are mentioned, across sections", () => {
  expect(listIngredientNames(parse("@salt @./Sauces/Red{} #pan\n\n> Note\n\n== Next ==\n\n@oil"))).toEqual([
    "salt",
    "Red",
    "oil",
  ]);
});
