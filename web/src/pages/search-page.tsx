import type { SearchResponse } from "server";
import { searchApiAddress } from "../browser/addresses.ts";
import { CardGrid, SearchResultCard } from "../components/shared/cards.tsx";
import { EmptyState } from "../components/shared/empty-state.tsx";
import { PageHeading } from "../components/shared/page-heading.tsx";
import { formatCount } from "../model/format.ts";
import { useSearchNavigation } from "../browser/page-history.ts";
import { ApiPage } from "./api-page.tsx";

const SCOPE = "Search looks at titles, descriptions, tags and ingredients in all folders.";

export function SearchPage() {
  const { query: typed, leave } = useSearchNavigation();
  return (
    <ApiPage<SearchResponse> address={searchApiAddress(typed.trim())} search="everywhere" title={() => "Search"}>
      {/* Until the response to a changed text arrives, the page shows the results of the text before. */}
      {({ query, recipes }) => (
        <>
          <PageHeading
            title="Search"
            count={query === "" ? undefined : `${formatCount(recipes.length, "recipe")} in all folders`}
          />
          {query === "" && <EmptyState icon="search" title="What would you like to cook?" text={SCOPE} />}
          {query !== "" && recipes.length === 0 && (
            <EmptyState icon="search_off" title={`No recipes match “${query}”`} text={SCOPE}>
              <button type="button" className="button button--tonal" onClick={leave}>
                Clear search
              </button>
            </EmptyState>
          )}
          {recipes.length > 0 && (
            <CardGrid>
              {recipes.map((result) => (
                <SearchResultCard key={result.path} result={result} />
              ))}
            </CardGrid>
          )}
        </>
      )}
    </ApiPage>
  );
}
