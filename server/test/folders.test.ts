import { chmod, mkdir, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createDirectory, serve, TEST_DATA, writeFileIn } from "./helpers.ts";

test("the top level lists folders with their counts, then recipes", async () => {
  const server = await serve(join(TEST_DATA, "design"));
  const top = await server.folder();

  expect(top.folders.map(({ name, path, recipeCount }) => [name, path, recipeCount])).toEqual([
    ["Asian", "Asian", 4],
    ["Baking", "Baking", 2],
    ["Basics", "Basics", 2],
    ["Italian", "Italian", 4],
    ["Soups", "Soups", 1],
  ]);
  expect(top.recipeCount).toBe(14);
  expect(top.recipes).toEqual([
    {
      path: "Sunday Zopf.cook",
      faulty: false,
      title: "Sunday Zopf",
      description: "The Swiss Sunday braid. Soft, buttery and brushed with egg yolk until it shines.",
      tags: ["bread", "breakfast"],
      servings: 8,
      photo: "Sunday Zopf.jpg",
    },
  ]);
});

test("a folder lists its own subfolders and recipes, and counts those below it", async () => {
  const server = await serve(join(TEST_DATA, "design"));
  const italian = await server.folder("Italian");

  expect(italian.path).toBe("Italian");
  expect(italian.folders).toEqual([{ path: "Italian/Desserts", name: "Desserts", recipeCount: 1, photo: null }]);
  expect(italian.recipes.map((recipe) => recipe.title)).toEqual([
    "Late-Summer Panzanella",
    "Saffron Risotto",
    "Slow-Roasted Tomato Bread",
  ]);
  expect(italian.recipeCount).toBe(4);
});

test("sorting ignores case and accents and reads numbers as numbers", async () => {
  const server = await serve({
    "Bread 10.cook": "",
    "bread 2.cook": "",
    "Z.cook": "---\ntitle: Äpfel\n---\n",
    "Apfelmus.cook": "",
    "b/x.cook": "",
    "Á/x.cook": "",
    "C/x.cook": "",
  });
  const top = await server.folder();
  expect(top.folders.map((folder) => folder.name)).toEqual(["Á", "b", "C"]);
  expect(top.recipes.map((recipe) => recipe.title)).toEqual(["Äpfel", "Apfelmus", "bread 2", "Bread 10"]);
});

test("hidden files, menus, config files and folders without recipes are left out", async () => {
  const server = await serve(join(TEST_DATA, "cook-seed/recipes"));
  const top = await server.folder();
  expect(top.folders.map((folder) => folder.name)).toEqual(["Breakfast", "Salads", "Shared"]);
  expect(top.recipes.map((recipe) => recipe.path)).toEqual([
    "Risotto.cook",
    "Neapolitan Pizza.cook",
    "lamb-chops.cook",
    "Thai Green Curry.cook",
  ]);

  const hidden = await serve({ ".hidden.cook": "", ".git/a.cook": "", "Upper.COOK": "" });
  expect((await hidden.folder()).folders).toEqual([]);
  expect((await hidden.folder()).recipes.map((recipe) => recipe.title)).toEqual(["Upper"]);
});

test("an empty, hidden or unknown folder is not found", async () => {
  const server = await serve({ "a.cook": "", "Empty/note.txt": "", ".hidden/a.cook": "" });
  for (const path of ["Empty", ".hidden", "Unknown", "a.cook"]) {
    expect((await server.get(`/api/folders/${path}`)).statusCode, path).toBe(404);
  }
});

test("a recipe directory without recipes is a folder without entries", async () => {
  const directory = await createDirectory({ "Empty/note.txt": "" });
  const server = await serve(directory);
  expect(await server.folder()).toEqual({ path: "", directory, folders: [], recipes: [], recipeCount: 0 });
});

test("a recipe directory that can't be read gives 503 and names the directory", async () => {
  const directory = join(await createDirectory({}), "missing");
  const server = await serve(directory);
  for (const url of ["/api/folders", "/api/folders/a", "/api/recipes/a.cook", "/api/photos/a.jpg", "/api/search?q=a"]) {
    const response = await server.get(url);
    expect(response.statusCode, url).toBe(503);
    expect(response.json()).toEqual({ error: "unreadable-recipe-directory", directory });
  }

  await mkdir(directory);
  expect((await server.get("/api/folders")).statusCode).toBe(200);
});

test("a subfolder that can't be read is left out", async () => {
  const directory = await createDirectory({ "a.cook": "", "Locked/b.cook": "" });
  await chmod(join(directory, "Locked"), 0);
  onTestFinished(() => chmod(join(directory, "Locked"), 0o700));
  const server = await serve(directory);
  expect((await server.folder()).recipeCount).toBe(1);
  expect(server.warnings.join()).toContain("Locked");
});

test("changes show on the next request", async () => {
  const directory = await createDirectory({ "a.cook": "---\ntitle: One\n---\n", "b.cook": "" });
  const server = await serve(directory);
  const titles = async () => (await server.folder()).recipes.map((recipe) => recipe.title);
  expect(await titles()).toEqual(["b", "One"]);

  await writeFileIn(directory, "a.cook", "---\ntitle: Two\n---\n");
  await writeFileIn(directory, "New/c.cook", "");
  await rm(join(directory, "b.cook"));
  expect(await titles()).toEqual(["Two"]);
  expect((await server.folder()).folders.map((folder) => folder.name)).toEqual(["New"]);
});

test("an unchanged file is not parsed again", async () => {
  const directory = await createDirectory({ "a.cook": ">> servings: 2\n" });
  const server = await serve(directory);
  // Each parse logs the outdated line once.
  await server.folder();
  await server.folder();
  await server.recipe("a.cook");
  expect(server.warnings).toHaveLength(1);

  await writeFileIn(directory, "a.cook", ">> servings: 3\n");
  await server.folder();
  expect(server.warnings).toHaveLength(2);
});

test("a folder photo may have any letter case and every photo format is found", async () => {
  const server = await serve({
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
  const top = await server.folder();
  expect(top.folders.map((folder) => folder.photo)).toEqual(["A/Folder.JPG", "B/folder.webp", null]);
  expect(top.recipes.map((recipe) => recipe.photo)).toEqual(["one.jpeg", "two.PNG"]);
});

test("of a photo in several formats, the preferred one is shown", async () => {
  const server = await serve({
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
  const { recipes } = await server.folder();
  expect(recipes.map((recipe) => recipe.photo)).toEqual(["a.jpg", "b.jpeg", "c.png"]);
});

test("symbolic links are followed only inside the recipe directory", async () => {
  const outside = await createDirectory({ "secret.cook": "", "deep/secret.cook": "" });
  const directory = await createDirectory({ "Real/a.cook": "" });
  await symlink(join(directory, "Real"), join(directory, "Linked"));
  await symlink(join(directory, "Real/a.cook"), join(directory, "linked.cook"));
  await symlink(outside, join(directory, "Outside"));
  await symlink(join(outside, "secret.cook"), join(directory, "outside.cook"));
  await symlink(join(directory, "missing"), join(directory, "Broken"));
  await symlink(directory, join(directory, "Real/loop"));

  const server = await serve(directory);
  const top = await server.folder();
  expect(top.folders.map((folder) => folder.name)).toEqual(["Linked", "Real"]);
  expect(top.recipes.map((recipe) => recipe.path)).toEqual(["linked.cook"]);
  expect(top.recipeCount).toBe(3);
});
