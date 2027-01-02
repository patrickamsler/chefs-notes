import { chmod, mkdir, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { type RecipeDirectory, UnreadableRecipeDirectoryError } from "../src/recipe-directory.ts";
import type { RecipeContent } from "../src/recipe-reader.ts";
import { createDirectory, openDirectory, readEntry, TEST_DATA, writeFileIn } from "./helpers.ts";

/** The paths of the folders and recipes in a folder, which have no fixed order. */
async function list(directory: RecipeDirectory, path = "") {
  const folder = (await directory.readFolder(path))!;
  return {
    folders: folder.folders.map(({ path }) => path).toSorted(),
    recipes: folder.recipes.map(({ path }) => path).toSorted(),
    recipeCount: folder.recipeCount,
  };
}

function titleOf(content: RecipeContent | undefined): string | null {
  if (!content?.ok) throw new Error(`Faulty: ${JSON.stringify(content?.error)}`);
  return content.information.title;
}

test("a folder has its own subfolders and recipes, and counts those below it", async () => {
  const { directory } = await openDirectory(join(TEST_DATA, "design"));
  expect(await list(directory)).toEqual({
    folders: ["Asian", "Baking", "Basics", "Italian", "Soups"],
    recipes: ["Sunday Zopf.cook"],
    recipeCount: 14,
  });
  expect(await list(directory, "Italian")).toEqual({
    folders: ["Italian/Desserts"],
    recipes: [
      "Italian/Late-Summer Panzanella.cook",
      "Italian/Saffron Risotto.cook",
      "Italian/Slow-Roasted Tomato Bread.cook",
    ],
    recipeCount: 4,
  });
  const top = (await directory.readFolder(""))!;
  expect(top.folders.find(({ name }) => name === "Italian")).toMatchObject({ path: "Italian", recipeCount: 4 });
  const { folders } = (await directory.readFolder("Italian"))!;
  expect(folders).toEqual([{ path: "Italian/Desserts", name: "Desserts", recipeCount: 1, photo: null }]);
});

test("all recipes are read from every folder", async () => {
  const { directory } = await openDirectory({ "a.cook": "", "A/b.cook": "", "A/B/c.cook": "" });
  const paths = (await directory.readAllRecipes()).map(({ path }) => path);
  expect(paths.toSorted()).toEqual(["A/B/c.cook", "A/b.cook", "a.cook"]);
});

test("a recipe has its name and location", async () => {
  const { directory, location } = await openDirectory({ "A/Soup.COOK": "---\ntitle: Broth\n---\n" });
  const recipe = (await directory.readRecipe("A/Soup.COOK"))!;
  expect(recipe).toMatchObject({ path: "A/Soup.COOK", name: "Soup", location: join(location, "A/Soup.COOK") });
  expect(titleOf(recipe.content)).toBe("Broth");
});

test("hidden files, menus, config files and folders without recipes are left out", async () => {
  const { directory } = await openDirectory(join(TEST_DATA, "cook-seed/recipes"));
  expect(await list(directory)).toMatchObject({
    folders: ["Breakfast", "Salads", "Shared"],
    recipes: ["Neapolitan Pizza.cook", "Risotto.cook", "Thai Green Curry.cook", "lamb-chops.cook"],
  });

  const hidden = await openDirectory({ ".hidden.cook": "", ".git/a.cook": "", "Empty/note.txt": "", "a.cook": "" });
  expect(await list(hidden.directory)).toEqual({ folders: [], recipes: ["a.cook"], recipeCount: 1 });
});

test("only folders with recipes, recipes and photos are found by their path", async () => {
  const { directory } = await openDirectory({
    "a.cook": "",
    "a.jpg": "",
    "b.menu": "",
    "note.txt": "",
    "A/b.cook": "",
    "Empty/note.txt": "",
    ".hidden/a.cook": "",
    ".hidden/a.jpg": "",
    ".hidden.jpg": "",
  });
  for (const path of ["Empty", ".hidden", "Unknown", "a.cook"]) {
    expect(await directory.readFolder(path), path).toBeUndefined();
  }
  for (const path of ["b.cook", "b.menu", "A", "a", "", ".hidden/a.cook"]) {
    expect(await directory.readRecipe(path), path).toBeUndefined();
  }
  for (const path of ["a.cook", "note.txt", ".hidden.jpg", ".hidden/a.jpg", "A", "", "unknown.jpg"]) {
    expect(await directory.findPhoto(path), path).toBeUndefined();
  }
});

test("a path may write an accent in another way than the file name", async () => {
  const path = "Cre\u0300me/e\u0301clair";
  const { directory } = await openDirectory({ [`${path}.cook`]: "", [`${path}.jpg`]: "" });
  expect((await directory.readRecipe(`${path}.cook`.normalize("NFC")))?.path).toBe(`${path}.cook`);
  expect((await directory.readFolder("Cr\u00e8me"))?.path).toBe("Cre\u0300me");
  expect(await directory.findPhoto(`${path}.jpg`.normalize("NFC"))).toBeDefined();
});

test("a recipe directory without recipes is a folder without entries", async () => {
  const { directory, location } = await openDirectory({ "Empty/note.txt": "" });
  expect(await directory.readFolder("")).toEqual({
    path: "",
    location,
    folders: [],
    recipes: [],
    recipeCount: 0,
  });
  expect(await directory.readAllRecipes()).toEqual([]);
});

test("every call fails while the recipe directory can't be read", async () => {
  const location = join(await createDirectory({}), "missing");
  const { directory } = await openDirectory(location);
  const calls = [
    () => directory.readFolder(""),
    () => directory.readRecipe("a.cook"),
    () => directory.readAllRecipes(),
    () => directory.findPhoto("a.jpg"),
  ];
  for (const call of calls) {
    const error = await call().catch((error: unknown) => error);
    expect(error, String(call)).toBeInstanceOf(UnreadableRecipeDirectoryError);
    expect((error as UnreadableRecipeDirectoryError).directory).toBe(location);
  }

  await mkdir(location);
  expect(await directory.readFolder("")).toBeDefined();
});

test("a subfolder that can't be read is left out and logged", async () => {
  const { directory, location, warnings } = await openDirectory({ "a.cook": "", "Locked/b.cook": "" });
  await chmod(join(location, "Locked"), 0);
  onTestFinished(() => chmod(join(location, "Locked"), 0o700));
  expect(await list(directory)).toEqual({ folders: [], recipes: ["a.cook"], recipeCount: 1 });
  expect(warnings.join()).toContain("Locked");
});

test("symbolic links are followed only inside the recipe directory", async () => {
  const outside = await createDirectory({ "secret.cook": "", "secret.jpg": "", "deep/secret.cook": "" });
  const { directory, location } = await openDirectory({ "Real/a.cook": "", "Real/a.jpg": "", "note.txt": "" });
  await symlink(join(location, "Real"), join(location, "Linked"));
  await symlink(join(location, "Real/a.cook"), join(location, "linked.cook"));
  await symlink(outside, join(location, "Outside"));
  await symlink(join(outside, "secret.cook"), join(location, "outside.cook"));
  await symlink(join(outside, "secret.jpg"), join(location, "outside.jpg"));
  await symlink(join(location, "missing"), join(location, "Broken"));
  await symlink(location, join(location, "Real/loop"));
  // A link must not pass off another kind of file as a photo.
  await symlink(join(location, "note.txt"), join(location, "disguised.jpg"));

  expect(await list(directory)).toEqual({ folders: ["Linked", "Real"], recipes: ["linked.cook"], recipeCount: 3 });
  expect(await directory.findPhoto("Linked/a.jpg")).toBe(await directory.findPhoto("Real/a.jpg"));
  expect(await directory.findPhoto("Linked/a.jpg")).toMatch(/Real\/a\.jpg$/);
  expect(await directory.findPhoto("outside.jpg")).toBeUndefined();
  expect(await directory.findPhoto("disguised.jpg")).toBeUndefined();
});

test("changes show on the next call", async () => {
  const { directory, location } = await openDirectory({ "a.cook": "---\ntitle: One\n---\n", "b.cook": "" });
  expect((await list(directory)).recipes).toEqual(["a.cook", "b.cook"]);
  expect(titleOf((await directory.readRecipe("a.cook"))?.content)).toBe("One");

  await writeFileIn(location, "a.cook", "---\ntitle: Two\n---\n");
  await writeFileIn(location, "New/c.cook", "");
  await rm(join(location, "b.cook"));
  expect(await list(directory)).toEqual({ folders: ["New"], recipes: ["a.cook"], recipeCount: 2 });
  expect(titleOf((await directory.readRecipe("a.cook"))?.content)).toBe("Two");
});

test("an unchanged file is not parsed again", async () => {
  const { directory, location, warnings } = await openDirectory({ "a.cook": ">> servings: 2\n" });
  // Each parse logs the outdated line once.
  await directory.readFolder("");
  await directory.readAllRecipes();
  await directory.readRecipe("a.cook");
  expect(warnings).toHaveLength(1);

  await writeFileIn(location, "a.cook", ">> servings: 3\n");
  await directory.readFolder("");
  expect(warnings).toHaveLength(2);
});

test("a folder photo may have any letter case and every photo format is found", async () => {
  const { directory } = await openDirectory({
    "A/x.cook": "",
    "A/Folder.JPG": "",
    "B/x.cook": "",
    "B/folder.webp": "",
    "C/x.cook": "",
    "C/folder.gif": "",
    "one.cook": "",
    "one.jpeg": "",
    "two.cook": "",
    "two.PNG": "",
  });
  const { folders, recipes } = (await directory.readFolder(""))!;
  expect(Object.fromEntries(folders.map(({ name, photo }) => [name, photo]))).toEqual({
    A: "A/Folder.JPG",
    B: "B/folder.webp",
    C: null,
  });
  expect(Object.fromEntries(recipes.map(({ name, photo }) => [name, photo]))).toEqual({
    one: "one.jpeg",
    two: "two.PNG",
  });
});

test("of a photo in several formats, the preferred one is found", async () => {
  const { directory } = await openDirectory({
    "a.cook": "",
    "a.webp": "",
    "a.png": "",
    "a.jpeg": "",
    "a.jpg": "",
    "b.cook": "",
    "b.webp": "",
    "b.png": "",
    "b.jpeg": "",
    "c.cook": "",
    "c.webp": "",
    "c.png": "",
  });
  const { recipes } = (await directory.readFolder(""))!;
  expect(recipes.map(({ photo }) => photo).toSorted()).toEqual(["a.jpg", "b.jpeg", "c.png"]);
});

test("the folder photo is also the photo of a recipe named folder", async () => {
  const { directory } = await openDirectory({ "A/folder.cook": "", "A/FOLDER.jpg": "", "A/other.cook": "" });
  expect((await directory.readRecipe("A/folder.cook"))?.photo).toBe("A/FOLDER.jpg");
  expect((await directory.readRecipe("A/other.cook"))?.photo).toBeNull();
});

test("a step photo is found by the number of its step, and is not the recipe photo", async () => {
  const { directory } = await openDirectory({ "A/a.cook": "", "A/a.2.jpg": "", "A/b.1.jpg": "" });
  const recipe = (await directory.readRecipe("A/a.cook"))!;
  expect([1, 2].map(recipe.findStepPhoto)).toEqual([null, "A/a.2.jpg"]);
  expect(recipe.photo).toBeNull();
});

test("a recipe reference is looked up from the recipe directory, then from the own folder", async () => {
  const { directory } = await openDirectory({
    "Main/a.cook": "",
    "Main/b.cook": "",
    "Main/Sauces/Red.cook": "",
    "Sauces/Red.cook": "",
  });
  const { findReferenced } = (await directory.readRecipe("Main/a.cook"))!;
  expect(findReferenced("./Sauces/Red")).toBe("Sauces/Red.cook");
  expect(findReferenced("./b")).toBe("Main/b.cook");
  expect(findReferenced("../Sauces/Red.cook")).toBe("Sauces/Red.cook");
  expect(findReferenced("./Sauces/Missing")).toBeNull();
  expect(findReferenced("../../etc/passwd")).toBeNull();
});

test("an unclosed information block makes a recipe faulty", async () => {
  const text = "---\ntitle: Stock\ntags: [basic]\n\nBoil.";
  expect((await readEntry(text)).content).toEqual({
    ok: false,
    error: { kind: "unclosed-information-block", line: 1, closeAfterLine: 3 },
    text,
  });
});

test("invalid YAML makes only its own recipe faulty", async () => {
  const text = "---\ntitle: Soup\ntags: [a, b\n---\nBoil.\n";
  const { directory } = await openDirectory({ "a.cook": text, "b.cook": "Boil." });
  expect((await directory.readRecipe("a.cook"))?.content).toMatchObject({
    ok: false,
    error: { kind: "invalid-information-block", line: 3 },
    text,
  });
  expect((await directory.readRecipe("b.cook"))?.content.ok).toBe(true);
});

test("a file that isn't UTF-8 is faulty, with its line", async () => {
  const { directory } = await openDirectory({ "a.cook": Buffer.from("Boil\nthe cr\u00e8me", "latin1") });
  expect((await directory.readRecipe("a.cook"))?.content).toEqual({
    ok: false,
    error: { kind: "not-utf-8", line: 2 },
    text: expect.stringContaining("Boil"),
  });
});

test("a file that can't be read is faulty and logged", async () => {
  const { directory, location, warnings } = await openDirectory({ "a.cook": "" });
  await chmod(join(location, "a.cook"), 0);
  onTestFinished(() => chmod(join(location, "a.cook"), 0o600));
  const content = { ok: false, error: { kind: "unreadable" }, text: null };
  expect((await directory.readRecipe("a.cook"))?.content).toEqual(content);
  expect((await directory.readFolder(""))?.recipes).toMatchObject([{ name: "a", content }]);
  expect(warnings.join()).toContain("a.cook");
});

test("smaller problems are logged and the recipe is read", async () => {
  const { directory, warnings } = await openDirectory({ "a.cook": "---\ntitle: [1]\ndescription: Good\n---\n" });
  expect((await directory.readRecipe("a.cook"))?.content).toMatchObject({
    ok: true,
    information: { title: null, description: "Good" },
  });
  expect(warnings.join()).toContain("title");
});
