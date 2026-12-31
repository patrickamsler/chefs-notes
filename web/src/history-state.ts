import { useLocation } from "react-router";

/** What the browser's history keeps for an entry besides its address. It survives a reload. */
export interface HistoryState {
  /** Entries with the same key are one page, which keeps its data. */
  pageKey?: string;
  cooking?: {
    /** Counted in the whole recipe, from 1. */
    step: number;
    /** Whether the recipe page is the entry before this one. */
    fromRecipePage: boolean;
  };
  search?: {
    /** Whether the page on which the search began is the entry before this one. */
    fromPage: boolean;
  };
}

export function useHistoryState() {
  const location = useLocation();
  const { pageKey = location.key, cooking, search } = (location.state ?? {}) as HistoryState;
  return { pageKey, cooking, search };
}

/** Changes with every navigation, except between a recipe page and its cooking mode, and while typing a search. */
export function usePageKey(): string {
  return useHistoryState().pageKey;
}
