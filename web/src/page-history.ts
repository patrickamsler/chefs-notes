import { type To, useLocation, useMatch, useNavigate, useSearchParams } from "react-router";
import { recipeAddress, searchAddress } from "./addresses.ts";

/** What the browser's history keeps for an entry besides its address. It survives a reload. */
interface Entry {
  /** Entries with the same key are one page, which keeps its data. */
  pageKey?: string;
  /** Whether leaving leads to the entry before this one. */
  canGoBack?: boolean;
  /** The step that is open in cooking mode, counted in the whole recipe from 1. */
  cookingStep?: number;
}

function useEntry() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pageKey = location.key, canGoBack = false, cookingStep } = (location.state ?? {}) as Entry;

  const goTo = (address: To, state: Entry, { replace }: { replace: boolean }) =>
    void navigate(address, { state, replace });
  /** Goes back, or else puts another entry in place of this one, so that going back never returns to what was left. */
  const leave = (fallback: To, state: Entry) => {
    if (canGoBack) void navigate(-1);
    else goTo(fallback, state, { replace: true });
  };
  return { location, pageKey, canGoBack, cookingStep, goTo, leave };
}

/** Changes with every navigation, except between a recipe page and its cooking mode, and while typing a search. */
export function usePageKey(): string {
  return useEntry().pageKey;
}

/**
 * Cooking mode has the address of its recipe. The browser's history knows the step, so that a reload stays there and
 * the browser's back button leaves cooking mode.
 */
interface CookingNavigation {
  /** The step that is open in cooking mode, or null outside of it. */
  step: number | null;
  /** Opens cooking mode at a step, or moves it there. */
  open: (recipe: string, step: number) => void;
  /** Returns to the recipe page. */
  close: () => void;
}

export function useCookingNavigation(): CookingNavigation {
  const { location, pageKey, canGoBack, cookingStep, goTo, leave } = useEntry();
  const currentRecipe = useMatch("/recipes/*")?.params["*"];
  const isCooking = cookingStep !== undefined;

  return {
    step: cookingStep ?? null,
    open: (recipe, step) => {
      if (currentRecipe === undefined || !isSamePath(recipe, currentRecipe)) {
        goTo(recipeAddress(recipe), { cookingStep: step }, { replace: false });
        return;
      }
      // The address stays as it is. In another spelling, the page would load the recipe again.
      goTo(location, { pageKey, cookingStep: step, canGoBack: !isCooking || canGoBack }, { replace: isCooking });
    },
    close: () => leave(location, { pageKey }),
  };
}

interface SearchNavigation {
  /** The text in the address. Empty on other pages than the search page. */
  query: string;
  isSearchPage: boolean;
  /** Opens the search page, or changes its text without a new entry in the browser's history. */
  search: (query: string) => void;
  /** Returns to the page on which the search began, or else to the home page. */
  leave: () => void;
}

export function useSearchNavigation(): SearchNavigation {
  const { pageKey, canGoBack, goTo, leave } = useEntry();
  const isSearchPage = useMatch("/search") !== null;
  const [parameters] = useSearchParams();

  return {
    query: isSearchPage ? (parameters.get("q") ?? "") : "",
    isSearchPage,
    search: (query) => {
      const state = isSearchPage ? { pageKey, canGoBack } : { canGoBack: true };
      goTo(searchAddress(query), state, { replace: isSearchPage });
    },
    leave: () => leave("/", {}),
  };
}

/** File systems and authors may write the same accented letter in different ways. The server treats them as equal. */
function isSamePath(a: string, b: string): boolean {
  return a.normalize("NFC") === b.normalize("NFC");
}
