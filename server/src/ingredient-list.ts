import type { Quantity } from "cooklang";
import type { Ingredient } from "./api-types.ts";

/** Adds up entries that differ only in their quantity. Each stands where it is first mentioned. */
export function addUpIngredients(ingredients: Ingredient[]): Ingredient[] {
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
