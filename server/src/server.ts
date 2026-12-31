import { createReadStream } from "node:fs";
import { basename, dirname, join } from "node:path";
import fastifyStatic from "@fastify/static";
import fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import type { ErrorResponse, FolderResponse, RecipeResponse, SearchResponse } from "./api-types.ts";
import { RecipeDirectory, UnreadableRecipeDirectoryError } from "./recipe-directory.ts";
import { RecipeReader } from "./recipe-reader.ts";
import { toFolderResponse, toRecipeCard, toRecipeResponse } from "./responses.ts";
import { searchRecipes } from "./search.ts";

export interface ServerOptions {
  recipeDirectory: string;
  /** The built frontend. Without it, only the API is served. */
  webDirectory?: string | undefined;
  logger?: FastifyServerOptions["logger"];
  /** Called before the routes are added, so that it can see them. Adds the API doc page in development. */
  beforeRoutes?: ((server: FastifyInstance) => void) | undefined;
}

class NotFoundError extends Error {}

interface PathRoute {
  Params: { "*": string };
}

interface SearchRoute {
  /** A list if the address repeats it. */
  Querystring: { q?: string | string[] };
}

export function createServer({
  recipeDirectory,
  webDirectory,
  logger = false,
  beforeRoutes,
}: ServerOptions): FastifyInstance {
  // Every address that isn't a file belongs to the frontend, which has its own page for unknown ones.
  const answerUnknown = (request: FastifyRequest, reply: FastifyReply) => {
    const isPage = request.method === "GET" && !/^\/(api|assets)(\/|$)/.test(request.url);
    if (webDirectory !== undefined && isPage) {
      // Not sendFile, which is missing for an address with an invalid encoding.
      return reply.type("text/html; charset=utf-8").send(createReadStream(join(webDirectory, "index.html")));
    }
    return reply.status(404).send(NOT_FOUND);
  };

  // The only framework error of these routes is an address with an invalid encoding.
  const server = fastify({ logger, frameworkErrors: (_error, request, reply) => void answerUnknown(request, reply) });
  beforeRoutes?.(server);
  const reader = new RecipeReader();

  const readDirectory = async () => {
    const directory = await RecipeDirectory.read(recipeDirectory, server.log);
    reader.prune(directory);
    return directory;
  };

  const getFolder = async (path: string): Promise<FolderResponse> => {
    const folder = (await readDirectory()).findFolder(path);
    if (!folder) throw new NotFoundError();
    const cards = folder.recipes.map(async (file) =>
      toRecipeCard({ file, folder }, await reader.read(file, server.log)),
    );
    return toFolderResponse(folder, recipeDirectory, await Promise.all(cards));
  };

  server.get("/api/folders", () => getFolder(""));
  server.get<PathRoute>("/api/folders/*", (request) => getFolder(request.params["*"]));

  server.get<PathRoute>("/api/recipes/*", async (request): Promise<RecipeResponse> => {
    const directory = await readDirectory();
    const recipe = directory.findRecipe(request.params["*"]);
    if (!recipe) throw new NotFoundError();
    return toRecipeResponse(recipe, directory, recipeDirectory, await reader.read(recipe.file, server.log));
  });

  server.get<SearchRoute>("/api/search", async (request): Promise<SearchResponse> => {
    const entries = (await readDirectory()).listRecipes();
    const recipes = entries.map(async (entry) => ({ entry, content: await reader.read(entry.file, server.log) }));
    return searchRecipes([request.query.q ?? ""].flat().join(" "), await Promise.all(recipes));
  });

  server.get<PathRoute>("/api/photos/*", async (request, reply) => {
    const photo = (await readDirectory()).findPhoto(request.params["*"]);
    if (!photo) throw new NotFoundError();
    reply.header("x-content-type-options", "nosniff");
    return reply.sendFile(basename(photo.realPath), dirname(photo.realPath));
  });

  server.register(fastifyStatic, webDirectory === undefined ? { serve: false } : { root: webDirectory });

  server.setNotFoundHandler(answerUnknown);

  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof NotFoundError) return reply.status(404).send(NOT_FOUND);
    if (!(error instanceof UnreadableRecipeDirectoryError)) throw error;
    server.log.warn(error);
    const body: ErrorResponse = { error: "unreadable-recipe-directory", directory: recipeDirectory };
    return reply.status(503).send(body);
  });

  return server;
}

const NOT_FOUND: ErrorResponse = { error: "not-found" };
