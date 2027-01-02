import { useEffect, useState } from "react";
import { Route, Routes, useParams } from "react-router";
import { PageFrame } from "./components/frame/layout.tsx";
import { usePageKey } from "./browser/page-history.ts";
import { FolderPage } from "./pages/folder-page.tsx";
import { NotFoundPage } from "./pages/not-found-page.tsx";
import { RecipePage } from "./pages/recipe-page.tsx";
import { SearchPage } from "./pages/search-page.tsx";
import { TimersProvider, TimerStore } from "./model/timers.ts";

export function App() {
  const [timers] = useState(() => new TimerStore());
  useEffect(() => timers.run(), [timers]);
  // The key makes every page new, so that it loads its data again.
  return (
    <TimersProvider value={timers}>
      <PageFrame>
        <Routes key={usePageKey()}>
          <Route path="/" element={<FolderPage path="" />} />
          <Route path="/folders/*" element={<FolderRoute />} />
          <Route path="/recipes/*" element={<RecipeRoute />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </PageFrame>
    </TimersProvider>
  );
}

function FolderRoute() {
  return <FolderPage path={useParams()["*"] ?? ""} />;
}

function RecipeRoute() {
  return <RecipePage path={useParams()["*"] ?? ""} />;
}
