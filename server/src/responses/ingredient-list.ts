import { posix } from "node:path";
import type { Block, Ingredient, Quantity } from "cooklang";
import type { IngredientGroup } from "../api-types.ts";

/** The ingredients of each section that has some, with equal ones added up. */
export function listIngredients(blocks: Block[]): IngredientGroup[] {
  let group: { section: string | null; written: Ingredient[] } = { section: null, written: [] };
  const groups = [group];
  for (const block of blocks) {
    if (block.type === "section") {
      group = { section: block.name, written: [] };
      groups.push(group);
    } else if (block.type === "step") {
      group.written.push(...block.items.filter((item) => item.type === "ingredient"));
    }
  }
  return groups
    .filter(({ written }) => written.length > 0)
    .map(({ section, written }) => ({
      section,
      // Added up by the names as written, because different references can end in the same name.
      ingredients: addUpIngredients(written).map((ingredient) => ({
        name: toIngredientName(ingredient),
        amount: ingredient.amount,
        preparation: ingredient.preparation,
        optional: ingredient.optional,
      })),
    }));
}

/** In the order they are mentioned. */
export function listIngredientNames(blocks: Block[]): string[] {
  return blocks
    .flatMap((block) => (block.type === "step" ? block.items : []))
    .filter((item) => item.type === "ingredient")
    .map(toIngredientName);
}

/** As written, or the name of the recipe for a recipe reference. */
export function toIngredientName({ name, isRecipeReference }: Ingredient): string {
  return isRecipeReference ? toRecipeName(name) : name;
}

/** The last part of a recipe reference. */
function toRecipeName(reference: string): string {
  return posix.basename(reference).replace(/\.cook$/i, "");
}

/** Adds up entries that differ only in their quantity. Each stands where it is first mentioned. */
function addUpIngredients(ingredients: Ingredient[]): Ingredient[] {
  const entries = new Map<string, Ingredient>();
  for (const [index, ingredient] of ingredients.entries()) {
    const { name, amount, preparation, optional } = ingredient;
    // An amount in words can't be added, so it stays an entry of its own.
    const distinction = amount?.quantity.type === "text" ? index : amount !== null;
    const key = JSON.stringify([name, preparation, optional, amount?.unit, amount?.fixed, distinction]);
    const entry = entries.get(key);
    if (!entry) {
      entries.set(key, ingredient);
    } else if (entry.amount && amount) {
      const quantity = add(entry.amount.quantity, amount.quantity);
      entries.set(key, { ...entry, amount: { ...entry.amount, quantity } });
    }
  }
  return [...entries.values()];
}

function add(a: Quantity, b: Quantity): Quantity {
  if (a.type === "text" || b.type === "text") throw new Error("Amounts in words can't be added");
  const asFraction = a.text.includes("/") || b.text.includes("/");
  if (a.type === "number" && b.type === "number") {
    const value = a.value + b.value;
    return { type: "number", text: write(value, asFraction), value };
  }
  const start = startOf(a) + startOf(b);
  const end = endOf(a) + endOf(b);
  return { type: "range", text: `${write(start, asFraction)}-${write(end, asFraction)}`, start, end };
}

type Numeric = Exclude<Quantity, { type: "text" }>;

function startOf(quantity: Numeric): number {
  return quantity.type === "range" ? quantity.start : quantity.value;
}

function endOf(quantity: Numeric): number {
  return quantity.type === "range" ? quantity.end : quantity.value;
}

const FRACTIONS = [
  ["1/4", 1 / 4],
  ["1/3", 1 / 3],
  ["1/2", 1 / 2],
  ["2/3", 2 / 3],
  ["3/4", 3 / 4],
] as const;

/** Writes a sum the way its parts are written: with a fraction if one of them has one. */
function write(value: number, asFraction: boolean): string {
  // Hides the rounding errors of adding decimals, such as 0.1 + 0.2.
  if (!asFraction) return String(Number(value.toPrecision(10)));
  const whole = Math.floor(value + 1e-6);
  const fraction = FRACTIONS.find(([, size]) => Math.abs(value - whole - size) < 1e-6);
  if (!fraction) return String(Number(value.toFixed(3)));
  return whole === 0 ? fraction[0] : `${whole} ${fraction[0]}`;
}
