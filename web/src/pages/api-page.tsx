import type { ReactNode } from "react";
import { EmptyState } from "../components/empty-state.tsx";
import { Layout, PageLayout } from "../components/layout.tsx";
import { useApi } from "../use-api.ts";
import { NotFoundPage } from "./not-found-page.tsx";

interface ApiPageProps<T> {
  /** The API address of the page's data. */
  address: string;
  back?: string | undefined;
  /** Whether the page starts with a search field on mobile. */
  mobileSearch?: boolean;
  /** Shows the data in a `PageLayout`. While that stays the outermost element, the search field keeps its focus. */
  children: (data: T) => ReactNode;
}

/** A page that shows data from the API, or why there is none. */
export function ApiPage<T>({ address, back, mobileSearch = false, children }: ApiPageProps<T>) {
  const { result, reload } = useApi<T>(address);
  const tryAgain = (
    <button type="button" className="button button--filled button--medium" onClick={reload}>
      Try again
    </button>
  );

  switch (result.status) {
    case "loading":
      return <PageLayout back={back} mobileSearch={mobileSearch} />;
    case "ok":
      return children(result.data);
    case "not-found":
      return <NotFoundPage />;
    case "unreadable":
      return (
        <Layout hasSearch={false}>
          <EmptyState
            wholePage
            icon="folder_off"
            title="Can’t read the recipe folder"
            text={`The app is set to use ${result.directory}, but that folder doesn’t exist or can’t be opened. Check the path and its permissions on the server.`}
          >
            {tryAgain}
          </EmptyState>
        </Layout>
      );
    case "failed":
      return (
        <PageLayout back={back} mobileSearch={mobileSearch}>
          <EmptyState
            wholePage
            icon="error"
            title="Something went wrong"
            text="The server can’t be reached or had an error. Check that it is running."
          >
            {tryAgain}
          </EmptyState>
        </PageLayout>
      );
  }
}
