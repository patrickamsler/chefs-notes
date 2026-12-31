import { onTestFinished, expect, test } from "vitest";
import { addApiDocs } from "../src/api-docs.ts";
import { createServer } from "../src/server.ts";
import { createDirectory, serve } from "./helpers.ts";

interface Schema {
  description?: string;
  properties?: Record<string, Schema>;
}

interface ApiDoc {
  paths: Record<string, Record<string, unknown>>;
  components: { schemas: Record<string, Schema> };
}

/** Starts the server with the API doc page, and lists the routes of the API as the doc would write them. */
async function serveWithDocs() {
  const routes = new Set<string>();
  const server = createServer({
    recipeDirectory: await createDirectory({ "Italian/Saffron Risotto.cook": "Stir." }),
    beforeRoutes(server) {
      server.addHook("onRoute", ({ method, url }) => {
        if (!/^\/api\//.test(url) || /^\/api\/docs(\/|$)/.test(url)) return;
        // Fastify adds a HEAD route to each GET route.
        for (const name of [method].flat()) {
          if (name !== "HEAD") routes.add(`${name} ${url.replace("*", "{path}")}`);
        }
      });
      addApiDocs(server);
    },
  });
  onTestFinished(() => server.close());
  const response = await server.inject("/api/docs/json");
  return { server, routes: [...routes], doc: response.json<ApiDoc>() };
}

test("the API doc describes exactly the routes of the API", async () => {
  const { routes, doc } = await serveWithDocs();
  const described = Object.entries(doc.paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`),
  );
  expect(routes).toContain("GET /api/recipes/{path}");
  expect(described.toSorted()).toEqual(routes.toSorted());
});

test("the API doc names only known types", async () => {
  const { doc } = await serveWithDocs();
  const references = [...JSON.stringify(doc).matchAll(/"\$ref":"([^"]*)"/g)].map((match) => match[1]);
  const known = Object.keys(doc.components.schemas).map((name) => `#/components/schemas/${name}`);
  expect(references).toContain("#/components/schemas/FolderResponse");
  expect(references.filter((reference) => !known.includes(reference!))).toEqual([]);
});

test("the comments of the API types are the descriptions of the schemas", async () => {
  const { schemas } = (await serveWithDocs()).doc.components;
  expect(schemas.FolderResponse?.properties?.directory?.description).toBe("Where the folder is on the server.");
  // From the parser, whose types the API passes on.
  expect(schemas.Amount?.properties?.fixed?.description).toMatch(/stays as written/);
});

test("the API doc page is shown, and the API answers as without it", async () => {
  const { server } = await serveWithDocs();
  const page = await server.inject("/api/docs");
  expect([page.statusCode, page.headers["content-type"]]).toEqual([200, "text/html; charset=utf-8"]);

  // The page encodes the slashes of a path.
  const recipe = await server.inject("/api/recipes/Italian%2FSaffron%20Risotto.cook");
  expect(recipe.json()).toMatchObject({ path: "Italian/Saffron Risotto.cook", title: "Saffron Risotto" });
  expect((await server.inject("/api/unknown")).json()).toEqual({ error: "not-found" });
});

test("without the development server there is no API doc page", async () => {
  const web = await createDirectory({ "index.html": "<p>app</p>" });
  const server = await serve({ "a.cook": "" }, web);
  for (const url of ["/api/docs", "/api/docs/json"]) {
    const response = await server.get(url);
    expect([response.statusCode, response.json()], url).toEqual([404, { error: "not-found" }]);
  }
});
