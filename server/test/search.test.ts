import { join } from "node:path";
import { expect, test } from "vitest";
import type { SearchResponse } from "../src/api-types.ts";
import { serve, TEST_DATA, type TestServer } from "./helpers.ts";

async function search(server: TestServer, query: string): Promise<SearchResponse> {
  const response = await server.get(`/api/search?q=${encodeURIComponent(query)}`);
  expect(response.statusCode).toBe(200);
  return response.json();
}

const titles = async (server: TestServer, query: string) =>
  (await search(server, query)).recipes.map((recipe) => recipe.title);

test("a search finds recipes in all folders and tells what matched", async () => {
  const server = await serve(join(TEST_DATA, "design"));
  const { query, recipes } = await search(server, " sesame ");
  expect(query).toBe("sesame");
  expect(recipes.map(({ title, match }) => [title, match])).toEqual([
    ["Cold Sesame Noodles", { ingredient: "toasted sesame seeds", tags: [] }],
    ["Miso Butter Mushrooms", { ingredient: "toasted sesame seeds", tags: [] }],
    ["Teriyaki Salmon Bowl", { ingredient: "sesame oil", tags: [] }],
  ]);
  expect(recipes[0]).toMatchObject({
    path: "Asian/Cold Sesame Noodles.cook",
    faulty: false,
    servings: 2,
    photo: "Asian/Cold Sesame Noodles.jpg",
  });

  const summer = await search(server, "summer");
  expect(summer.recipes.map(({ title, match }) => [title, match.tags])).toEqual([
    ["Late-Summer Panzanella", ["summer"]],
    ["Cold Sesame Noodles", ["summer"]],
    ["Slow-Roasted Tomato Bread", ["summer"]],
  ]);
});

test("only title, description, tags and ingredient names are searched", async () => {
  const server = await serve({
    "folderword/fileword.cook": `---
title: titleword
description: descriptionword
tags: [tagword]
source: sourceword
author: authorword
cuisine: cuisineword
---
= sectionword

textword @ingredientword{1%unitword}(preparationword) in a #cookwareword{} for ~timerword{5%minutes}
with @./Basics/referenceword{}.

> noteword
`,
    "untitledword.cook": "",
  });
  for (const word of ["title", "description", "tag", "ingredient", "reference", "untitled"]) {
    expect(await titles(server, `${word}word`), word).toHaveLength(1);
  }
  const others = ["folder", "file", "source", "author", "cuisine", "section", "text", "unit", "preparation"];
  for (const word of [...others, "cookware", "timer", "note", "Basics/reference"]) {
    expect(await titles(server, `${word}word`), word).toEqual([]);
  }
});

test("case and accents are ignored, however they are written", async () => {
  const server = await serve({ "a.cook": "---\ntitle: Crème Brûlée\n---\n", "b.cook": "Add @jalapen\u0303o{}." });
  for (const query of ["creme brulee", "CRÈME", "bru\u0302le", "éme"]) {
    expect(await titles(server, query), query).toEqual(["Crème Brûlée"]);
  }
  expect(await titles(server, "Jalapeño")).toEqual(["b"]);
});

test("letters that only look accented match the plain ones", async () => {
  const server = await serve({ "Smørrebrød.cook": "", "Weißwurst.cook": "", "Bœuf.cook": "" });
  expect(await titles(server, "smorrebrod")).toEqual(["Smørrebrød"]);
  expect(await titles(server, "weisswurst")).toEqual(["Weißwurst"]);
  expect(await titles(server, "WEISSWURST weiß")).toEqual(["Weißwurst"]);
  expect(await titles(server, "boeuf")).toEqual(["Bœuf"]);
});

test("every word must match somewhere in the recipe", async () => {
  const server = await serve({
    "Soup.cook": "---\ntags: [winter, quick]\n---\nCook @fish sauce{}, @leek{} and @soy sauce{}.",
    "Salad.cook": "---\ntags: [quick]\n---\nCut @leek{}.",
  });
  expect(await titles(server, "quick  leek")).toEqual(["Salad", "Soup"]);
  expect(await titles(server, "leek winter soup")).toEqual(["Soup"]);
  expect(await titles(server, "leek summer")).toEqual([]);

  const match = async (query: string) => (await search(server, query)).recipes.at(-1)?.match;
  expect(await match("quick win")).toEqual({ ingredient: null, tags: ["winter", "quick"] });
  // An ingredient with all words is a better match than an earlier one with some of them.
  expect(await match("soy sauce")).toEqual({ ingredient: "soy sauce", tags: [] });
  expect(await match("sauce leek")).toEqual({ ingredient: "fish sauce", tags: [] });
});

test("title matches come first, and both groups are sorted like a folder", async () => {
  const server = await serve({
    "Äpfel.cook": "Add @bread{}.",
    "a/Bread 10.cook": "",
    "bread 2.cook": "",
    "Zopf.cook": "---\ndescription: A bread.\n---\n",
    "b/toast.cook": "---\ntags: bread\n---\n",
  });
  expect(await titles(server, "bread")).toEqual(["bread 2", "Bread 10", "Äpfel", "toast", "Zopf"]);
});

test("a faulty recipe is found by its file name only", async () => {
  const server = await serve({ "Stock.cook": "---\ntitle: Broth\ntags: [basic]\n\nBoil @leek{}." });
  expect((await search(server, "stock")).recipes).toMatchObject([
    { title: "Stock", faulty: true, match: { ingredient: null, tags: [] } },
  ]);
  for (const query of ["broth", "basic", "leek"]) expect(await titles(server, query)).toEqual([]);
});

test("a search without words finds nothing", async () => {
  const server = await serve({ "a.cook": "" });
  for (const url of ["/api/search", "/api/search?q=", "/api/search?q=%20"]) {
    const response = await server.get(url);
    expect([response.statusCode, response.json()], url).toEqual([200, { query: "", recipes: [] }]);
  }
});
