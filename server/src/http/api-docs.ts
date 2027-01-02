// The API doc page, for development only. Production must start without the packages imported here.
import { fileURLToPath } from "node:url";
import swagger, { type StaticDocumentSpec } from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";
import { createGenerator } from "ts-json-schema-generator";
// Nothing runs in these files, but `node --watch` only restarts for files that are imported.
import "../../../cooklang/src/types.ts";
import "../api-types.ts";

type ApiDoc = StaticDocumentSpec["document"];

/**
 * Adds the page as `/api/docs`. It only describes the API: with schemas on its routes, Fastify would leave out
 * response fields that a schema doesn't mention.
 */
export function addApiDocs(server: FastifyInstance): void {
  server.register(swagger, { mode: "static", specification: { document: createApiDoc() } });
  server.register(swaggerUi, { routePrefix: "/api/docs", uiConfig: { tryItOutEnabled: true } });
}

function createApiDoc(): ApiDoc {
  const doc = {
    openapi: "3.1.0",
    info: {
      title: "Chef's Notes API",
      version: "0.0.0",
      description:
        'Read-only. All paths are relative to the recipe directory and separated by "/". Amounts are returned as written.',
    },
    paths: PATHS,
    components: { schemas: generateSchemas() },
  };
  // The types of @fastify/swagger don't allow OpenAPI 3.1 here, but 3.0 has no `null` type.
  return doc as unknown as ApiDoc;
}

function generateSchemas(): Record<string, unknown> {
  const { definitions } = createGenerator({
    path: fileURLToPath(new URL("../api-types.ts", import.meta.url)),
    tsconfig: fileURLToPath(new URL("../../tsconfig.json", import.meta.url)),
    type: "*",
    sortProps: false,
    additionalProperties: true,
    // A type error elsewhere shouldn't stop the development server.
    skipTypeCheck: true,
  }).createSchema("*");
  return JSON.parse(JSON.stringify(definitions).replaceAll('"#/definitions/', '"#/components/schemas/'));
}

const UNREADABLE_DIRECTORY = jsonResponse("The recipe directory can't be read.", "ErrorResponse");

const PATHS = {
  "/api/folders": {
    get: {
      tags: ["Folders"],
      summary: "The top level of the recipe directory",
      responses: {
        200: jsonResponse("Its folders and recipe cards, sorted, and the number of all recipes.", "FolderResponse"),
        503: UNREADABLE_DIRECTORY,
      },
    },
  },
  "/api/folders/{path}": {
    get: {
      tags: ["Folders"],
      summary: "A folder",
      parameters: [pathParameter("The path of the folder.", "Italian/Desserts")],
      responses: {
        200: jsonResponse(
          "Its subfolders and recipe cards, sorted, and the number of recipes in and below it.",
          "FolderResponse",
        ),
        404: jsonResponse("There is no such folder, or it has no recipe in it or anywhere below it.", "ErrorResponse"),
        503: UNREADABLE_DIRECTORY,
      },
    },
  },
  "/api/recipes/{path}": {
    get: {
      tags: ["Recipes"],
      summary: "A recipe",
      parameters: [pathParameter("The path of the recipe, with its file extension.", "Italian/Saffron Risotto.cook")],
      responses: {
        200: jsonResponse(
          "The full recipe. For a faulty recipe, marked with `faulty`, the error and the text of the file.",
          "RecipeResponse",
        ),
        404: jsonResponse("There is no such recipe.", "ErrorResponse"),
        503: UNREADABLE_DIRECTORY,
      },
    },
  },
  "/api/search": {
    get: {
      tags: ["Search"],
      summary: "Recipes that match a text",
      description:
        "Searches title, description, tags and ingredient names, and ignores case and accents. Every word must match somewhere in the recipe. A faulty recipe is found by its file name only.",
      parameters: [
        {
          name: "q",
          in: "query",
          description: "The words to search for. Without any, nothing is found.",
          schema: { type: "string" },
          example: "sesame",
        },
      ],
      responses: {
        200: jsonResponse(
          "The recipe cards with what matched. Matches in the title come first, then the rest, each sorted.",
          "SearchResponse",
        ),
        503: UNREADABLE_DIRECTORY,
      },
    },
  },
  "/api/photos/{path}": {
    get: {
      tags: ["Photos"],
      summary: "A photo",
      description: "Serves the original file. Browsers cache it and ask with its `ETag` whether it has changed.",
      parameters: [pathParameter("The path of the photo, as in the `photo` fields.", "Italian/Saffron Risotto.jpg")],
      responses: {
        200: {
          description: "The photo.",
          content: { "image/jpeg": {}, "image/png": {}, "image/webp": {} },
        },
        206: { description: "The part of the photo that a `Range` header asks for." },
        304: { description: "The photo hasn't changed since the browser cached it." },
        404: jsonResponse("There is no such photo, or the file is of another type.", "ErrorResponse"),
        416: { description: "The photo has no such part." },
        503: UNREADABLE_DIRECTORY,
      },
    },
  },
};

/** A JSON response with one of the API types. */
function jsonResponse(description: string, type: string) {
  return { description, content: { "application/json": { schema: { $ref: `#/components/schemas/${type}` } } } };
}

function pathParameter(description: string, example: string) {
  return { name: "path", in: "path", required: true, description, schema: { type: "string" }, example };
}
