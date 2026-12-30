/** One character of a recipe, after comments are removed and escapes are read. */
export interface Character {
  value: string;
  /** Escaped, so it is plain text: it marks, starts and ends nothing. */
  escaped: boolean;
}

export interface Line {
  /** Line of the file on which the first remaining character stands, counted from 1. */
  number: number;
  characters: Character[];
}

/** "\r\n" counts as one new line. */
export const NEW_LINE = /\r\n|[\n\v\f\r\u0085\u2028\u2029]/;

/** An escaped new line. It continues the line it stands in. */
const HARD_BREAK: Character = { value: "\n", escaped: true };

/** A new line inside a paragraph, read as a space. */
export const SOFT_BREAK: Character = { value: " ", escaped: false };

const LEXEME = new RegExp(
  [
    String.raw`\\(?<escaped>${NEW_LINE.source}|[^])`,
    // The grammar would start a comment here, but the official tests keep a bare "---" as text.
    String.raw`(?<dashes>---(?=[\p{Zs}\t]*(?:${NEW_LINE.source}|$)))`,
    String.raw`(?<comment>--.*?(?=${NEW_LINE.source}|$)|\[-[^]*?-\])`,
    `(?<newLine>${NEW_LINE.source})`,
    "[^]",
  ].join("|"),
  "gu",
);

/** Splits the text into lines, whose first is line `firstNumber` of the file. */
export function readLines(source: string, firstNumber: number): Line[] {
  let number = firstNumber;
  let line: Line = { number, characters: [] };
  const lines = [line];

  const add = (character: Character) => {
    if (line.characters.length === 0) line.number = number;
    line.characters.push(character);
  };

  for (const match of source.matchAll(LEXEME)) {
    const { escaped, dashes, comment, newLine } = match.groups!;
    if (escaped !== undefined) {
      const isHardBreak = NEW_LINE.test(escaped);
      add(isHardBreak ? HARD_BREAK : { value: escaped, escaped: true });
      if (isHardBreak) number++;
    } else if (dashes !== undefined) {
      for (const value of dashes) add({ value, escaped: false });
    } else if (comment !== undefined) {
      number += comment.split(NEW_LINE).length - 1;
    } else if (newLine !== undefined) {
      number++;
      line = { number, characters: [] };
      lines.push(line);
    } else {
      add({ value: match[0], escaped: false });
    }
  }
  return lines;
}

/** Whether there is a character here and it is the unescaped `marker`. */
export function isMarker(character: Character | undefined, marker: string): boolean {
  return character !== undefined && !character.escaped && character.value === marker;
}

export function isHardBreak(character: Character): boolean {
  return character.value === "\n";
}

export function isWhiteSpace(character: Character): boolean {
  return !character.escaped && /[\p{Zs}\t]/u.test(character.value);
}

export function toText(characters: Character[]): string {
  return characters.map((character) => character.value).join("");
}

/** Removes white space and line breaks around the characters, but no escaped white space. */
export function trim(characters: Character[]): Character[] {
  const isKept = (character: Character) => !isWhiteSpace(character) && !isHardBreak(character);
  return characters.slice(characters.findIndex(isKept), characters.findLastIndex(isKept) + 1);
}
