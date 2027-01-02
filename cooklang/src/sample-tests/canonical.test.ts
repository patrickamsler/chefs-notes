import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import type { Amount, NoteRun, StepItem } from "../index.ts";
import { parsed } from "../test-helpers.ts";

interface CanonicalTest {
  source: string;
  result: {
    steps: Record<string, unknown>[][];
    notes?: Record<string, unknown>[][];
    metadata: Record<string, unknown>;
  };
}

const suite: { tests: Record<string, CanonicalTest> } = parse(
  readFileSync(new URL("../../../test-data/spec/canonical.yaml", import.meta.url), "utf8"),
);

describe("the official Cooklang test suite", () => {
  test.each(Object.entries(suite.tests))("%s", (_name, { source, result }) => {
    const { blocks, informationBlock } = parsed(source);
    const steps = blocks.filter((block) => block.type === "step");
    const notes = blocks.filter((block) => block.type === "note");

    expect(steps.map((step) => step.items.map(toCanonicalItem))).toEqual(
      result.steps.map((step) => step.map(withoutCookwareUnits)),
    );
    expect(notes.map((note) => note.runs.map(toCanonicalRun))).toEqual(result.notes ?? []);
    expect(readMetadata(informationBlock?.text ?? "")).toEqual(result.metadata);
  });
});

/**
 * testMetadataMultiwordKeyWithSpaces has no space after its colon. YAML reads that as
 * one piece of text, so this splits it the way the suite expects.
 */
function readMetadata(text: string): unknown {
  const metadata: unknown = parse(text) ?? {};
  if (typeof metadata !== "string") return metadata;
  const [key = "", ...value] = metadata.split(":");
  return { [key.trim()]: value.join(":").trim() };
}

function toCanonicalItem(item: StepItem): Record<string, unknown> {
  switch (item.type) {
    case "text":
      return { ...item };
    case "ingredient":
      return {
        type: item.type,
        name: item.name,
        quantity: toCanonicalQuantity(item.amount, "some"),
        units: item.amount?.unit ?? "",
        ...(item.optional && { optional: true }),
      };
    case "cookware":
      return {
        type: item.type,
        name: item.name,
        quantity: toCanonicalQuantity(item.amount, 1),
        ...(item.optional && { optional: true }),
      };
    case "timer":
      return {
        type: item.type,
        name: item.name ?? "",
        quantity: toCanonicalQuantity(item.amount, ""),
        units: item.amount?.unit ?? "",
      };
  }
}

function toCanonicalQuantity(amount: Amount | null, missing: unknown): unknown {
  if (amount === null) return missing;
  const { quantity } = amount;
  if (quantity.type === "number") return quantity.value;
  if (quantity.type === "range") return { start: quantity.start, end: quantity.end };
  return quantity.text;
}

/** The suite gives some cookware an empty unit and leaves it out for the rest. */
function withoutCookwareUnits(item: Record<string, unknown>): Record<string, unknown> {
  if (item.type !== "cookware") return item;
  const { units, ...rest } = item;
  expect(units ?? "").toBe("");
  return rest;
}

function toCanonicalRun({ value, strong, emphasis, link }: NoteRun): Record<string, unknown> {
  return {
    type: "text",
    value,
    ...(strong && { strong }),
    ...(emphasis && { emphasis }),
    ...(link !== null && { link }),
  };
}
