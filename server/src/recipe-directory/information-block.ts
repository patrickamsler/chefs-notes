import type { InformationBlock } from "cooklang";
import { LineCounter, parseDocument } from "yaml";
import type { Duration, FileError, RecipeTime, Source } from "../api-types.ts";

export interface Information {
  title: string | null;
  description: string | null;
  tags: string[];
  servings: number | null;
  time: RecipeTime;
  source: Source | null;
}

export type InformationResult =
  { ok: true; information: Information; problems: string[] } | { ok: false; error: FileError };

export function readInformation(block: InformationBlock | null): InformationResult {
  const lineCounter = new LineCounter();
  // This schema reads every value as text, so that a title such as 007 stays as written.
  const document = parseDocument(block?.text ?? "", { lineCounter, prettyErrors: false, schema: "failsafe" });
  const firstLine = block?.line ?? 1;
  const lastLine = firstLine + (block?.text.trimEnd().split("\n").length ?? 1) - 1;

  const [error] = document.errors;
  if (error) {
    // An error that shows only at the end of the block is reported past its last line.
    const line = Math.min(firstLine + lineCounter.linePos(error.pos[0]).line - 1, lastLine);
    return { ok: false, error: { kind: "invalid-information-block", line, message: error.message } };
  }
  let content: unknown;
  try {
    content = document.toJS();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: { kind: "invalid-information-block", line: firstLine, message } };
  }

  const problems = document.warnings.map((warning) => warning.message);
  if (!isRecord(content)) {
    if (content !== null) problems.push("The information block has no keys");
    content = {};
  }
  return { ok: true, information: interpret(content as Record<string, unknown>, problems), problems };
}

function interpret(content: Record<string, unknown>, problems: string[]): Information {
  const readText = (key: string): string | null => {
    const value = content[key];
    if (isNothing(value)) return null;
    if (typeof value === "string") return value.trim() || null;
    problems.push(`"${key}" is not a text`);
    return null;
  };
  const readDuration = (key: string): Duration | null => {
    const text = readText(key);
    return text === null ? null : parseDuration(text);
  };

  const servingsText = readText("servings");
  const servings = Number(/^\d+(?:\.\d+)?/.exec(servingsText ?? "")?.[0] ?? 0) || null;
  if (servingsText !== null && servings === null) problems.push(`"servings" doesn't start with a number`);

  const prep = readDuration("prep time");
  const cook = readDuration("cook time");
  const sum = typeof prep === "number" && typeof cook === "number" ? prep + cook : null;

  const source = readText("source");
  return {
    title: readText("title"),
    description: readText("description"),
    tags: readTags(content["tags"], problems),
    servings,
    time: { total: readDuration("time") ?? sum, prep, cook },
    source: source === null ? null : { text: source, url: isWebAddress(source) ? source : null },
  };
}

function readTags(value: unknown, problems: string[]): string[] {
  if (isNothing(value)) return [];
  const values: unknown[] = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [value];
  const texts = values.filter((tag) => typeof tag === "string");
  if (texts.length < values.length) problems.push(`"tags" holds more than texts`);
  const tags = texts.map((tag) => tag.trim());
  return [...new Set(tags)].filter((tag) => tag !== "");
}

const DURATION =
  /^(?:(?<hours>\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?))?(?:\s*(?:and\s+)?(?<minutes>\d+(?:\.\d+)?)\s*(?:m|mins?|minutes?))?$/i;

/** A bare number is read as minutes. */
function parseDuration(text: string): Duration {
  if (/^\d+$/.test(text)) return Number(text);
  const { hours, minutes } = DURATION.exec(text)?.groups ?? {};
  if (hours === undefined && minutes === undefined) return text;
  return Math.round(Number(hours ?? 0) * 60 + Number(minutes ?? 0));
}

function isWebAddress(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text) && URL.canParse(text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether a key is missing or has one of the values that YAML reads as null. */
function isNothing(value: unknown): boolean {
  return value === undefined || value === null || value === "~" || value === "null";
}
