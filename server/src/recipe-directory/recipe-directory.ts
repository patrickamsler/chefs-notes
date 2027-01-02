import { join } from "node:path";
import type { FastifyBaseLogger } from "fastify";
import type { FolderCard } from "../api-types.ts";
import {
  DirectoryListing,
  findFolderPhoto,
  findRecipePhoto,
  findStepPhoto,
  type ListedRecipe,
} from "./directory-listing.ts";
import { type RecipeContent, RecipeReader } from "./recipe-reader.ts";

export interface FolderEntry {
  path: string;
  /** Where the folder is on the server. */
  location: string;
  /** Without empty folders. */
  folders: FolderCard[];
  recipes: RecipeEntry[];
  /** Includes the recipes of all folders below. */
  recipeCount: number;
}

/** A recipe with its content and the files that belong to it. Photos and other recipes are given by their path. */
export interface RecipeEntry {
  path: string;
  /** The file name without its extension. */
  name: string;
  /** Where the file is on the server. */
  location: string;
  content: RecipeContent;
  photo: string | null;
  /** `number` counts the steps of the whole recipe, from 1. */
  findStepPhoto: (number: number) => string | null;
  /** Finds the recipe that a recipe reference points to. */
  findReferenced: (reference: string) => string | null;
}

export class UnreadableRecipeDirectoryError extends Error {
  // Private, because the log writes out every public field of an error.
  readonly #directory: string;

  constructor(directory: string, cause: unknown) {
    super(`Can't read ${directory}`, { cause });
    this.#directory = directory;
  }

  get directory(): string {
    return this.#directory;
  }
}

/**
 * The directory that holds all recipes. Every call lists it again, so that changes show at once.
 * Throws an `UnreadableRecipeDirectoryError` if that fails.
 */
export class RecipeDirectory {
  private readonly directory: string;
  private readonly log: FastifyBaseLogger;
  private readonly reader = new RecipeReader();

  constructor(directory: string, log: FastifyBaseLogger) {
    this.directory = directory;
    this.log = log;
  }

  /** The recipe directory itself has an empty path. */
  async readFolder(path: string): Promise<FolderEntry | undefined> {
    const listing = await this.list();
    const folder = listing.findFolder(path);
    if (!folder) return undefined;
    return {
      path: folder.path,
      location: join(this.directory, folder.path),
      folders: folder.folders.map((child) => ({
        path: child.path,
        name: child.name,
        recipeCount: child.recipeCount,
        photo: findFolderPhoto(child)?.path ?? null,
      })),
      recipes: await Promise.all(folder.recipes.map((file) => this.readEntry({ file, folder }, listing))),
      recipeCount: folder.recipeCount,
    };
  }

  async readRecipe(path: string): Promise<RecipeEntry | undefined> {
    const listing = await this.list();
    const recipe = listing.findRecipe(path);
    return recipe && this.readEntry(recipe, listing);
  }

  async readAllRecipes(): Promise<RecipeEntry[]> {
    const listing = await this.list();
    return Promise.all(listing.listRecipes().map((recipe) => this.readEntry(recipe, listing)));
  }

  /** Returns where the photo is after following symbolic links. */
  async findPhoto(path: string): Promise<string | undefined> {
    return (await this.list()).findPhoto(path)?.realPath;
  }

  private async list(): Promise<DirectoryListing> {
    let listing;
    try {
      listing = await DirectoryListing.read(this.directory, this.log);
    } catch (cause) {
      throw new UnreadableRecipeDirectoryError(this.directory, cause);
    }
    this.reader.prune(listing);
    return listing;
  }

  private async readEntry(recipe: ListedRecipe, listing: DirectoryListing): Promise<RecipeEntry> {
    const { file, folder } = recipe;
    return {
      path: file.path,
      name: file.name,
      location: join(this.directory, file.path),
      content: await this.reader.read(file, this.log),
      photo: findRecipePhoto(recipe)?.path ?? null,
      findStepPhoto: (number) => findStepPhoto(recipe, number)?.path ?? null,
      findReferenced: (reference) => listing.findReferenced(reference, folder)?.path ?? null,
    };
  }
}
