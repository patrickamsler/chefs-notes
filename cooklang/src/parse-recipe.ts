import {
  type Character,
  isMarker,
  isWhiteSpace,
  joinLines,
  type Line,
  NEW_LINE,
  readLines,
  toText,
  trim,
  WHITE_SPACE,
} from "./characters.ts";
import { parseNote } from "./note.ts";
import { parseStep } from "./step.ts";
import type { Block, InformationBlock, ParseResult, ParseWarning, Section } from "./types.ts";

/** Parses the text of a `.cook` file. Everything but an unclosed information block can be read. */
export function parseRecipe(source: string): ParseResult {
  const split = splitInformationBlock(source.replace(/^\uFEFF/, ""));
  if (split === null) return { ok: false, error: { kind: "unclosed-information-block", line: 1 } };

  const { informationBlock, body, bodyLine } = split;
  return { ok: true, recipe: { informationBlock, ...parseBody(readLines(body, bodyLine)) } };
}

/** Returns null if the information block is never closed. */
function splitInformationBlock(
  source: string,
): { informationBlock: InformationBlock | null; body: string; bodyLine: number } | null {
  const lines = [];
  let start = 0;
  for (const newLine of source.matchAll(new RegExp(NEW_LINE, "g"))) {
    lines.push({ start, end: newLine.index, next: newLine.index + newLine[0].length });
    start = newLine.index + newLine[0].length;
  }
  lines.push({ start, end: source.length, next: source.length });

  const fence = new RegExp(`^---${WHITE_SPACE}*$`, "u");
  const isFence = ({ start, end }: { start: number; end: number }) => fence.test(source.slice(start, end));
  const [opening, ...rest] = lines;
  if (!opening || !isFence(opening)) return { informationBlock: null, body: source, bodyLine: 1 };

  const closingIndex = rest.findIndex(isFence);
  const closing = rest[closingIndex];
  if (!closing) return null;
  return {
    informationBlock: { text: source.slice(opening.next, closing.start), line: 2 },
    body: source.slice(closing.next),
    bodyLine: closingIndex + 3,
  };
}

function parseBody(lines: Line[]): { blocks: Block[]; warnings: ParseWarning[] } {
  const blocks: Block[] = [];
  const warnings: ParseWarning[] = [];
  let paragraph: Character[][] = [];

  const endParagraph = () => {
    const block = parseParagraph(paragraph);
    if (block) blocks.push(block);
    paragraph = [];
  };

  for (const { number, characters } of lines) {
    if (characters.every(isWhiteSpace)) {
      endParagraph();
    } else if (isMarker(characters[0], "=")) {
      endParagraph();
      blocks.push(parseSectionLine(characters) ?? parseStep(characters));
    } else if (isDeprecatedMetadata(characters)) {
      endParagraph();
      warnings.push({ kind: "deprecated-metadata", line: number, text: toText(characters) });
    } else {
      paragraph.push(characters);
    }
  }
  endParagraph();
  return { blocks, warnings };
}

/** Returns null for a paragraph without lines and for a note without text. */
function parseParagraph(lines: Character[][]): Block | null {
  const [first] = lines;
  if (!first) return null;
  // ">>" is kept for the deprecated metadata, so it doesn't start a note.
  if (isMarker(first[0], ">") && !isMarker(first[1], ">")) return parseNote(lines);
  return parseStep(joinLines(lines));
}

function isDeprecatedMetadata(line: Character[]): boolean {
  return isMarker(line[0], ">") && isMarker(line[1], ">") && /^>>[^:]*[^:\s][^:]*:/.test(toText(line));
}

/** Returns null if the line has text after its closing `=`. */
function parseSectionLine(line: Character[]): Section | null {
  const isEquals = (character: Character) => isMarker(character, "=");
  const nameStart = line.findIndex((character) => !isEquals(character));
  if (nameStart === -1) return { type: "section", name: null };

  const afterMarker = line.slice(nameStart);
  const closing = afterMarker.findIndex(isEquals);
  if (closing === -1) return { type: "section", name: toText(trim(afterMarker)) || null };

  const name = afterMarker.slice(0, closing);
  const afterName = afterMarker.slice(closing);
  const rest = afterName.slice(afterName.findLastIndex(isEquals) + 1);
  if (!afterName.slice(0, afterName.length - rest.length).every(isEquals) || !rest.every(isWhiteSpace)) return null;
  return { type: "section", name: toText(trim(name)) || null };
}
