import {
  type Character,
  isAnyWhiteSpace,
  isHardBreak,
  isMarker,
  isWhiteSpace,
  joinLines,
  toText,
} from "./characters.ts";
import type { Note, NoteRun } from "./types.ts";

/** The formatting of one character, or null if it is markup and not part of the text. */
type Format = Omit<NoteRun, "value"> | null;

/** What CommonMark calls a delimiter run: a row of the same unescaped `*` or `_`. `start` and `end` close in as its characters are used up. */
interface DelimiterRow {
  marker: string;
  start: number;
  end: number;
  length: number;
  canOpen: boolean;
  canClose: boolean;
}

interface OpenBracket {
  index: number;
  /** Number of delimiter rows before the bracket. */
  rowsBefore: number;
}

/** Parses the lines of a note, whose first starts with `>`. Returns null if it has no text. */
export function parseNote(lines: Character[][]): Note | null {
  const characters = joinLines(lines.map(dropNoteMarker));
  const formats = readFormats(characters);
  const runs: NoteRun[] = [];
  let previous: Format = null;
  for (const [index, { value }] of characters.entries()) {
    const format = formats[index]!;
    if (format === null) continue;
    if (previous && isSameFormat(previous, format)) runs.at(-1)!.value += value;
    else runs.push({ value, ...format });
    previous = format;
  }
  return runs.some((run) => run.value.trim() !== "") ? { type: "note", runs } : null;
}

/** Drops the `>` that a line of a note may start with, and the white space after it. */
function dropNoteMarker(line: Character[]): Character[] {
  return isMarker(line[0], ">") ? line.slice(skipWhiteSpace(line, 1)) : line;
}

function isSameFormat(a: NonNullable<Format>, b: NonNullable<Format>): boolean {
  return a.strong === b.strong && a.emphasis === b.emphasis && a.link === b.link;
}

/** Follows the CommonMark algorithm for nested emphasis and links. */
function readFormats(characters: Character[]): Format[] {
  const formats: Format[] = characters.map(() => ({ strong: false, emphasis: false, link: null }));
  const rows: DelimiterRow[] = [];
  let brackets: OpenBracket[] = [];

  let index = 0;
  while (index < characters.length) {
    const character = characters[index]!;
    if (isMarker(character, "*") || isMarker(character, "_")) {
      const row = readDelimiterRow(characters, index);
      rows.push(row);
      index = row.end;
      continue;
    }
    if (isMarker(character, "[")) brackets.push({ index, rowsBefore: rows.length });
    if (isMarker(character, "]")) {
      const bracket = brackets.pop();
      const target = bracket && matchLinkTarget(characters, index + 1);
      if (target) {
        pairDelimiters(rows.splice(bracket.rowsBefore), formats);
        applyFormat(formats, bracket.index + 1, index, { link: target.destination });
        formats[bracket.index] = null;
        formats.fill(null, index, target.end);
        // A link can't hold another link, so no earlier bracket opens one around this.
        brackets = [];
        index = target.end;
        continue;
      }
    }
    index++;
  }
  pairDelimiters(rows, formats);
  return formats;
}

function applyFormat(formats: Format[], start: number, end: number, format: Partial<NonNullable<Format>>): void {
  for (let index = start; index < end; index++) {
    const current = formats[index];
    if (current) formats[index] = { ...current, ...format };
  }
}

/** Decides by the characters around the row whether it can open or close emphasis. */
function readDelimiterRow(characters: Character[], start: number): DelimiterRow {
  const marker = characters[start]!.value;
  let end = start;
  while (isMarker(characters[end], marker)) end++;

  const before = classify(characters[start - 1]);
  const after = classify(characters[end]);
  const leftFlanking = after !== "space" && (after !== "punctuation" || before !== "other");
  const rightFlanking = before !== "space" && (before !== "punctuation" || after !== "other");
  const isUnderscore = marker === "_";
  return {
    marker,
    start,
    end,
    length: end - start,
    canOpen: leftFlanking && (!isUnderscore || !rightFlanking || before === "punctuation"),
    canClose: rightFlanking && (!isUnderscore || !leftFlanking || after === "punctuation"),
  };
}

function classify(character: Character | undefined): "space" | "punctuation" | "other" {
  if (character === undefined || isAnyWhiteSpace(character) || isHardBreak(character)) return "space";
  return /[\p{P}\p{S}]/u.test(character.value) ? "punctuation" : "other";
}

