import { useState } from "react";
import type { Recipe } from "server";

/** The servings to cook, or how many times to make a recipe that gives no servings. */
export interface Servings {
  /** Whether the recipe gives no servings, so that `value` multiplies it. */
  isMultiplier: boolean;
  value: number;
  /** What the recipe is written for. */
  written: number;
  /** What one step less or more leads to. Null at the limit. */
  less: number | null;
  more: number | null;
  change: (value: number) => void;
}

/** Starts at the servings kept in this browser for the recipe, or else at those it is written for. */
export function useServings({ path, servings }: Recipe): Servings {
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
