import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { type Amount, type Block, parseRecipe, type Quantity, type StepItem } from "../src/index.ts";
import expectedRecipes from "./expected-recipes.json" with { type: "json" };
import { parsed } from "./helpers.ts";

// The expected blocks come from the official CLI (0.43.0), not from this parser. An item is
// written as [name | amount | (preparation)], and the formatting of notes is left out.

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) => readFileSync(root + path, "utf8");
const faultyRecipe = "docs/design/recipes/Basics/Vegetable Stock.cook";

test("every sample recipe has an expected result", () => {
  const paths = globSync(["test-data/**/*.cook", "docs/design/recipes/**/*.cook"], { cwd: root });
  expect(paths.sort()).toEqual([...Object.keys(expectedRecipes), faultyRecipe].sort());
});

test.each(Object.entries(expectedRecipes))("%s", (path, expected) => {
  const source = read(path);
  const recipe = parsed(source);
  expect(recipe.blocks.flatMap(describeBlock)).toEqual(expected);
  expect(recipe.warnings).toEqual([]);

  expect(recipe.informationBlock !== null).toBe(source.startsWith("---"));
  if (recipe.informationBlock) expect(source).toContain(`---\n${recipe.informationBlock.text}---\n`);
});

test("the sample with an unclosed information block is faulty", () => {
  expect(parseRecipe(read(faultyRecipe))).toEqual({
    ok: false,
    error: { kind: "unclosed-information-block", line: 1 },
  });
});

function describeBlock(block: Block): string {
  switch (block.type) {
    case "section":
      return `= ${block.name}`;
    case "note":
      return `> ${block.runs.map((run) => run.value).join("")}`;
    case "step":
      return block.items.map(describeItem).join("");
  }
}

function describeItem(item: StepItem): string {
  if (item.type === "text") return item.value;
  const marker = { ingredient: "@", cookware: "#", timer: "~" }[item.type];
  const optional = item.type !== "timer" && item.optional ? "?" : "";
  const preparation = item.type === "ingredient" && item.preparation !== null ? `(${item.preparation})` : null;
  const parts = [item.name ?? "", item.amount && describeAmount(item.amount), preparation];
  return `${marker}${optional}[${parts.filter((part) => part !== null).join(" | ")}]`;
}

function describeAmount({ quantity, unit, fixed }: Amount): string {
  return `${fixed ? "=" : ""}${describeQuantity(quantity)}${unit === null ? "" : ` ${unit}`}`;
}

function describeQuantity(quantity: Quantity): string {
  if (quantity.type === "number") return String(quantity.value);
  if (quantity.type === "range") return `${quantity.start}–${quantity.end}`;
  return `"${quantity.text}"`;
}
