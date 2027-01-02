import type { Block, Cookware, StepItem as ParsedStepItem } from "cooklang";
import type { FolderResponse, RecipeCard, RecipeResponse, RecipeSection, StepItem } from "../api-types.ts";
import { listIngredients, toIngredientName } from "./ingredient-list.ts";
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
  return { ...ingredient, name: toIngredientName(item), recipe: findReferenced(item.name) };
}

function listItems(section: RecipeSection): StepItem[] {
  return section.blocks.flatMap((block) => (block.type === "step" ? block.items : []));
}

/** Without repetitions. */
function listCookware(sections: RecipeSection[]): Cookware[] {
  const cookware = sections.flatMap(listItems).filter((item): item is Cookware => item.type === "cookware");
  return [...new Map(cookware.map((item) => [JSON.stringify(item), item])).values()];
}
