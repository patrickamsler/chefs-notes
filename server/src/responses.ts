import { join, posix } from "node:path";
import type { Block, Cookware, Ingredient as ParsedIngredient, StepItem as ParsedStepItem } from "cooklang";
import type {
  FolderResponse,
  IngredientGroup,
  RecipeCard,
  RecipeResponse,
  RecipeSection,
  StepItem,
} from "./api-types.ts";
import { addUpIngredients } from "./ingredient-list.ts";
import {
  findFolderPhoto,
  findRecipePhoto,
  findStepPhoto,
  type Folder,
  type RecipeDirectory,
  type RecipeEntry,
} from "./recipe-directory.ts";
import type { RecipeContent } from "./recipe-reader.ts";

const { compare } = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Falls back to the path, so that equal names have the same order on every request. */
export function sortBy<T extends { path: string }>(items: T[], getName: (item: T) => string): T[] {
  return items.toSorted((a, b) => compare(getName(a), getName(b)) || (a.path < b.path ? -1 : 1));
}

export function toFolderResponse(folder: Folder, recipeDirectoryPath: string, recipes: RecipeCard[]): FolderResponse {
  const folders = folder.folders.map((child) => ({
    path: child.path,
    name: child.name,
    recipeCount: child.recipeCount,
    photo: findFolderPhoto(child)?.path ?? null,
  }));
  return {
    path: folder.path,
    directory: join(recipeDirectoryPath, folder.path),
    folders: sortBy(folders, (child) => child.name),
    recipes: sortBy(recipes, (recipe) => recipe.title),
    recipeCount: folder.recipeCount,
  };
}

export function toRecipeCard(entry: RecipeEntry, content: RecipeContent): RecipeCard {
  const { file } = entry;
  const information = content.ok ? content.information : null;
  return {
    path: file.path,
    faulty: !content.ok,
    title: information?.title ?? file.name,
    description: information?.description ?? null,
    tags: information?.tags ?? [],
    servings: information?.servings ?? null,
    photo: findRecipePhoto(entry)?.path ?? null,
  };
}

export function toRecipeResponse(
  entry: RecipeEntry,
  directory: RecipeDirectory,
  recipeDirectoryPath: string,
  content: RecipeContent,
): RecipeResponse {
  const { file, folder } = entry;
  const { path, name } = file;
  if (!content.ok) {
    const { error, text } = content;
    return { path, faulty: true, title: name, file: join(recipeDirectoryPath, path), text, error };
  }

  const { title, description, tags, servings, time, source } = content.information;
  const sections = toSections(content.blocks, {
    findStepPhoto: (number) => findStepPhoto(entry, number)?.path ?? null,
    findReferenced: (reference) => directory.findReferenced(reference, folder)?.path ?? null,
  });
  return {
    path,
    faulty: false,
    title: title ?? name,
    description,
    tags,
    servings,
    time,
    source,
    photo: findRecipePhoto(entry)?.path ?? null,
    ingredients: listIngredients(content.blocks),
    cookware: listCookware(sections),
    sections,
  };
}

interface Lookup {
  /** `number` counts the steps of the whole recipe, from 1. */
  findStepPhoto: (number: number) => string | null;
  findReferenced: (reference: string) => string | null;
}

function toSections(blocks: Block[], { findStepPhoto, findReferenced }: Lookup): RecipeSection[] {
  let section: RecipeSection = { name: null, blocks: [] };
  const sections = [section];
  let stepsInRecipe = 0;
  let stepsInSection = 0;

  for (const block of blocks) {
    if (block.type === "section") {
      section = { name: block.name, blocks: [] };
      sections.push(section);
      stepsInSection = 0;
    } else if (block.type === "note") {
      section.blocks.push(block);
    } else {
      stepsInRecipe++;
      stepsInSection++;
      section.blocks.push({
        type: "step",
        number: stepsInSection,
        items: block.items.map((item) => toStepItem(item, findReferenced)),
        photo: findStepPhoto(stepsInRecipe),
      });
    }
  }
  return sections.filter(({ name, blocks }) => name !== null || blocks.length > 0);
}

function toStepItem(item: ParsedStepItem, findReferenced: Lookup["findReferenced"]): StepItem {
  if (item.type !== "ingredient") return item;
  const { isRecipeReference, ...ingredient } = item;
  if (!isRecipeReference) return { ...ingredient, recipe: null };
  return { ...ingredient, name: toRecipeName(item.name), recipe: findReferenced(item.name) };
}

function listItems(section: RecipeSection): StepItem[] {
  return section.blocks.flatMap((block) => (block.type === "step" ? block.items : []));
}

/** In the order they are mentioned. */
export function listIngredientNames(blocks: Block[]): string[] {
  return blocks
    .flatMap((block) => (block.type === "step" ? block.items : []))
    .filter((item) => item.type === "ingredient")
    .map(toIngredientName);
}

function toIngredientName({ name, isRecipeReference }: ParsedIngredient): string {
  return isRecipeReference ? toRecipeName(name) : name;
}

/** The last part of a recipe reference. */
function toRecipeName(reference: string): string {
  return posix.basename(reference).replace(/\.cook$/i, "");
}

function listIngredients(blocks: Block[]): IngredientGroup[] {
  let group: { section: string | null; written: ParsedIngredient[] } = { section: null, written: [] };
  const groups = [group];
  for (const block of blocks) {
    if (block.type === "section") {
      group = { section: block.name, written: [] };
      groups.push(group);
    } else if (block.type === "step") {
      group.written.push(...block.items.filter((item) => item.type === "ingredient"));
    }
  }
  return groups
    .filter(({ written }) => written.length > 0)
    .map(({ section, written }) => ({
      section,
      // Added up by the names as written, because different references can end in the same name.
      ingredients: addUpIngredients(written).map((ingredient) => ({
        name: toIngredientName(ingredient),
        amount: ingredient.amount,
        preparation: ingredient.preparation,
        optional: ingredient.optional,
      })),
    }));
}

/** Without repetitions. */
function listCookware(sections: RecipeSection[]): Cookware[] {
  const cookware = sections.flatMap(listItems).filter((item): item is Cookware => item.type === "cookware");
  return [...new Map(cookware.map((item) => [JSON.stringify(item), item])).values()];
}
