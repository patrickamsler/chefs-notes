import { Route, Routes, useLocation, useParams } from "react-router";
import { FolderPage } from "./pages/folder-page.tsx";
import { NotFoundPage } from "./pages/not-found-page.tsx";
import { RecipePage } from "./pages/recipe-page.tsx";

export function App() {
  // The key makes every navigation a new page, which loads its data again and starts at the top.
  const { key } = useLocation();
  return (
    <Routes key={key}>
      <Route path="/" element={<FolderPage path="" />} />
      <Route path="/folders/*" element={<FolderRoute />} />
      <Route path="/recipes/*" element={<RecipeRoute />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function FolderRoute() {
  return <FolderPage path={useParams()["*"] ?? ""} />;
}

function RecipeRoute() {
  return <RecipePage path={useParams()["*"] ?? ""} />;
}
