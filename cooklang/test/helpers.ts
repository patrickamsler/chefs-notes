import { type Block, parseRecipe, type Recipe } from "../src/index.ts";

/** Parses text that is expected not to be faulty. */
export function parsed(source: string): Recipe {
  const result = parseRecipe(source);
  if (!result.ok) throw new Error(`${result.error.kind} at line ${result.error.line}`);
  return result.recipe;
}

export function blocks(source: string): Block[] {
  return parsed(source).blocks;
}

/** The text of each step, for steps without components. */
export function texts(recipe: Recipe): string[] {
  return recipe.blocks.map((block) => {
    if (block.type !== "step") throw new Error(`Expected only steps, got a ${block.type}`);
    return block.items.map((item) => (item.type === "text" ? item.value : `<${item.type}>`)).join("");
  });
}
