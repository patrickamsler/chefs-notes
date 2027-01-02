import { expect, test } from "vitest";
import { type Information, readInformation } from "../src/information-block.ts";

/** Reads an information block that starts on line 2, after the `---`. */
function read(yaml: string) {
  return readInformation({ text: `${yaml}\n`, line: 2 });
}

function informationOf(yaml: string): Information {
  const result = read(yaml);
  if (!result.ok) throw new Error(result.error.kind);
  return result.information;
}

function problemsOf(yaml: string): string[] {
  const result = read(yaml);
  if (!result.ok) throw new Error(result.error.kind);
  return result.problems;
}

test("without an information block there is no information and no problem", () => {
  expect(readInformation(null)).toEqual({
    ok: true,
    information: {
      title: null,
      description: null,
      tags: [],
      servings: null,
      time: { total: null, prep: null, cook: null },
      source: null,
    },
    problems: [],
  });
});

test("values are read as written, and numbers stay as they are", () => {
  const information = informationOf("title: 007\nsource: 0123\ntags: [1.0, 2e3]\ndescription: Good\nprep time: 1.50");
  expect(information).toMatchObject({
    title: "007",
    description: "Good",
    source: { text: "0123" },
    tags: ["1.0", "2e3"],
    time: { prep: "1.50" },
  });
});

test("empty values and those that mean null in YAML are missing", () => {
  expect(informationOf("title: ~\ndescription:\ntags: null")).toMatchObject({
    title: null,
    description: null,
    tags: [],
  });
});

test("tags may be a list or text with commas", () => {
  expect(informationOf("tags: [a, 2, a]").tags).toEqual(["a", "2"]);
  expect(informationOf("tags: side dish, beans,").tags).toEqual(["side dish", "beans"]);
});

test("servings use the leading number", () => {
  expect(informationOf("servings: 6 portions").servings).toBe(6);
  expect(informationOf("servings: a few").servings).toBeNull();
  expect(informationOf("servings: 0").servings).toBeNull();
});

test.each([
  ["35m", 35],
  ["1h30m", 90],
  ["1h", 60],
  ["1.5 hours", 90],
  ["10 min", 10],
  ["20 minutes", 20],
  ["1 hour 5 minutes", 65],
  ["45", 45],
  ["overnight", "overnight"],
  ["2 days", "2 days"],
])("the time %s is read as %s", (text, expected) => {
  expect(informationOf(`time: ${text}`).time.total).toBe(expected);
});

test("without a total, prep and cook time are added up", () => {
  expect(informationOf("prep time: 10 min\ncook time: 1h").time).toEqual({ total: 70, prep: 10, cook: 60 });
  expect(informationOf("prep time: 10 min").time).toEqual({ total: null, prep: 10, cook: null });
  expect(informationOf("prep time: a while\ncook time: 1h").time.total).toBeNull();
});

test("only a web address in the source is a link", () => {
  const url = "https://example.com/soup";
  expect(informationOf(`source: ${url}`).source).toEqual({ text: url, url });
  expect(informationOf("source: Grandma's recipe book").source).toEqual({ text: "Grandma's recipe book", url: null });
  expect(informationOf("source: javascript:alert(1)").source?.url).toBeNull();
});

test("a value of the wrong kind is a problem, and the others are still read", () => {
  expect(informationOf("title: [1]\ndescription: Good")).toMatchObject({ title: null, description: "Good" });
  expect(problemsOf("title: [1]\ndescription: Good")).toEqual([expect.stringContaining("title")]);
});

test("invalid YAML is an error with its line in the file", () => {
  expect(read("title: Soup\ntags: [a, b")).toMatchObject({
    ok: false,
    error: { kind: "invalid-information-block", line: 3 },
  });
  expect(read("title: a\ntitle: b\ntags: c")).toMatchObject({ ok: false, error: { line: 3 } });
});
