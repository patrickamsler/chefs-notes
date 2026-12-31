import type { ReactNode } from "react";
import { EmptyState } from "../components/empty-state.tsx";
import { Layout } from "../components/layout.tsx";
import { useApi } from "../use-api.ts";
import { NotFoundPage } from "./not-found-page.tsx";
import styles from "./api-page.module.scss";

interface ApiPageProps<T> {
  /** The API address of the page's data. */
  address: string;
  back?: string | undefined;
  getTitle: (data: T) => string | undefined;
  children: (data: T) => ReactNode;
}

/** A page that shows data from the API, or why there is none. */
export function ApiPage<T>({ address, back, getTitle, children }: ApiPageProps<T>) {
  const { result, reload } = useApi<T>(address);
  const tryAgain = (
    <button type="button" className="button button--filled button--medium" onClick={reload}>
      Try again
    </button>
  );

  switch (result.status) {
    case "loading":
      return <Layout back={back} />;
    case "ok":
      return (
        <Layout back={back} title={getTitle(result.data)}>
          <div className={styles.page}>{children(result.data)}</div>
        </Layout>
      );
    case "not-found":
      return <NotFoundPage />;
    case "unreadable":
      return (
        <Layout>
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
        <Layout back={back}>
          <EmptyState
            wholePage
            icon="error"
            title="Something went wrong"
            text="The server can’t be reached or had an error. Check that it is running."
          >
            {tryAgain}
          </EmptyState>
        </Layout>
      );
  }
}
