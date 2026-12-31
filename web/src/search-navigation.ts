import { useMatch, useNavigate, useSearchParams } from "react-router";
import { searchAddress } from "./addresses.ts";
import { type HistoryState, useHistoryState } from "./history-state.ts";

export interface SearchNavigation {
  /** The text in the address. Empty on other pages than the search page. */
  query: string;
  isSearchPage: boolean;
  /** Opens the search page, or changes its text without a new entry in the browser's history. */
  search: (query: string) => void;
  /** Returns to the page on which the search began, or else to the home page. */
  leave: () => void;
}

export function useSearchNavigation(): SearchNavigation {
  const navigate = useNavigate();
  const { pageKey, search } = useHistoryState();
  const isSearchPage = useMatch("/search") !== null;
  const [parameters] = useSearchParams();

  return {
    query: isSearchPage ? (parameters.get("q") ?? "") : "",
    isSearchPage,
    search: (query) => {
      const state: HistoryState = isSearchPage
        ? { pageKey, ...(search && { search }) }
        : { search: { fromPage: true } };
      void navigate(searchAddress(query), { state, replace: isSearchPage });
    },
    leave: () => void (search?.fromPage ? navigate(-1) : navigate("/")),
  };
}
