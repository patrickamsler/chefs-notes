import type { Amount, Ingredient, Quantity, Recipe } from "server";

/** Every other unit, and an amount without one, is countable. */
const MEASURED_UNITS = new Set(
  ["mg", "g", "kg", "ml", "cl", "dl", "l", "tsp", "tbsp", "cup", "oz", "fl oz", "lb", "tl", "el"], // in lower case
);

const FRACTIONS = [
  ["1/4", 1 / 4],
  ["1/3", 1 / 3],
  ["1/2", 1 / 2],
  ["2/3", 2 / 3],
  ["3/4", 3 / 4],
] as const;

/** Wide enough for a third written as 0.33, also when it is doubled. */
const FRACTION_TOLERANCE = 0.01;

/** Scales the ingredient list and the ingredients of the steps. Times and cookware stay as they are. */
export function scaleRecipe(recipe: Recipe, factor: number): Recipe {
  const scale = <T extends Ingredient>(ingredient: T): T => ({
    ...ingredient,
    amount: ingredient.amount && scaleAmount(ingredient.amount, factor),
  });
  return {
    ...recipe,
    ingredients: recipe.ingredients.map((group) => ({ ...group, ingredients: group.ingredients.map(scale) })),
    sections: recipe.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) =>
        block.type === "step"
          ? { ...block, items: block.items.map((item) => (item.type === "ingredient" ? scale(item) : item)) }
          : block,
      ),
    })),
  };
}

/** Scales and rounds an amount. With a factor of 1 it stays as written. */
export function scaleAmount(amount: Amount, factor: number): Amount {
  const { quantity, unit, fixed } = amount;
  if (fixed || factor === 1 || quantity.type === "text") return amount;

  const scale = (value: number) => round(value * factor, unit);
  if (quantity.type === "number") return { ...amount, quantity: toQuantity(scale(quantity.value)) };

  const start = toQuantity(scale(quantity.start));
  const end = toQuantity(scale(quantity.end));
  if (start.text === end.text) return { ...amount, quantity: start };
  const text = `${start.text}-${end.text}`;
  return { ...amount, quantity: { type: "range", text, start: start.value, end: end.value } };
}

function round(scaled: number, unit: string | null): number {
  // Hides the rounding errors of multiplying, which could turn a tie down.
  const value = Number(scaled.toPrecision(10));
  if (value === 0) return 0;

  const measure = unit?.toLowerCase() ?? "";
  if (!MEASURED_UNITS.has(measure)) return Math.max(0.25, Math.round(value * 4) / 4);
  if ((measure === "g" || measure === "ml") && value >= 20) return Math.round(value / 5) * 5;

  const whole = Math.floor(value);
  const fraction = FRACTIONS.find(([, size]) => Math.abs(value - whole - size) < FRACTION_TOLERANCE);
  if (fraction) return whole + fraction[1];
  // An amount too small for one decimal place would become 0.
  return Math.round(value * 10) / 10 || Number(value.toPrecision(1));
}

/** Writes a rounded value the way it could stand in a recipe, such as `1 1/2`. */
function toQuantity(value: number): Extract<Quantity, { type: "number" }> {
  const whole = Math.floor(value);
  const fraction = FRACTIONS.find(([, size]) => whole + size === value)?.[0];
  const text = fraction === undefined ? String(value) : whole === 0 ? fraction : `${whole} ${fraction}`;
  return { type: "number", text, value };
}
