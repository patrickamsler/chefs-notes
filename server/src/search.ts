import type { SearchResponse, SearchResult } from "./api-types.ts";
import type { RecipeEntry } from "./recipe-directory.ts";
import type { RecipeContent } from "./recipe-reader.ts";
import { listIngredientNames, sortBy, toRecipeCard } from "./responses.ts";

interface SearchableRecipe {
  entry: RecipeEntry;
  content: RecipeContent;
}

/** Finds the recipes in which every word matches somewhere. Those with all words in the title come first. */
export function searchRecipes(query: string, recipes: SearchableRecipe[]): SearchResponse {
  const words = toComparable(query).split(/\s+/).filter(Boolean);
  const titleMatches: SearchResult[] = [];
  const otherMatches: SearchResult[] = [];

  for (const { entry, content } of words.length > 0 ? recipes : []) {
    const card = toRecipeCard(entry, content);
    const title = toComparable(card.title);
    const ingredients = content.ok ? toSearchable(listIngredientNames(content.blocks)) : [];
    const tags = toSearchable(card.tags);
    const texts = [title, toComparable(card.description ?? ""), ...[...tags, ...ingredients].map(({ text }) => text)];
    if (!words.every((word) => texts.some((text) => text.includes(word)))) continue;

    const hasAllWords = (text: string) => words.every((word) => text.includes(word));
    const hasSomeWord = (text: string) => words.some((word) => text.includes(word));
    // For "soy sauce", an earlier "fish sauce" would be a misleading match.
    const ingredient =
      ingredients.find(({ text }) => hasAllWords(text)) ?? ingredients.find(({ text }) => hasSomeWord(text));
    const match = {
      ingredient: ingredient?.written ?? null,
      tags: tags.filter(({ text }) => hasSomeWord(text)).map(({ written }) => written),
    };
    (hasAllWords(title) ? titleMatches : otherMatches).push({ ...card, match });
  }

  const sort = (results: SearchResult[]) => sortBy(results, ({ title }) => title);
  return { query: query.trim(), recipes: [...sort(titleMatches), ...sort(otherMatches)] };
}

function toSearchable(names: string[]): { written: string; text: string }[] {
  return names.map((written) => ({ written, text: toComparable(written) }));
}

/** Letters that Unicode doesn't take apart into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ł: "l", ı: "i" };

/** Without case and accents. */
function toComparable(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[ßæœøđłı]/g, (letter) => PLAIN_LETTERS[letter]!);
}
