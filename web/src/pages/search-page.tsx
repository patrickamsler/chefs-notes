import type { SearchResponse } from "server";
import { searchApiAddress } from "../addresses.ts";
import { CardGrid, SearchResultCard } from "../components/cards.tsx";
import { EmptyState } from "../components/empty-state.tsx";
import { PageLayout } from "../components/layout.tsx";
import { PageHeading } from "../components/page-heading.tsx";
import { formatCount } from "../format.ts";
import { useSearchNavigation } from "../search-navigation.ts";
import { ApiPage } from "./api-page.tsx";

const SCOPE = "Search looks at titles, descriptions, tags and ingredients in all folders.";

export function SearchPage() {
  const { query: typed, leave } = useSearchNavigation();
  return (
    <ApiPage<SearchResponse> address={searchApiAddress(typed.trim())} mobileSearch>
      {/* Until the response to a changed text arrives, the page shows the results of the text before. */}
      {({ query, recipes }) => (
        <PageLayout title="Search" mobileSearch>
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
        </PageLayout>
      )}
    </ApiPage>
  );
}
