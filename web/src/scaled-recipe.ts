import { useState } from "react";
import type { Ingredient, Note, Recipe, RecipeSection, Step } from "server";
import { scaleAmount } from "./scaling.ts";

/**
 * A recipe with its amounts adjusted to the chosen servings. Its `servings` have another type than those of a `Recipe`,
 * so that neither can be passed for the other.
 */
export interface ScaledRecipe extends Omit<Recipe, "servings"> {
  servings: Servings;
  /** The steps of all sections, for cooking mode. */
  steps: CookingStep[];
}

/** The servings to cook, or how many times to make a recipe that gives no servings. */
export interface Servings {
  /** Whether the recipe gives no servings, so that `value` multiplies it. */
  isMultiplier: boolean;
  /** The chosen servings. */
  value: number;
  /** The written servings, or 1 if the recipe gives none. */
  written: number;
  /** What one step less or more leads to. Null at the limit. */
  less: number | null;
  more: number | null;
  change: (value: number) => void;
}

/** A step as cooking mode shows it, one at a time. */
export interface CookingStep {
  step: Step;
  section: string | null;
  /** How many steps the section has. */
  sectionSteps: number;
  /** The notes between this step and the next one, even if a section starts in between. */
  notes: Note[];
}

/** Scales a recipe to the servings chosen for it, and again whenever they change. */
export function useScaledRecipe(recipe: Recipe): ScaledRecipe {
  const servings = useServings(recipe);
  const scaled = scaleAmounts(recipe, servings.value / servings.written);
  return { ...recipe, ...scaled, servings, steps: listCookingSteps(scaled.sections) };
}

/** Starts at the servings kept in this browser for the recipe, or else at those it is written for. */
function useServings({ path, servings }: Recipe): Servings {
  const isMultiplier = servings === null;
  const written = servings ?? 1;
  // The servings a recipe is written for are always within reach.
  const min = Math.min(1, written);
  const max = Math.max(isMultiplier ? 8 : 24, written);
  const [value, setValue] = useState(() => {
    const saved = readSaved(path);
    return saved !== null && saved >= min && saved <= max ? saved : written;
  });

  const change = (next: number) => {
    setValue(next);
    // At the written servings nothing is kept, so that the recipe follows a change of its file.
    save(path, next === written ? null : next);
  };
  // A recipe can be written for 2.5 servings. The steps then lead to whole ones.
  const less = value > min ? Math.max(min, Math.ceil(value) - 1) : null;
  const more = value < max ? Math.min(max, Math.floor(value) + 1) : null;
  return { isMultiplier, value, written, less, more, change };
}

/** Scales the ingredient list and the ingredients of the steps. Times and cookware stay as they are. */
function scaleAmounts({ ingredients, sections }: Recipe, factor: number): Pick<Recipe, "ingredients" | "sections"> {
  const scale = <T extends Ingredient>(ingredient: T): T => ({
    ...ingredient,
    amount: ingredient.amount && scaleAmount(ingredient.amount, factor),
  });
  return {
    ingredients: ingredients.map((group) => ({ ...group, ingredients: group.ingredients.map(scale) })),
    sections: sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) =>
        block.type === "step"
          ? { ...block, items: block.items.map((item) => (item.type === "ingredient" ? scale(item) : item)) }
          : block,
      ),
    })),
  };
}

/** The steps of all sections. Notes before the first step belong to that step. */
function listCookingSteps(sections: RecipeSection[]): CookingStep[] {
  const steps: CookingStep[] = [];
  const firstNotes: Note[] = [];
  for (const { name, blocks } of sections) {
    const sectionSteps = blocks.filter((block) => block.type === "step").length;
    for (const block of blocks) {
      if (block.type === "note") (steps.at(-1)?.notes ?? firstNotes).push(block);
      else steps.push({ step: block, section: name, sectionSteps, notes: [] });
    }
  }
  steps[0]?.notes.unshift(...firstNotes);
  return steps;
}

const storageKey = (path: string) => `servings:${path}`;

function readSaved(path: string): number | null {
  try {
    const saved = Number(localStorage.getItem(storageKey(path)) ?? NaN);
    return Number.isFinite(saved) ? saved : null;
  } catch {
    // Storage is blocked.
    return null;
  }
}

function save(path: string, value: number | null): void {
  try {
    if (value === null) localStorage.removeItem(storageKey(path));
    else localStorage.setItem(storageKey(path), String(value));
  } catch {
    // Without storage the servings last until the page is left.
  }
}
