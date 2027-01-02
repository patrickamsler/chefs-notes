import { expect, test } from "vitest";
import { parseRecipe } from "./index.ts";
import { blocks, parsed, texts } from "./test-helpers.ts";

test("the information block is split off as raw text with its starting line", () => {
  const recipe = parsed("---\ntitle: Zopf # -- [- raw\ntags: [a]\n--- \nKnead.\n");
  expect(recipe.informationBlock).toEqual({ text: "title: Zopf # -- [- raw\ntags: [a]\n", line: 2 });
  expect(texts(recipe)).toEqual(["Knead."]);
});

test("an information block can be empty, use CRLF and follow a byte order mark", () => {
  expect(parsed("---\n---").informationBlock).toEqual({ text: "", line: 2 });
  expect(parsed("\uFEFF---\r\na: 1\r\n---\r\nMix").informationBlock).toEqual({ text: "a: 1\r\n", line: 2 });
});

test("a recipe without an information block has none", () => {
  expect(parsed("\n---\na: 1\n---").informationBlock).toBeNull();
  expect(parsed("").blocks).toEqual([]);
});

test("an information block that is never closed is an error at its opening line", () => {
  expect(parseRecipe("---\ntitle: Stock\n\nChop.")).toEqual({
    ok: false,
    error: { kind: "unclosed-information-block", line: 1 },
  });
  expect(parseRecipe("---").ok).toBe(false);
});

test("steps are paragraphs, and lines within one are joined by a space", () => {
  expect(texts(parsed("A step,\nthe same step.\n \t\nA different\r\nstep."))).toEqual([
    "A step, the same step.",
    "A different step.",
  ]);
});

test("every Cooklang new line character ends a line", () => {
  for (const newLine of ["\n", "\v", "\f", "\r", "\r\n", "\u0085", "\u2028", "\u2029"]) {
    expect(texts(parsed(`a${newLine}b${newLine}${newLine}c`))).toEqual(["a b", "c"]);
  }
});

test("a hard break is kept as a line break and does not end the line", () => {
  expect(blocks("one\\\ntwo\\\r\n= three\\\n\\\n> four")).toEqual([
    { type: "step", items: [{ type: "text", value: "one\ntwo\n= three\n\n> four" }] },
  ]);
});

test("comments are removed, and a line holding only a comment is blank", () => {
  expect(texts(parsed("one -- x\ntwo [- y\n\n y -]three\n-- z\nfour"))).toEqual(["one  two three", "four"]);
});

test("a bare --- at the end of a line is text, other dashes start a comment", () => {
  expect(texts(parsed("a --- \nb"))).toEqual(["a ---  b"]);
  expect(texts(parsed("a --- b\nc ----\nd"))).toEqual(["a  c  d"]);
});

test("a backslash in a comment belongs to the comment, and an unclosed block comment is text", () => {
  expect(texts(parsed("a -- b\\\nc"))).toEqual(["a  c"]);
  expect(texts(parsed("a [- b\\-]c"))).toEqual(["a c"]);
  expect(texts(parsed("a [- b\nc"))).toEqual(["a [- b c"]);
});

test("an escaped character is plain text", () => {
  expect(texts(parsed("a\\--b \\[- c -] \\@salt \\\\ d\\"))).toEqual(["a--b [- c -] @salt \\ d\\"]);
  expect(texts(parsed("\\= Tips\n\n\\> Tip"))).toEqual(["= Tips", "> Tip"]);
});

test("a section line stands alone, with or without a name", () => {
  expect(blocks("Mix\n== Dough ==  \nKnead\n=\n= @salt \\= x")).toEqual([
    { type: "step", items: [{ type: "text", value: "Mix" }] },
    { type: "section", name: "Dough" },
    { type: "step", items: [{ type: "text", value: "Knead" }] },
    { type: "section", name: null },
    { type: "section", name: "@salt = x" },
  ]);
});

test("a line that starts with = but is no section line is a step of one line", () => {
  expect(texts(parsed("= A = B\nMix"))).toEqual(["= A = B", "Mix"]);
});

test("deprecated metadata lines are skipped and reported with their line", () => {
  const recipe = parsed("---\na: 1\n---\n[- x\n -]>> servings: 4\nMix\n>> time: 1h\nBake");
  expect(texts(recipe)).toEqual(["Mix", "Bake"]);
  expect(recipe.warnings).toEqual([
    { kind: "deprecated-metadata", line: 5, text: ">> servings: 4" },
    { kind: "deprecated-metadata", line: 7, text: ">> time: 1h" },
  ]);
});

test("a >> line that is not key: value keeps its text as a step", () => {
  const recipe = parsed(">> freezes well");
  expect(texts(recipe)).toEqual([">> freezes well"]);
  expect(recipe.warnings).toEqual([]);
});
