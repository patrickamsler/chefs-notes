import { type Character, toText } from "./characters.ts";
import type { Quantity } from "./types.ts";

const WHITE_SPACE = String.raw`[\p{Zs}\t]`;
const INTEGER = "(?:0|[1-9][0-9]*)";
const FRACTION = `${INTEGER}${WHITE_SPACE}*/${WHITE_SPACE}*${INTEGER}`;
const NUMBER = `(?:${INTEGER})?\\.[0-9]+|(?:${INTEGER}${WHITE_SPACE}+)?${FRACTION}|${INTEGER}`;

const ONE_NUMBER = new RegExp(`^(?:${NUMBER})$`, "u");
const RANGE = new RegExp(`^(${NUMBER})${WHITE_SPACE}*[-–—]${WHITE_SPACE}*(${NUMBER})$`, "u");
const MIXED_NUMBER = new RegExp(`^(?:(${INTEGER})${WHITE_SPACE}+)?(${INTEGER})${WHITE_SPACE}*/${WHITE_SPACE}*(${INTEGER})$`, "u");

/** Reads a trimmed quantity. What is neither a range nor a number is text. */
export function parseQuantity(characters: Character[]): Quantity {
  const text = toText(characters);
  if (characters.some((character) => character.escaped)) return { type: "text", text };

  const [, first, second] = RANGE.exec(text) ?? [];
  if (first !== undefined && second !== undefined) {
    const start = toNumber(first);
    const end = toNumber(second);
    if (Number.isFinite(start) && Number.isFinite(end)) return { type: "range", text, start, end };
  } else if (ONE_NUMBER.test(text)) {
    const value = toNumber(text);
    if (Number.isFinite(value)) return { type: "number", text, value };
  }
  return { type: "text", text };
}

/** Not finite for a fraction such as `1/0`. */
function toNumber(written: string): number {
  const [, whole, numerator, denominator] = MIXED_NUMBER.exec(written) ?? [];
  if (numerator === undefined) return Number(written);
  return Number(whole ?? 0) + Number(numerator) / Number(denominator);
}
