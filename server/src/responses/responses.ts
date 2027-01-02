import { posix } from "node:path";
import type { Block, Cookware, Ingredient as ParsedIngredient, StepItem as ParsedStepItem } from "cooklang";
import type {
  FolderResponse,
  IngredientGroup,
  RecipeCard,
  RecipeResponse,
  RecipeSection,
  StepItem,
} from "../api-types.ts";
import { addUpIngredients } from "./ingredient-list.ts";
import type { FolderEntry, RecipeEntry } from "../recipe-directory/recipe-directory.ts";

const { compare } = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Falls back to the path, so that equal names have the same order on every request. */
export function sortBy<T extends { path: string }>(items: T[], getName: (item: T) => string): T[] {
  return items.toSorted((a, b) => compare(getName(a), getName(b)) || (a.path < b.path ? -1 : 1));
}

export function toFolderResponse({ path, location, folders, recipes, recipeCount }: FolderEntry): FolderResponse {
  return {
    path,
    directory: location,
    folders: sortBy(folders, (folder) => folder.name),
    recipes: sortBy(recipes.map(toRecipeCard), (recipe) => recipe.title),
    recipeCount,
  };
}

export function toRecipeCard({ path, name, content, photo }: RecipeEntry): RecipeCard {
  const information = content.ok ? content.information : null;
  return {
    path,
    faulty: !content.ok,
    title: information?.title ?? name,
    description: information?.description ?? null,
    tags: information?.tags ?? [],
    servings: information?.servings ?? null,
    photo,
  };
}

export function toRecipeResponse(recipe: RecipeEntry): RecipeResponse {
  const { path, name, content, photo } = recipe;
  if (!content.ok) {
    const { error, text } = content;
    return { path, faulty: true, title: name, file: recipe.location, text, error };
  }

  const { title, description, tags, servings, time, source } = content.information;
  const sections = toSections(content.blocks, recipe);
  return {
    path,
    faulty: false,
    title: title ?? name,
    description,
    tags,
    servings,
    time,
    source,
    photo,
    ingredients: listIngredients(content.blocks),
    cookware: listCookware(sections),
    sections,
  };
}

function toSections(blocks: Block[], { findStepPhoto, findReferenced }: RecipeEntry): RecipeSection[] {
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

function toStepItem(item: ParsedStepItem, findReferenced: RecipeEntry["findReferenced"]): StepItem {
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
