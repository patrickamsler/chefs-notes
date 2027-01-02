import { readFile, stat } from "node:fs/promises";
import { type Block, parseRecipe } from "cooklang";
import type { FastifyBaseLogger } from "fastify";
import type { FileError } from "../api-types.ts";
import type { DirectoryListing, File } from "./directory-listing.ts";
import { type Information, readInformation } from "./information-block.ts";

export type RecipeContent =
  { ok: true; information: Information; blocks: Block[] } | { ok: false; error: FileError; text: string | null };

/** Reads recipes and keeps them until their file changes. */
export class RecipeReader {
  private readonly cache = new Map<string, { version: string; content: RecipeContent }>();

  async read(file: File, log: FastifyBaseLogger): Promise<RecipeContent> {
    let version: string;
    let bytes: Uint8Array;
    try {
      const { mtimeNs, ctimeNs, size, ino } = await stat(file.realPath, { bigint: true });
      version = [file.realPath, mtimeNs, ctimeNs, size, ino].join(" ");
      const cached = this.cache.get(file.path);
      if (cached?.version === version) return cached.content;
      bytes = await readFile(file.realPath);
    } catch (error) {
      log.warn({ recipe: file.path, err: error }, "Can't read a recipe");
      return { ok: false, error: { kind: "unreadable" }, text: null };
    }

    const content = parse(bytes, file.path, log);
    this.cache.set(file.path, { version, content });
    return content;
  }

  /** Forgets the recipes that are gone. */
  prune(listing: DirectoryListing): void {
    for (const path of this.cache.keys()) if (!listing.hasRecipe(path)) this.cache.delete(path);
  }
}

function parse(bytes: Uint8Array, recipe: string, log: FastifyBaseLogger): RecipeContent {
  const text = decode(bytes);
  if (text === null) {
    const error: FileError = { kind: "not-utf-8", line: findInvalidLine(bytes) };
    return { ok: false, error, text: new TextDecoder().decode(bytes) };
  }

  const result = parseRecipe(text);
  if (!result.ok) {
    const { kind, line } = result.error;
    return { ok: false, error: { kind, line, closeAfterLine: findLastInformationLine(text) }, text };
  }
  const { informationBlock, blocks, warnings } = result.recipe;
  const read = readInformation(informationBlock);
  if (!read.ok) return { ok: false, error: read.error, text };

  for (const problem of read.problems) log.warn({ recipe }, problem);
  for (const { line, text } of warnings)
    log.warn({ recipe, line, text }, "Skipped a line in the outdated metadata form");
  return { ok: true, information: read.information, blocks };
}

function decode(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function findInvalidLine(bytes: Uint8Array): number {
  let line = 1;
  let start = 0;
  for (let end = bytes.indexOf(10); end !== -1; end = bytes.indexOf(10, start)) {
    if (decode(bytes.subarray(start, end)) === null) return line;
    start = end + 1;
    line++;
  }
  return line;
}

/** Guesses where an unclosed information block should end: before the first empty line. */
function findLastInformationLine(text: string): number {
  const lines = text.trimEnd().split(/\r\n|\n|\r/);
  const emptyLine = lines.findIndex((line, index) => index > 0 && line.trim() === "");
  return emptyLine === -1 ? lines.length : emptyLine;
}
