import { expect, test } from "vitest";
import type { Amount, Ingredient, StepItem } from "./index.ts";
import { blocks } from "./test-helpers.ts";

function items(source: string): StepItem[] {
  const [step, ...others] = blocks(source);
  if (step?.type !== "step" || others.length > 0) throw new Error("Expected a single step");
  return step.items;
}

function amount(source: string): Amount | null {
  const [item, ...others] = items(`@x{${source}}`);
  if (item?.type !== "ingredient" || others.length > 0) throw new Error("Expected a single ingredient");
  return item.amount;
}

function ingredient(name: string, rest: Partial<Ingredient> = {}): Ingredient {
  return {
    type: "ingredient",
    name,
    amount: null,
    preparation: null,
    optional: false,
    isRecipeReference: false,
    ...rest,
  };
}

const text = (value: string): StepItem => ({ type: "text", value });

test("the longest fitting component is taken", () => {
  expect(items("@ground black pepper{}")).toEqual([ingredient("ground black pepper")]);
  expect(items("@salt and @pepper{}")).toEqual([ingredient("salt"), text(" and "), ingredient("pepper")]);
  expect(items("@salt and #big pot{}")).toEqual([
    ingredient("salt"),
    text(" and "),
    { type: "cookware", name: "big pot", amount: null, optional: false },
  ]);
});

test("a preparation counts towards the longest fit", () => {
  expect(items("@butter(soft {see tip} and cold) now")).toEqual([
    ingredient("butter", { preparation: "soft {see tip} and cold" }),
    text(" now"),
  ]);
  expect(items("@half(ish) cream{}")).toEqual([ingredient("half(ish) cream")]);
});

test("text that fits no component stays plain text", () => {
  for (const source of [
    "@{}",
    "@",
    "#{2}",
    "~{}",
    "~ {5}",
    "@?{}",
    "@? thyme",
    "me@",
    "~{%min}",
    "@(raw)",
    "5 # 6 ~ 7",
  ]) {
    expect(items(source)).toEqual([text(source)]);
  }
});

test("braces without a valid amount are not part of a component", () => {
  expect(items("@salt{%g}")).toEqual([ingredient("salt"), text("{%g}")]);
  expect(items("@sea salt{=}")).toEqual([ingredient("sea"), text(" salt{=}")]);
  expect(items("@sea salt{2%g")).toEqual([ingredient("sea"), text(" salt{2%g")]);
});

test("a preparation follows an ingredient directly", () => {
  expect(items("@onion{1}(peeled, diced)")).toMatchObject([{ name: "onion", preparation: "peeled, diced" }]);
  expect(items("@butter(soft)")).toEqual([ingredient("butter", { preparation: "soft" })]);
  expect(items("@corn{}(halved\nlengthways)")).toEqual([ingredient("corn", { preparation: "halved lengthways" })]);
  expect(items("@butter{} (soft)")).toEqual([ingredient("butter"), text(" (soft)")]);
  expect(items("@butter{}(soft")).toEqual([ingredient("butter"), text("(soft")]);
  expect(items("@butter{}()")).toEqual([ingredient("butter")]);
  expect(items("#pan{}(hot)")).toMatchObject([{ type: "cookware", name: "pan" }, text("(hot)")]);
});

test("names and amounts can run over a line and hold comments", () => {
  expect(items("@olive [- extra virgin -]oil\n{2\n%tbsp }")).toEqual([
    ingredient("olive oil", {
      amount: { quantity: { type: "number", text: "2", value: 2 }, unit: "tbsp", fixed: false },
    }),
  ]);
});

test("escaped characters belong to a name and mark nothing", () => {
  expect(items("@sea salt\\{x{}")).toEqual([ingredient("sea salt{x")]);
  expect(items("@\\?thyme{}")).toEqual([ingredient("?thyme")]);
  expect(items("@\\./thyme{}")).toEqual([ingredient("./thyme")]);
  expect(items("\\@salt{}")).toEqual([text("@salt{}")]);
  expect(items("@x{}(a\\)b)")).toEqual([ingredient("x", { preparation: "a)b" })]);
});

test("ingredients whose name starts with ./ or ../ are recipe references", () => {
  expect(items("@./Sauces/Salsa Verde{}")).toEqual([ingredient("./Sauces/Salsa Verde", { isRecipeReference: true })]);
  expect(items("@?../Stock{}")).toEqual([ingredient("../Stock", { isRecipeReference: true, optional: true })]);
  expect(items("@.5 fat milk{}")).toEqual([ingredient(".5 fat milk")]);
});

test("a timer has a name, an amount or both", () => {
  expect(items("~rest")).toEqual([{ type: "timer", name: "rest", amount: null }]);
  expect(items("~{1%hour}")).toEqual([
    {
      type: "timer",
      name: null,
      amount: { quantity: { type: "number", text: "1", value: 1 }, unit: "hour", fixed: false },
    },
  ]);
});

test("amounts keep the quantity as written", () => {
  expect(amount(" 1 1/2 % cups ")).toEqual({
    quantity: { type: "number", text: "1 1/2", value: 1.5 },
    unit: "cups",
    fixed: false,
  });
  expect(amount("2 – 3")).toEqual({
    quantity: { type: "range", text: "2 – 3", start: 2, end: 3 },
    unit: null,
    fixed: false,
  });
  expect(amount("a pinch")).toEqual({ quantity: { type: "text", text: "a pinch" }, unit: null, fixed: false });
  expect(amount("3%")).toMatchObject({ unit: null });
  expect(amount("3%g%h")).toMatchObject({ unit: "g%h" });
  expect(amount(" ")).toBeNull();
});

test("a leading = fixes the amount", () => {
  expect(amount(" = 1-2%tsp")).toEqual({
    quantity: { type: "range", text: "1-2", start: 1, end: 2 },
    unit: "tsp",
    fixed: true,
  });
  expect(amount("\\=1")).toEqual({ quantity: { type: "text", text: "=1" }, unit: null, fixed: false });
});

test.each([
  ["0", 0],
  ["0.25", 0.25],
  [".5", 0.5],
  ["3 / 4", 0.75],
  ["2 1/4", 2.25],
])("%s is the number %d", (written, value) => {
  expect(amount(written)?.quantity).toEqual({ type: "number", text: written, value });
});

test.each([
  ["2—3", 2, 3],
  ["1/2-1 1/2", 0.5, 1.5],
  ["3-2", 3, 2],
])("%s is a range from %d to %d", (written, start, end) => {
  expect(amount(written)?.quantity).toEqual({ type: "range", text: written, start, end });
});

test.each(["007", "00.5", "1.", "1,5", "-1", "2-few", "1/0", "1-1/0", "½", "2 3", "\\1", "1\\-2"])(
  "%s is text",
  (written) => {
    expect(amount(written)?.quantity).toEqual({ type: "text", text: written.replace("\\", "") });
  },
);
