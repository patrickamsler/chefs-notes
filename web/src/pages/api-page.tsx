import type { ReactNode } from "react";
import { EmptyState } from "../components/shared/empty-state.tsx";
import { Page, type PageProps } from "../components/frame/layout.tsx";
import { useApi } from "../browser/use-api.ts";
import { NotFoundPage } from "./not-found-page.tsx";

interface ApiPageProps<T> extends Pick<PageProps, "back" | "search"> {
  /** The API address of the page's data. */
  address: string;
  /** Shown in the browser tab, once the data is there. */
  title?: (data: T) => string | undefined;
  children: (data: T) => ReactNode;
}

/** A page that shows data from the API, or why there is none. */
export function ApiPage<T>({ address, title, children, ...frame }: ApiPageProps<T>) {
  const { result, reload } = useApi<T>(address);
  const tryAgain = (
    <button type="button" className="button button--filled button--medium" onClick={reload}>
      Try again
    </button>
  );

  if (result.status === "not-found") return <NotFoundPage />;
  if (result.status === "unreadable") {
    return (
      <Page search="nowhere" fullWidth>
        <EmptyState
          wholePage
          icon="folder_off"
          title="Can’t read the recipe folder"
          text={`The app is set to use ${result.directory}, but that folder doesn’t exist or can’t be opened. Check the path and its permissions on the server.`}
        >
          {tryAgain}
        </EmptyState>
      </Page>
    );
  }
  return (
    <Page {...frame} title={result.status === "ok" ? title?.(result.data) : undefined}>
      {result.status === "ok" && children(result.data)}
      {result.status === "failed" && (
        <EmptyState
          wholePage
          icon="error"
          title="Something went wrong"
          text="The server can’t be reached or had an error. Check that it is running."
        >
          {tryAgain}
        </EmptyState>
      )}
    </Page>
  );
}
