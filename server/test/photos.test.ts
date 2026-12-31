import { symlink } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createDirectory, encodePath, serve, writeFileIn } from "./helpers.ts";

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

test("no other file type is served", async () => {
  const directory = await createDirectory({
    "a.cook": "text",
    "note.txt": "text",
    ".hidden.jpg": "photo",
    ".git/a.jpg": "photo",
    "A/b.cook": "",
  });
  await symlink(join(directory, "note.txt"), join(directory, "disguised.jpg"));
  const server = await serve(directory);
  for (const path of ["a.cook", "note.txt", ".hidden.jpg", ".git/a.jpg", "A", "", "disguised.jpg", "unknown.jpg"]) {
    expect((await server.get(`/api/photos/${path}`)).statusCode, path).toBe(404);
  }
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
