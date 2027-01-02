import { symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import type { SearchResponse } from "../api-types.ts";
import {
  createDirectory,
  encodePath,
  serve,
  TEST_DATA,
  type TestServer,
  toLine,
  writeFileIn,
} from "../test-helpers.ts";

const DESIGN = join(TEST_DATA, "design");

async function expectNotFound(server: TestServer, urls: string[]): Promise<void> {
  for (const url of urls) {
    const response = await server.get(url);
    expect([response.statusCode, response.json()], url).toEqual([404, { error: "not-found" }]);
  }
}

describe("/api/folders", () => {
  test("the recipe directory and its folders list their folders and recipes", async () => {
    const server = await serve(DESIGN);
    expect(await server.folder()).toMatchObject({
      path: "",
      directory: DESIGN,
      folders: [{ name: "Asian" }, { name: "Baking" }, { name: "Basics" }, { name: "Italian" }, { name: "Soups" }],
      recipes: [{ path: "Sunday Zopf.cook", title: "Sunday Zopf", servings: 8, photo: "Sunday Zopf.jpg" }],
      recipeCount: 14,
    });
    expect(await server.folder("Italian")).toMatchObject({
      path: "Italian",
      folders: [{ path: "Italian/Desserts", recipeCount: 1 }],
      recipeCount: 4,
    });
  });

  test("an unknown or empty folder is not found", async () => {
    const server = await serve({ "a.cook": "", "Empty/note.txt": "" });
    await expectNotFound(server, ["/api/folders/Empty", "/api/folders/Unknown", "/api/folders/a.cook"]);
  });
});

describe("/api/recipes", () => {
  test("a recipe has its information, sections, ingredients and cookware", async () => {
    const server = await serve(DESIGN);
    const recipe = await server.recipe("Italian/Late-Summer Panzanella.cook");
    expect(recipe).toMatchObject({
      path: "Italian/Late-Summer Panzanella.cook",
      title: "Late-Summer Panzanella",
      tags: ["salad", "summer"],
      servings: 4,
      time: { total: 35, prep: 20, cook: 15 },
      source: { url: "https://www.youtube.com/watch?v=example" },
      photo: "Italian/Late-Summer Panzanella.jpg",
      cookware: [{ name: "baking tray" }, { name: "big bowl" }],
    });
    expect(recipe.sections.map(({ name }) => name)).toEqual(["Bread", "Dressing", "Salad"]);
    expect(recipe.ingredients.map(({ section }) => section)).toEqual(["Bread", "Dressing", "Salad"]);
    expect(recipe.ingredients[0]!.ingredients.map(toLine)).toEqual([
      "day-old sourdough, torn: 400 g",
      "olive oil: 2 tbsp",
      "salt: =1 pinch",
    ]);
  });

  test("a faulty recipe is answered with its error", async () => {
    const server = await serve(DESIGN);
    expect(await server.faultyRecipe("Basics/Vegetable Stock.cook")).toMatchObject({
      faulty: true,
      title: "Vegetable Stock",
      error: { kind: "unclosed-information-block" },
    });
  });

  test("problems with a recipe are in the log of the server", async () => {
    const server = await serve({ "a.cook": "---\ntitle: [1]\n---\n" });
    await server.recipe("a.cook");
    expect(server.warnings.join()).toContain("title");
  });

  test("names with special characters and long paths work", async () => {
    const folder = "Long name ".repeat(12);
    const path = `${folder}/100% Käse? #1 & \u0065\u0301clair.cook`;
    const server = await serve({ [path]: "" });
    expect((await server.recipe(path)).title).toBe("100% Käse? #1 & \u0065\u0301clair");
    expect((await server.recipe(path.normalize("NFC"))).path).toBe(path);
    expect((await server.folder(folder)).recipes).toMatchObject([{ path }]);
  });

  test("unknown recipes and other files are not found", async () => {
    const server = await serve({ "a.cook": "", "b.menu": "", "A/b.cook": "" });
    await expectNotFound(server, [
      "/api/recipes/b.cook",
      "/api/recipes/b.menu",
      "/api/recipes/A",
      "/api/recipes/a",
      "/api/recipes/",
    ]);
  });
});

describe("/api/search", () => {
  test("a search finds recipes, also if the address repeats its words or has none", async () => {
    const server = await serve(DESIGN);
    const search = async (parameters: string) => {
      const response = await server.get(`/api/search${parameters}`);
      expect(response.statusCode, parameters).toBe(200);
      const { query, recipes } = response.json<SearchResponse>();
      return [query, recipes.map(({ title }) => title)];
    };
    const noodles = "Cold Sesame Noodles";
    expect(await search("?q=%20sesame%20")).toEqual([
      "sesame",
      [noodles, "Miso Butter Mushrooms", "Teriyaki Salmon Bowl"],
    ]);
    expect(await search("?q=sesame&q=summer")).toEqual(["sesame summer", [noodles]]);
    for (const parameters of ["", "?q=", "?q=%20"]) expect(await search(parameters)).toEqual(["", []]);
  });
});

describe("/api/photos", () => {
  test("photos are served as they are, for the browser to cache", async () => {
    const directory = await createDirectory({ "A/a.cook": "", "A/a.jpg": "photo", "A/b.WEBP": "webp" });
    const server = await serve(directory);
    const response = await server.get("/api/photos/A/a.jpg");
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toBe("image/jpeg");
    expect(response.body).toBe("photo");
    expect((await server.get("/api/photos/A/b.WEBP")).headers["content-type"]).toBe("image/webp");

    const etag = String(response.headers.etag);
    expect((await server.get("/api/photos/A/a.jpg", { "if-none-match": etag })).statusCode).toBe(304);
    await writeFileIn(directory, "A/a.jpg", "new photo");
    expect((await server.get("/api/photos/A/a.jpg", { "if-none-match": etag })).body).toBe("new photo");
  });

  test("photo names may hold special characters", async () => {
    const names = ["100% #1?.jpg", "a%20b.jpg", "Käse & Brot.png", "a..b.jpg"];
    const server = await serve({ "a.cook": "", ...Object.fromEntries(names.map((name) => [name, name])) });
    for (const name of names) {
      const response = await server.get(`/api/photos/${encodePath(name)}`);
      expect([response.statusCode, response.body], name).toEqual([200, name]);
    }
  });

  test("unknown photos and other files are not found", async () => {
    const server = await serve({ "a.cook": "", "A/b.cook": "", "Empty/note.txt": "" });
    await expectNotFound(server, [
      "/api/photos/a.cook",
      "/api/photos/Empty/note.txt",
      "/api/photos/A",
      "/api/photos/",
      "/api/photos/unknown.jpg",
    ]);
  });
});

describe("all endpoints", () => {
  test("a recipe directory that can't be read gives 503 and names the directory", async () => {
    const directory = join(await createDirectory({}), "missing");
    const response = await (await serve(directory)).get("/api/folders");
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: "unreadable-recipe-directory", directory });
  });

  test("no request reaches a file outside the recipe directory", async () => {
    const parent = await createDirectory({
      "secret.jpg": "secret",
      "secret.cook": "secret",
      "outside/secret.jpg": "secret",
      "outside/secret.cook": "secret",
      "recipes/a.cook": "",
      "recipes/A/a.cook": "",
    });
    const directory = join(parent, "recipes");
    await symlink(join(parent, "secret.jpg"), join(directory, "linked.jpg"));
    await symlink(join(parent, "secret.cook"), join(directory, "linked.cook"));
    await symlink(join(parent, "outside"), join(directory, "linked"));
    // Shares the beginning of its path with the recipe directory.
    await writeFileIn(parent, "recipes-old/secret.jpg", "secret");
    await symlink(join(parent, "recipes-old"), join(directory, "old"));

    const server = await serve(directory);
    const escapes = [
      "../secret",
      "%2e%2e/secret",
      "..%2fsecret",
      "%2e%2e%2fsecret",
      "%252e%252e%252fsecret",
      "A/../../secret",
      "A/..%2f..%2fsecret",
      "..%5csecret",
      "..\\secret",
      "%00../secret",
      `${encodeURIComponent(join(parent, "secret"))}`,
      `/${join(parent, "secret")}`,
      "linked",
      "linked/secret",
      "old/secret",
    ];
    for (const escape of escapes) {
      for (const url of [`/api/photos/${escape}.jpg`, `/api/recipes/${escape}.cook`, `/api/folders/${escape}`]) {
        const response = await server.get(url);
        expect(response.statusCode, url).toBeGreaterThanOrEqual(400);
        expect(response.statusCode, url).toBeLessThan(500);
        expect(response.body, url).not.toBe("secret");
      }
    }
  });
});

describe("the frontend", () => {
  test("the built frontend answers every address outside the API", async () => {
    const web = await createDirectory({ "index.html": "<p>app</p>", "assets/app.js": "script" });
    const server = await serve({ "a.cook": "" }, web);
    for (const url of ["/", "/recipes/a.cook", "/folders/Unknown", "/recipes/100%"]) {
      const response = await server.get(url);
      expect([response.statusCode, response.body], url).toEqual([200, "<p>app</p>"]);
    }
    expect((await server.get("/assets/app.js")).body).toBe("script");
    expect((await server.get("/assets/old.js")).statusCode).toBe(404);
    for (const url of ["/api/unknown", "/api/recipes/100%"]) {
      const unknown = await server.get(url);
      expect([unknown.statusCode, unknown.json()], url).toEqual([404, { error: "not-found" }]);
    }
  });
});
