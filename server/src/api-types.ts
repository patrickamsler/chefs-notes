import type { Amount, Cookware, Note, Text, Timer } from "cooklang";

export type { Amount, Cookware, Note, NoteRun, Quantity, Text, Timer } from "cooklang";

// All paths are relative to the recipe directory and separated by "/".

export interface FolderResponse {
  /** Empty for the recipe directory itself. */
  path: string;
  /** Where the folder is on the server. */
  directory: string;
  folders: FolderCard[];
  recipes: RecipeCard[];
  /** Includes the recipes of all folders below. */
  recipeCount: number;
}

export interface FolderCard {
  path: string;
  name: string;
  recipeCount: number;
  photo: string | null;
}

export interface RecipeCard {
  path: string;
  faulty: boolean;
  /** The file name for a faulty recipe and for one without a title. */
  title: string;
  description: string | null;
  tags: string[];
  servings: number | null;
  photo: string | null;
}

export interface SearchResponse {
  /** The text that was searched for, without spaces around it. */
  query: string;
  /** Matches in the title first, then the rest. Empty if `query` is. */
  recipes: SearchResult[];
}

export interface SearchResult extends RecipeCard {
  match: SearchMatch;
}

/** What to show on the card. A match in the title or description only is not mentioned. */
export interface SearchMatch {
  /** The first ingredient with all words of the search, or else with one of them. */
  ingredient: string | null;
  /** All tags that contain a word of the search. */
  tags: string[];
}

export type RecipeResponse = Recipe | FaultyRecipe;

export interface Recipe {
  path: string;
  faulty: false;
  title: string;
  description: string | null;
  tags: string[];
  servings: number | null;
  time: RecipeTime;
  source: Source | null;
  photo: string | null;
  /** The ingredient list, with equal entries added up. Sections without ingredients are left out. */
  ingredients: IngredientGroup[];
  cookware: Cookware[];
  sections: RecipeSection[];
}

export interface RecipeTime {
  total: Duration | null;
  prep: Duration | null;
  cook: Duration | null;
}

/** Minutes, or the text as written if it can't be interpreted. */
export type Duration = number | string;

export interface Source {
  text: string;
  /** Only for a web address. */
  url: string | null;
}

export interface IngredientGroup {
  section: string | null;
  ingredients: Ingredient[];
}

export interface Ingredient {
  /** For a recipe reference, the last part of its path. */
  name: string;
  amount: Amount | null;
  preparation: string | null;
  optional: boolean;
}

export interface RecipeSection {
  name: string | null;
  blocks: (Step | Note)[];
}

export interface Step {
  type: "step";
  /** Counted within the section, from 1. */
  number: number;
  items: StepItem[];
  photo: string | null;
}

export type StepItem = Text | IngredientMention | Cookware | Timer;

export interface IngredientMention extends Ingredient {
  type: "ingredient";
  /** The path of the recipe that a recipe reference points to. Null if there is none. */
  recipe: string | null;
}

export interface FaultyRecipe {
  path: string;
  faulty: true;
  /** The file name. */
  title: string;
  /** Where the file is on the server. */
  file: string;
  /** Null if the file can't be read. */
  text: string | null;
  error: FileError;
}

/** Lines are counted from 1. */
export type FileError =
  | { kind: "unclosed-information-block"; line: number; closeAfterLine: number }
  | { kind: "invalid-information-block"; line: number; message: string }
  | { kind: "not-utf-8"; line: number }
  | { kind: "unreadable" };

export type ErrorResponse = { error: "not-found" } | { error: "unreadable-recipe-directory"; directory: string };
