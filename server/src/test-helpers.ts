import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import fastify, { type LightMyRequestResponse } from "fastify";
import { onTestFinished } from "vitest";
import type { FaultyRecipe, FolderResponse, Ingredient, Recipe, RecipeResponse } from "./api-types.ts";
import { RecipeDirectory, type RecipeEntry } from "./recipe-directory/recipe-directory.ts";
import { createServer } from "./http/server.ts";

export const TEST_DATA = fileURLToPath(new URL("../../test-data/", import.meta.url));

/** Creates a temporary directory with these files, by path. */
export async function createDirectory(files: Record<string, string | Uint8Array>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "chefs-notes-"));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) await writeFileIn(directory, path, content);
  return directory;
}

export async function writeFileIn(directory: string, path: string, content: string | Uint8Array): Promise<void> {
  await mkdir(dirname(join(directory, path)), { recursive: true });
  await writeFile(join(directory, path), content);
}

/** A logger for warnings, and those logged so far. */
function createLogger() {
  const warnings: string[] = [];
  const stream = new Writable({
    write(line, _encoding, done) {
      warnings.push(String(line));
      done();
    },
  });
  return { logger: { level: "warn", stream }, warnings };
}

/** Opens a recipe directory without a server, or a temporary one with these files. */
export async function openDirectory(source: string | Record<string, string | Uint8Array>) {
  const location = typeof source === "string" ? source : await createDirectory(source);
  const { logger, warnings } = createLogger();
  return { directory: new RecipeDirectory(location, fastify({ logger }).log), location, warnings };
}

/** Reads the only recipe of a temporary directory, `Test.cook` with this text. */
export async function readEntry(text: string): Promise<RecipeEntry> {
  const { directory } = await openDirectory({ "Test.cook": text });
  return (await directory.readRecipe("Test.cook"))!;
}

/** An ingredient as one line, such as "garlic, grated: 1 clove". */
export function toLine({
  name,
  preparation,
  optional,
  amount,
}: Pick<Ingredient, "name" | "preparation" | "optional" | "amount">): string {
  const written = amount && [amount.fixed ? "=" : "", amount.quantity.text, amount.unit && ` ${amount.unit}`].join("");
  return `${[name, preparation, optional && "optional"].filter(Boolean).join(", ")}: ${written}`;
}

export interface TestServer {
  get(url: string, headers?: Record<string, string>): Promise<LightMyRequestResponse>;
  folder(path?: string): Promise<FolderResponse>;
  recipe(path: string): Promise<Recipe>;
  faultyRecipe(path: string): Promise<FaultyRecipe>;
  /** The warnings logged so far. */
  warnings: string[];
}

/** Starts the server on a directory, or on a temporary one with these files. */
export async function serve(
  source: string | Record<string, string | Uint8Array>,
  webDirectory?: string,
): Promise<TestServer> {
  const recipeDirectory = typeof source === "string" ? source : await createDirectory(source);
  const { logger, warnings } = createLogger();
  const server = createServer({ recipeDirectory, webDirectory, logger });
  onTestFinished(() => server.close());

  const get: TestServer["get"] = (url, headers = {}) => server.inject({ url, headers });
  const getJson = async <T>(url: string): Promise<T> => {
    const response = await get(url);
    if (response.statusCode !== 200) throw new Error(`${url}: ${response.statusCode} ${response.body}`);
    return response.json<T>();
  };
  const getRecipe = (path: string) => getJson<RecipeResponse>(`/api/recipes/${encodePath(path)}`);
  return {
    get,
    warnings,
    folder: (path) => getJson(path === undefined ? "/api/folders" : `/api/folders/${encodePath(path)}`),
    async recipe(path) {
      const recipe = await getRecipe(path);
      if (recipe.faulty) throw new Error(`Faulty: ${JSON.stringify(recipe.error)}`);
      return recipe;
    },
    async faultyRecipe(path) {
      const recipe = await getRecipe(path);
      if (!recipe.faulty) throw new Error("Expected a faulty recipe");
      return recipe;
    },
  };
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
