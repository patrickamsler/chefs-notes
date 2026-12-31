import { useLocation, useMatch, useNavigate } from "react-router";
import { recipeAddress } from "./addresses.ts";

/**
 * Cooking mode has the address of its recipe. The browser's history knows the step, so that a reload stays there and
 * the browser's back button leaves cooking mode.
 */
interface HistoryState {
  /** Entries with the same key are one page, which keeps its data. */
  pageKey?: string;
  cooking?: {
    /** Counted in the whole recipe, from 1. */
    step: number;
    /** Whether the recipe page is the entry before this one. */
    fromRecipePage: boolean;
  };
}

function useHistoryState() {
  const location = useLocation();
  const { pageKey = location.key, cooking } = (location.state ?? {}) as HistoryState;
  return { pageKey, cooking };
}

/** Changes with every navigation, except between a recipe page and its cooking mode. */
export function usePageKey(): string {
  return useHistoryState().pageKey;
}

export interface CookingNavigation {
  /** The step that is open in cooking mode, or null outside of it. */
  step: number | null;
  /** Opens cooking mode at a step, or moves it there. */
  open: (recipe: string, step: number) => void;
  /** Returns to the recipe page. */
  close: () => void;
}

export function useCookingNavigation(): CookingNavigation {
  const navigate = useNavigate();
  const { pageKey, cooking } = useHistoryState();
  const currentRecipe = useMatch("/recipes/*")?.params["*"];

  const goTo = (recipe: string, state: HistoryState, replace: boolean) =>
    void navigate(recipeAddress(recipe), { state, replace });

  return {
    step: cooking?.step ?? null,
    open: (recipe, step) => {
      if (recipe !== currentRecipe) goTo(recipe, { cooking: { step, fromRecipePage: false } }, false);
      else if (cooking) goTo(recipe, { pageKey, cooking: { ...cooking, step } }, true);
      else goTo(recipe, { pageKey, cooking: { step, fromRecipePage: true } }, false);
    },
    close: () => {
      if (cooking?.fromRecipePage) void navigate(-1);
      else if (currentRecipe !== undefined) goTo(currentRecipe, { pageKey }, true);
    },
  };
}
