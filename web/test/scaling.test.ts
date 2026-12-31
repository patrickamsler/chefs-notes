import type { Amount, Quantity } from "server";
import { expect, test } from "vitest";
import { formatAmount } from "../src/format.ts";
import { scaleAmount } from "../src/scaling.ts";

const number = (value: number, text = String(value)): Quantity => ({ type: "number", text, value });
const range = (start: number, end: number): Quantity => ({ type: "range", text: `${start}-${end}`, start, end });
const words = (text: string): Quantity => ({ type: "text", text });

/** The amount as shown after changing the servings, such as from 4 to 6. */
function scaled(quantity: Quantity, unit: string | null, from: number, to: number, fixed = false): string {
  const amount: Amount = { quantity, unit, fixed };
  return formatAmount(scaleAmount(amount, to / from));
}

test.each([
  ["350 g", number(350), "g", 4, 6, "525 g"],
  ["a value between two steps", number(250), "g", 4, 3, "190 g"],
  ["a tie", number(22), "ml", 4, 5, "30 ml"],
  ["exactly 20", number(10), "g", 1, 2, "20 g"],
  ["1000 g, which isn't converted", number(500), "g", 1, 2, "1000 g"],
])("from 20 g or 20 ml, amounts are rounded to the nearest 5: %s", (_, quantity, unit, from, to, expected) => {
  expect(scaled(quantity, unit, from, to)).toBe(expected);
});

test.each([
  ["¼", number(1), "tbsp", 4, 5, "1¼ tbsp"],
  ["⅓", number(1), "tsp", 3, 1, "⅓ tsp"],
  ["½", number(3), "tbsp", 4, 6, "4½ tbsp"],
  ["⅔", number(1), "cup", 3, 2, "⅔ cup"],
  ["¾", number(0.5, "1/2"), "tsp", 4, 6, "¾ tsp"],
  ["a third written as a decimal", number(0.33), "cup", 1, 2, "⅔ cup"],
  ["a whole number", number(2), "tbsp", 4, 6, "3 tbsp"],
  ["one decimal place", number(1.5), "kg", 4, 5, "1.9 kg"],
  ["below 20 g", number(12), "g", 4, 5, "15 g"],
  ["below 20 g, one decimal place", number(7), "g", 5, 6, "8.4 g"],
  ["other units from 20", number(21), "cl", 1, 2, "42 cl"],
  ["German units", number(1), "EL", 4, 5, "1¼ EL"],
  ["units in another letter case", number(1), "L", 4, 5, "1¼ L"],
  ["never down to nothing", number(0.25, "1/4"), "tsp", 8, 1, "0.03 tsp"],
])("other measured amounts use fractions or one decimal place: %s", (_, quantity, unit, from, to, expected) => {
  expect(scaled(quantity, unit, from, to)).toBe(expected);
});

test.each([
  ["1 clove for 4 becomes 1¼ for 5", number(1), "clove", 4, 5, "1¼ clove"],
  ["without a unit", number(1), null, 4, 6, "1½"],
  ["to the nearest quarter", number(2), null, 5, 6, "2½"],
  ["a third becomes a quarter", number(1), null, 3, 4, "1¼"],
  ["a tie goes up", number(1), "slices", 8, 9, "1¼ slices"],
  ["never below ¼", number(1), "bunch", 10, 1, "¼ bunch"],
  ["nothing stays nothing", number(0), null, 4, 6, "0"],
])("countable amounts are rounded to quarters: %s", (_, quantity, unit, from, to, expected) => {
  expect(scaled(quantity, unit, from, to)).toBe(expected);
});

test("ranges scale at both ends", () => {
  expect(scaled(range(2, 3), "tbsp", 4, 8)).toBe("4–6 tbsp");
  expect(scaled(range(1, 2), null, 4, 5)).toBe("1¼–2½");
});

test("a range whose ends round to the same amount becomes one amount", () => {
  expect(scaled(range(1, 2), "cloves", 8, 1)).toBe("¼ cloves");
});

test("fixed amounts and amounts in words never change", () => {
  expect(scaled(number(1), "pinch", 4, 8, true)).toBe("1 pinch");
  expect(scaled(words("a few"), "sprigs", 4, 8)).toBe("a few sprigs");
});

test("at the original servings, amounts stay as written", () => {
  expect(scaled(number(123), "g", 4, 4)).toBe("123 g");
  expect(scaled(number(0.2), null, 4, 4)).toBe("0.2");
});
