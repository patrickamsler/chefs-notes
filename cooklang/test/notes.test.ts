import { expect, test } from "vitest";
import type { NoteRun } from "../src/index.ts";
import { blocks } from "./helpers.ts";

/** The runs of a single note, written as the plain value where nothing is formatted. */
function runs(source: string): (string | Partial<NoteRun>)[] {
  const [note, ...others] = blocks(source);
  if (note?.type !== "note" || others.length > 0) throw new Error("Expected a single note");
  return note.runs.map(({ value, strong, emphasis, link }) => {
    if (!strong && !emphasis && link === null) return value;
    return { value, ...(strong && { strong }), ...(emphasis && { emphasis }), ...(link !== null && { link }) };
  });
}

test("a note keeps its place between steps and ends at a blank line or section", () => {
  expect(blocks("Mix\n\n> Tip\n= Dough\n> Rest\n\nBake")).toEqual([
    { type: "step", items: [{ type: "text", value: "Mix" }] },
    { type: "note", runs: [{ value: "Tip", strong: false, emphasis: false, link: null }] },
    { type: "section", name: "Dough" },
    { type: "note", runs: [{ value: "Rest", strong: false, emphasis: false, link: null }] },
    { type: "step", items: [{ type: "text", value: "Bake" }] },
  ]);
});

test("later lines of a note may leave out the marker", () => {
  expect(runs(">one\ntwo\n>  three\n>\n> \\> four")).toEqual(["one two three  > four"]);
});

test("a > inside a step is text", () => {
  expect(blocks("Mix\n> not a note")).toEqual([{ type: "step", items: [{ type: "text", value: "Mix > not a note" }] }]);
});

test("a > after a hard break is text", () => {
  expect(runs("> one\\\n> two")).toEqual(["one\n> two"]);
});

test("a note without text is left out", () => {
  expect(blocks(">\n\n>  \n> \n\n> [](/url)")).toEqual([]);
});

// Expected results from the examples of CommonMark 0.31.2
test.each<[string, (string | Partial<NoteRun>)[]]>([
  ['a*"foo"*', ['a*"foo"*']],
  ["foo*bar*", ["foo", { value: "bar", emphasis: true }]],
  ["foo_bar_", ["foo_bar_"]],
  ["foo-_(bar)_", ["foo-", { value: "(bar)", emphasis: true }]],
  ["*foo bar *", ["*foo bar *"]],
  [
    "*foo**bar**baz*",
    [
      { value: "foo", emphasis: true },
      { value: "bar", strong: true, emphasis: true },
      { value: "baz", emphasis: true },
    ],
  ],
  ["*foo**bar*", [{ value: "foo**bar", emphasis: true }]],
  [
    "***foo** bar*",
    [
      { value: "foo", strong: true, emphasis: true },
      { value: " bar", emphasis: true },
    ],
  ],
  ["**foo*", ["*", { value: "foo", emphasis: true }]],
  ["*foo**", [{ value: "foo", emphasis: true }, "*"]],
  ["****foo****", [{ value: "foo", strong: true }]],
  ["*foo _bar* baz_", [{ value: "foo _bar", emphasis: true }, " baz_"]],
  ["*[bar*](/url)", ["*", { value: "bar*", link: "/url" }]],
  ["*foo [bar* baz]", [{ value: "foo [bar", emphasis: true }, " baz]"]],
  ["[link](foo(and(bar)))", [{ value: "link", link: "foo(and(bar))" }]],
  ["[link](foo(and(bar))", ["[link](foo(and(bar))"]],
  ["[link](foo\\)\\:)", [{ value: "link", link: "foo):" }]],
  ["[link] (/uri)", ["[link] (/uri)"]],
  ["[link [foo [bar]]](/uri)", [{ value: "link [foo [bar]]", link: "/uri" }]],
  ["[link [bar](/uri)", ["[link ", { value: "bar", link: "/uri" }]],
  ["[foo [bar](/uri)](/uri)", ["[foo ", { value: "bar", link: "/uri" }, "](/uri)"]],
])("%s is formatted as in CommonMark", (note, expected) => {
  expect(runs(`> ${note}`)).toEqual(expected);
});

test("a link may have a title and white space around its destination", () => {
  for (const title of ['"a ) b"', "'a'", "(a)"]) {
    expect(runs(`> [x]( \n> /url\n>  ${title} )`)).toEqual([{ value: "x", link: "/url" }]);
  }
  expect(runs('> [x](/url"a")')).toEqual([{ value: "x", link: '/url"a"' }]);
  expect(runs('> [x](/url "a" b)')).toEqual(['[x](/url "a" b)']);
});

test("a destination in angle brackets can hold spaces and be empty", () => {
  expect(runs("> [x](<a ) b>)")).toEqual([{ value: "x", link: "a ) b" }]);
  expect(runs("> [x](<>)")).toEqual([{ value: "x", link: "" }]);
  expect(runs("> [x](<a)")).toEqual(["[x](<a)"]);
});

test("a link needs a destination, which ends at white space even if that is escaped", () => {
  expect(runs("> [x]()")).toEqual(["[x]()"]);
  expect(runs("> [x](a\\ b)")).toEqual(["[x](a b)"]);
  expect(runs('> [x](a\\ "b")')).toEqual([{ value: "x", link: "a\\" }]);
});

test("a destination can hold escaped dashes", () => {
  expect(runs("> [x](https://example.com/a\\--b)")).toEqual([{ value: "x", link: "https://example.com/a--b" }]);
});
