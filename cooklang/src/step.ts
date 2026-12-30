import { type Character, isHardBreak, isMarker, isWhiteSpace, toText, trim } from "./characters.ts";
import { parseQuantity } from "./quantity.ts";
import type { Amount, Step, StepItem } from "./types.ts";

/** Something read from the characters, and the index of the first character after it. */
interface Match<T> {
  value: T;
  end: number;
}

interface NameAndAmount {
  name: Character[];
  amount: Amount | null;
}

export function parseStep(characters: Character[]): Step {
  const items: StepItem[] = [];
  let text = "";
  const endText = () => {
    if (text !== "") items.push({ type: "text", value: text });
    text = "";
  };

  let index = 0;
  while (index < characters.length) {
    const component = matchComponent(characters, index);
    if (component) {
      endText();
      items.push(component.value);
      index = component.end;
    } else {
      text += characters[index]!.value;
      index++;
    }
  }
  endText();
  return { type: "step", items };
}

function matchComponent(characters: Character[], start: number): Match<StepItem> | null {
  if (isMarker(characters[start], "@")) return matchIngredient(characters, start + 1);
  if (isMarker(characters[start], "#")) return matchCookware(characters, start + 1);
  if (isMarker(characters[start], "~")) return matchTimer(characters, start + 1);
  return null;
}

function matchIngredient(characters: Character[], start: number): Match<StepItem> | null {
  const optional = isMarker(characters[start], "?");
  const nameStart = optional ? start + 1 : start;
  const multiword = matchPrepared(characters, matchMultiword(characters, nameStart));
  const oneWord = matchPrepared(characters, matchOneWord(characters, nameStart));
  const longest = multiword && oneWord && oneWord.end > multiword.end ? oneWord : (multiword ?? oneWord);
  if (!longest) return null;

  const { name, amount, preparation } = longest.value;
  return {
    value: {
      type: "ingredient",
      name: toText(name),
      amount,
      preparation,
      optional,
      isRecipeReference: startsWithMarkers(name, "./") || startsWithMarkers(name, "../"),
    },
    end: longest.end,
  };
}

/** Extends a match by the preparation that may follow it. */
function matchPrepared(
  characters: Character[],
  match: Match<NameAndAmount> | null,
): Match<NameAndAmount & { preparation: string | null }> | null {
  if (!match) return null;
  const preparation = matchPreparation(characters, match.end);
  return {
    value: { ...match.value, preparation: preparation?.value ?? null },
    end: preparation?.end ?? match.end,
  };
}

function matchCookware(characters: Character[], start: number): Match<StepItem> | null {
  const optional = isMarker(characters[start], "?");
  const component = matchNameAndAmount(characters, optional ? start + 1 : start);
  if (!component) return null;

  const { name, amount } = component.value;
  return { value: { type: "cookware", name: toText(name), amount, optional }, end: component.end };
}

function matchTimer(characters: Character[], start: number): Match<StepItem> | null {
  const component = matchNameAndAmount(characters, start);
  if (component) {
    const { name, amount } = component.value;
    return { value: { type: "timer", name: toText(name), amount }, end: component.end };
  }
  const braces = matchBraces(characters, start);
  if (!braces?.value) return null;
  return { value: { type: "timer", name: null, amount: braces.value }, end: braces.end };
}

/** Takes the longest fit. Without a preparation, a name of several words is never the shorter one. */
function matchNameAndAmount(characters: Character[], start: number): Match<NameAndAmount> | null {
  return matchMultiword(characters, start) ?? matchOneWord(characters, start);
}

function matchMultiword(characters: Character[], start: number): Match<NameAndAmount> | null {
  const first = characters[start];
  if (!first || isWhiteSpace(first) || isHardBreak(first)) return null;

  const nameEnd = findMarker(characters, "{@#~", start);
  if (nameEnd === start) return null;
  const braces = matchBraces(characters, nameEnd);
  if (!braces) return null;
  return { value: { name: trim(characters.slice(start, nameEnd)), amount: braces.value }, end: braces.end };
}

function matchOneWord(characters: Character[], start: number): Match<NameAndAmount> | null {
  let end = start;
  while (end < characters.length && isWordCharacter(characters[end]!)) end++;
  if (end === start) return null;

  const braces = matchBraces(characters, end);
  return { value: { name: characters.slice(start, end), amount: braces?.value ?? null }, end: braces?.end ?? end };
}

function isWordCharacter(character: Character): boolean {
  return !character.escaped && !isWhiteSpace(character) && !/\p{P}/u.test(character.value);
}

/** Matches `{…}`. Braces that hold only white space match without an amount. */
function matchBraces(characters: Character[], start: number): Match<Amount | null> | null {
  if (!isMarker(characters[start], "{")) return null;
  const close = findMarker(characters, "}", start + 1);
  if (close === characters.length) return null;

  const content = trim(characters.slice(start + 1, close));
  if (content.length === 0) return { value: null, end: close + 1 };

  const fixed = isMarker(content[0], "=");
  const percent = findMarker(content, "%", 0);
  const quantity = trim(content.slice(fixed ? 1 : 0, percent));
  if (quantity.length === 0) return null;
  const unit = toText(trim(content.slice(percent + 1))) || null;
  return { value: { quantity: parseQuantity(quantity), unit, fixed }, end: close + 1 };
}

/** Matches `(…)`. Empty parentheses match without a preparation. */
function matchPreparation(characters: Character[], start: number): Match<string | null> | null {
  if (!isMarker(characters[start], "(")) return null;
  const close = findMarker(characters, ")", start + 1);
  if (close === characters.length) return null;
  return { value: toText(trim(characters.slice(start + 1, close))) || null, end: close + 1 };
}

/** Index of the first of the `markers` from `start` on, or the length if there is none. */
function findMarker(characters: Character[], markers: string, start: number): number {
  for (let index = start; index < characters.length; index++) {
    const { value, escaped } = characters[index]!;
    if (!escaped && markers.includes(value)) return index;
  }
  return characters.length;
}

function startsWithMarkers(characters: Character[], markers: string): boolean {
  return [...markers].every((marker, index) => isMarker(characters[index], marker));
}
