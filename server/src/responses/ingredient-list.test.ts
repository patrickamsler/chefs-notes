import { parseRecipe } from "cooklang";
import { expect, test } from "vitest";
import { addUpIngredients } from "./ingredient-list.ts";
import { toLine } from "../test-helpers.ts";

/** Adds up the ingredients of this step. */
function addUp(step: string) {
  const result = parseRecipe(step);
  if (!result.ok) throw new Error(result.error.kind);
  const items = result.recipe.blocks.flatMap((block) => (block.type === "step" ? block.items : []));
  return addUpIngredients(items.filter((item) => item.type === "ingredient"));
}

const linesOf = (step: string) => addUp(step).map(toLine);

test("equal ingredients are added up where the first one stands", () => {
  expect(linesOf("@oil{1%tbsp} @leek{2} @oil{3%tbsp}")).toEqual(["oil: 4 tbsp", "leek: 2"]);
});

test("a number and a range add up to a range", () => {
  const [oil] = addUp("@oil{1%tbsp} @oil{2-3%tbsp}");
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
