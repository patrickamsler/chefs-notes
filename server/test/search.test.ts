import { join } from "node:path";
import { expect, test } from "vitest";
import type { SearchResponse } from "../src/api-types.ts";
import { searchRecipes } from "../src/search.ts";
import { openDirectory, TEST_DATA } from "./helpers.ts";

type Search = (query: string) => SearchResponse;

/** Reads all recipes of a directory, or of a temporary one with these files, to search in them. */
async function searchIn(source: string | Record<string, string>): Promise<Search> {
  const { directory } = await openDirectory(source);
  const recipes = await directory.readAllRecipes();
  return (query) => searchRecipes(query, recipes);
}

const titles = (search: Search, query: string) => search(query).recipes.map((recipe) => recipe.title);

test("a search finds recipes in all folders and tells what matched", async () => {
  const search = await searchIn(join(TEST_DATA, "design"));
  const { query, recipes } = search(" sesame ");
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

  const summer = search("summer");
  expect(summer.recipes.map(({ title, match }) => [title, match.tags])).toEqual([
    ["Late-Summer Panzanella", ["summer"]],
    ["Cold Sesame Noodles", ["summer"]],
    ["Slow-Roasted Tomato Bread", ["summer"]],
  ]);
});

test("only title, description, tags and ingredient names are searched", async () => {
  const search = await searchIn({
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
    expect(titles(search, `${word}word`), word).toHaveLength(1);
  }
  const others = ["folder", "file", "source", "author", "cuisine", "section", "text", "unit", "preparation"];
  for (const word of [...others, "cookware", "timer", "note", "Basics/reference"]) {
    expect(titles(search, `${word}word`), word).toEqual([]);
  }
});

test("case and accents are ignored, however they are written", async () => {
  const search = await searchIn({ "a.cook": "---\ntitle: Crème Brûlée\n---\n", "b.cook": "Add @jalapen\u0303o{}." });
  for (const query of ["creme brulee", "CRÈME", "bru\u0302le", "éme"]) {
    expect(titles(search, query), query).toEqual(["Crème Brûlée"]);
  }
  expect(titles(search, "Jalapeño")).toEqual(["b"]);
});

test("letters that only look accented match the plain ones", async () => {
  const search = await searchIn({ "Smørrebrød.cook": "", "Weißwurst.cook": "", "Bœuf.cook": "" });
  expect(titles(search, "smorrebrod")).toEqual(["Smørrebrød"]);
  expect(titles(search, "weisswurst")).toEqual(["Weißwurst"]);
  expect(titles(search, "WEISSWURST weiß")).toEqual(["Weißwurst"]);
  expect(titles(search, "boeuf")).toEqual(["Bœuf"]);
});

test("every word must match somewhere in the recipe", async () => {
  const search = await searchIn({
    "Soup.cook": "---\ntags: [winter, quick]\n---\nCook @fish sauce{}, @leek{} and @soy sauce{}.",
    "Salad.cook": "---\ntags: [quick]\n---\nCut @leek{}.",
  });
  expect(titles(search, "quick  leek")).toEqual(["Salad", "Soup"]);
  expect(titles(search, "leek winter soup")).toEqual(["Soup"]);
  expect(titles(search, "leek summer")).toEqual([]);

  const match = (query: string) => search(query).recipes.at(-1)?.match;
  expect(match("quick win")).toEqual({ ingredient: null, tags: ["winter", "quick"] });
  // An ingredient with all words is a better match than an earlier one with some of them.
  expect(match("soy sauce")).toEqual({ ingredient: "soy sauce", tags: [] });
  expect(match("sauce leek")).toEqual({ ingredient: "fish sauce", tags: [] });
});

test("title matches come first, and both groups are sorted like a folder", async () => {
  const search = await searchIn({
    "Äpfel.cook": "Add @bread{}.",
    "a/Bread 10.cook": "",
    "bread 2.cook": "",
    "Zopf.cook": "---\ndescription: A bread.\n---\n",
    "b/toast.cook": "---\ntags: bread\n---\n",
  });
  expect(titles(search, "bread")).toEqual(["bread 2", "Bread 10", "Äpfel", "toast", "Zopf"]);
});

test("a faulty recipe is found by its file name only", async () => {
  const search = await searchIn({ "Stock.cook": "---\ntitle: Broth\ntags: [basic]\n\nBoil @leek{}." });
  expect(search("stock").recipes).toMatchObject([
    { title: "Stock", faulty: true, match: { ingredient: null, tags: [] } },
  ]);
  for (const query of ["broth", "basic", "leek"]) expect(titles(search, query)).toEqual([]);
});

test("a search without words finds nothing", async () => {
  const search = await searchIn({ "a.cook": "" });
  for (const query of ["", " "]) expect(search(query)).toEqual({ query: "", recipes: [] });
});
