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

/** The source of a pattern for one white space character. Needs the "u" flag. */
export const WHITE_SPACE = String.raw`[\p{Zs}\t]`;

const ONE_WHITE_SPACE = new RegExp(WHITE_SPACE, "u");

/** An escaped new line. It continues the line it stands in. */
const HARD_BREAK: Character = { value: "\n", escaped: true };

/** A new line inside a paragraph, read as a space. */
const SOFT_BREAK: Character = { value: " ", escaped: false };

const LEXEME = new RegExp(
  [
    String.raw`\\(?<escaped>${NEW_LINE.source}|[^])`,
    // The grammar would start a comment here, but the official tests keep a bare "---" as text.
    String.raw`(?<dashes>---(?=${WHITE_SPACE}*(?:${NEW_LINE.source}|$)))`,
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
      const escapesNewLine = NEW_LINE.test(escaped);
      add(escapesNewLine ? HARD_BREAK : { value: escaped, escaped: true });
      if (escapesNewLine) number++;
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
  return !character.escaped && isAnyWhiteSpace(character);
}

/** Whether this is white space, escaped or not. */
export function isAnyWhiteSpace(character: Character): boolean {
  return ONE_WHITE_SPACE.test(character.value);
}

/** Joins the lines of a paragraph. */
export function joinLines(lines: Character[][]): Character[] {
  return lines.flatMap((line, index) => (index === 0 ? line : [SOFT_BREAK, ...line]));
}

export function toText(characters: Character[]): string {
  return characters.map((character) => character.value).join("");
}

/** Removes white space and line breaks around the characters, but no escaped white space. */
export function trim(characters: Character[]): Character[] {
  const isKept = (character: Character) => !isWhiteSpace(character) && !isHardBreak(character);
  return characters.slice(characters.findIndex(isKept), characters.findLastIndex(isKept) + 1);
}
