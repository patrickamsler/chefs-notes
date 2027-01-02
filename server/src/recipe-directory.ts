import type { Dirent } from "node:fs";
import { readdir, realpath, stat } from "node:fs/promises";
import { isAbsolute, join, posix, relative, sep } from "node:path";
import type { FastifyBaseLogger } from "fastify";

/** In the order they are preferred when a photo exists in several formats. */
const PHOTO_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export interface File {
  path: string;
  /** The file name without its extension. */
  name: string;
  extension: string;
  /** Where the file is after following symbolic links. Always inside the recipe directory. */
  realPath: string;
}

export interface Folder {
  path: string;
  name: string;
  /** Without empty folders. */
  folders: Folder[];
  recipes: File[];
  photos: File[];
  /** Includes the recipes of all folders below. */
  recipeCount: number;
}

/** A recipe and the folder that holds it. */
export interface RecipeEntry {
  file: File;
  folder: Folder;
}

export class UnreadableRecipeDirectoryError extends Error {}

/**
 * The files of the recipe directory at one moment. Paths from requests are only looked up here
 * and never reach the file system, so a request can't address a file outside.
 */
export class RecipeDirectory {
  readonly top: Folder;
  private readonly folders = new Map<string, Folder>();
  private readonly recipes = new Map<string, RecipeEntry>();
  private readonly recipesByReference = new Map<string, File>();
  private readonly photos = new Map<string, File>();

  private constructor(top: Folder) {
    this.top = top;
    this.index(top);
  }

  static async read(directory: string, log: FastifyBaseLogger): Promise<RecipeDirectory> {
    try {
      const root = await realpath(directory);
      const entries = await readdir(root, { withFileTypes: true });
      return new RecipeDirectory(await readFolder({ root, log }, { path: "", name: "" }, entries, [root]));
    } catch (cause) {
      throw new UnreadableRecipeDirectoryError(`Can't read ${directory}`, { cause });
    }
  }

  findFolder(path: string): Folder | undefined {
    return this.folders.get(toKey(path));
  }

  findRecipe(path: string): RecipeEntry | undefined {
    return this.recipes.get(toKey(path));
  }

  listRecipes(): RecipeEntry[] {
    return [...this.recipes.values()];
  }

  findPhoto(path: string): File | undefined {
    return this.photos.get(toKey(path));
  }

  hasRecipe(path: string): boolean {
    return this.recipes.has(toKey(path));
  }

  /**
   * Finds the recipe that a reference such as `./Sauces/Hollandaise` points to. Like the official
   * CLI it starts at the recipe directory, and only then at the folder of the referring recipe.
   */
  findReferenced(reference: string, folder: Folder): File | undefined {
    const path = reference.replace(/\.cook$/i, "");
    return [posix.normalize(path), posix.join(folder.path, path)]
      .map((candidate) => this.recipesByReference.get(toKey(candidate)))
      .find((file) => file !== undefined);
  }

  private index(folder: Folder): void {
    this.folders.set(toKey(folder.path), folder);
    for (const file of folder.recipes) {
      this.recipes.set(toKey(file.path), { file, folder });
      this.recipesByReference.set(toKey(posix.join(folder.path, file.name)), file);
    }
    for (const file of folder.photos) this.photos.set(toKey(file.path), file);
    for (const child of folder.folders) this.index(child);
  }
}

export function findFolderPhoto(folder: Folder): File | undefined {
  return findPhotoNamed(folder, "folder");
}

export function findRecipePhoto({ file, folder }: RecipeEntry): File | undefined {
  return findPhotoNamed(folder, file.name);
}

/** `number` counts the steps of the whole recipe, from 1. */
export function findStepPhoto({ file, folder }: RecipeEntry, number: number): File | undefined {
  return findPhotoNamed(folder, `${file.name}.${number}`);
}

/** Finds a photo by its name without extension. Letter case only doesn't matter for `folder`. */
function findPhotoNamed(folder: Folder, name: string): File | undefined {
  const toComparable = (text: string) => (/^folder$/i.test(text) ? "folder" : toKey(text));
  const matches = folder.photos.filter((photo) => toComparable(photo.name) === toComparable(name));
  return matches.sort((a, b) => PHOTO_EXTENSIONS.indexOf(a.extension) - PHOTO_EXTENSIONS.indexOf(b.extension))[0];
}

/** File systems and authors may write the same accented letter in different ways. */
function toKey(path: string): string {
  return path.normalize("NFC");
}

interface Context {
  root: string;
  log: FastifyBaseLogger;
}

/** `parents` are the real paths of this folder and those above, to stop at links that lead back. */
async function readFolder(
  context: Context,
  { path, name }: { path: string; name: string },
  entries: Dirent[],
  parents: string[],
): Promise<Folder> {
  const folder: Folder = { path, name, folders: [], recipes: [], photos: [], recipeCount: 0 };

  const readEntry = async (entry: Dirent) => {
    if (entry.name.startsWith(".")) return;
    const target = await resolveEntry(context.root, join(parents.at(-1)!, entry.name), entry);
    if (!target) return;

    const entryPath = posix.join(path, entry.name);
    if (target.isDirectory) {
      if (parents.includes(target.realPath)) return;
      const child = await readSubfolder(context, { path: entryPath, name: entry.name }, [...parents, target.realPath]);
      if (child && child.recipeCount > 0) folder.folders.push(child);
      return;
    }
    const { name, ext } = posix.parse(entry.name);
    const extension = ext.toLowerCase();
    const file = { path: entryPath, name, extension, realPath: target.realPath };
    // A link must not make a file of another kind available.
    const realExtension = posix.extname(target.realPath).toLowerCase();
    if (extension === ".cook" && realExtension === ".cook") folder.recipes.push(file);
    if (PHOTO_EXTENSIONS.includes(extension) && PHOTO_EXTENSIONS.includes(realExtension)) folder.photos.push(file);
  };

  await Promise.all(entries.map(readEntry));
  folder.recipeCount = folder.folders.reduce((sum, child) => sum + child.recipeCount, folder.recipes.length);
  return folder;
}

async function readSubfolder(
  context: Context,
  folder: { path: string; name: string },
  parents: string[],
): Promise<Folder | null> {
  let entries;
  try {
    entries = await readdir(parents.at(-1)!, { withFileTypes: true });
  } catch (error) {
    context.log.warn({ folder: folder.path, err: error }, "Skipped a folder that can't be read");
    return null;
  }
  return readFolder(context, folder, entries, parents);
}

/** Returns null for a link that is broken or leads outside, and for anything but files and folders. */
async function resolveEntry(
  root: string,
  location: string,
  entry: Dirent,
): Promise<{ realPath: string; isDirectory: boolean } | null> {
  if (!entry.isSymbolicLink()) {
    return entry.isFile() || entry.isDirectory() ? { realPath: location, isDirectory: entry.isDirectory() } : null;
  }
  try {
    const realPath = await realpath(location);
    if (!isInside(root, realPath)) return null;
    const stats = await stat(realPath);
    return stats.isFile() || stats.isDirectory() ? { realPath, isDirectory: stats.isDirectory() } : null;
  } catch {
    return null;
  }
}

function isInside(root: string, path: string): boolean {
  const fromRoot = relative(root, path);
  return fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot);
}