/** Pairs opening with closing delimiters and formats what is between them. Uses up `rows`. */
function pairDelimiters(rows: DelimiterRow[], formats: Format[]): void {
  let closerIndex = 0;
  while (closerIndex < rows.length) {
    const closer = rows[closerIndex]!;
    const openerIndex = closer.canClose ? rows.slice(0, closerIndex).findLastIndex((row) => canPair(row, closer)) : -1;
    if (openerIndex === -1) {
      closerIndex++;
      continue;
    }

    const opener = rows[openerIndex]!;
    const isStrong = opener.end - opener.start >= 2 && closer.end - closer.start >= 2;
    const used = isStrong ? 2 : 1;
    applyFormat(formats, opener.end, closer.start, isStrong ? { strong: true } : { emphasis: true });
    formats.fill(null, opener.end - used, opener.end);
    formats.fill(null, closer.start, closer.start + used);
    opener.end -= used;
    closer.start += used;

    // Rows between the two found no partner and can't pair across this emphasis.
    const remaining = [opener, closer].filter((row) => row.start < row.end);
    rows.splice(openerIndex, closerIndex - openerIndex + 1, ...remaining);
    closerIndex = openerIndex + (remaining.includes(opener) ? 1 : 0);
  }
}

function canPair(opener: DelimiterRow, closer: DelimiterRow): boolean {
  if (opener.marker !== closer.marker || !opener.canOpen) return false;
  const isAmbiguous = opener.canClose || closer.canOpen;
  const isMultipleOfThree = (length: number) => length % 3 === 0;
  return (
    !isAmbiguous ||
    !isMultipleOfThree(opener.length + closer.length) ||
    (isMultipleOfThree(opener.length) && isMultipleOfThree(closer.length))
  );
}

/** Matches `(destination "title")`. The title is dropped. */
function matchLinkTarget(characters: Character[], start: number): { destination: string; end: number } | null {
  if (!isMarker(characters[start], "(")) return null;
  const destinationStart = skipWhiteSpace(characters, start + 1);
  const destination = isMarker(characters[destinationStart], "<")
    ? matchBracketedDestination(characters, destinationStart)
    : matchBareDestination(characters, destinationStart);
  if (!destination) return null;

  let end = skipWhiteSpace(characters, destination.end);
  if (end > destination.end || destination.endsInWhiteSpace)
    end = skipWhiteSpace(characters, skipTitle(characters, end));
  return isMarker(characters[end], ")") ? { destination: destination.text, end: end + 1 } : null;
}

interface Destination {
  text: string;
  end: number;
  /** Whether `end` is already past some of the white space that follows. */
  endsInWhiteSpace: boolean;
}

function matchBracketedDestination(characters: Character[], start: number): Destination | null {
  let end = start + 1;
  while (end < characters.length && !isMarker(characters[end], "<") && !isMarker(characters[end], ">")) end++;
  if (!isMarker(characters[end], ">")) return null;
  return { text: toText(characters.slice(start + 1, end)), end: end + 1, endsInWhiteSpace: false };
}

/** Ends at white space or at the `)` that closes the link. */
function matchBareDestination(characters: Character[], start: number): Destination | null {
  let openParentheses = 0;
  let end = start;
  for (; end < characters.length; end++) {
    const character = characters[end]!;
    if (isWhiteSpace(character) || isHardBreak(character)) break;
    if (isAnyWhiteSpace(character)) {
      // White space ends the destination even when escaped, and leaves the "\" in it.
      return openParentheses === 0
        ? { text: `${toText(characters.slice(start, end))}\\`, end: end + 1, endsInWhiteSpace: true }
        : null;
    }
    if (isMarker(character, "(")) openParentheses++;
    if (isMarker(character, ")") && openParentheses-- === 0) break;
  }
  if (end === start || openParentheses > 0) return null;
  return { text: toText(characters.slice(start, end)), end, endsInWhiteSpace: false };
}

/** Index after the title that starts here, or `start` if there is none. */
function skipTitle(characters: Character[], start: number): number {
  const closing = { '"': '"', "'": "'", "(": ")" }[characters[start]?.value ?? ""];
  if (closing === undefined || characters[start]!.escaped) return start;
  const end = characters.findIndex((character, index) => index > start && isMarker(character, closing));
  return end === -1 ? start : end + 1;
}

function skipWhiteSpace(characters: Character[], start: number): number {
  let index = start;
  while (index < characters.length && isWhiteSpace(characters[index]!)) index++;
  return index;
}
