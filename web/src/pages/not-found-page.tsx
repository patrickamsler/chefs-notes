import { Link } from "react-router";
import { EmptyState } from "../components/shared/empty-state.tsx";
import { Page } from "../components/frame/layout.tsx";

export function NotFoundPage() {
  return (
    <Page back="/" title="Page not found" fullWidth>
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
    </Page>
  );
}
