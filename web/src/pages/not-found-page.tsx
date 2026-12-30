import { Link } from "react-router";
import { EmptyState } from "../components/empty-state.tsx";
import { Layout } from "../components/layout.tsx";

export function NotFoundPage() {
  return (
    <Layout back="/" title="Page not found">
      <EmptyState
        wholePage
        icon="search_off"
        title="Page not found"
        text="There is no folder or recipe at this address. It may have been renamed, moved or deleted."
      >
        <Link to="/" className="button button--filled button--medium">
          All recipes
        </Link>
      </EmptyState>
    </Layout>
  );
}
