import type { FolderResponse } from "server";
import { folderAddress, folderApiAddress, parentPath, pathName } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { CardGrid, FolderCard, RecipeCard } from "../components/cards.tsx";
import { EmptyState } from "../components/empty-state.tsx";
import { PageLayout } from "../components/layout.tsx";
import { PageHeading } from "../components/page-heading.tsx";
import { formatCount } from "../format.ts";
import { ApiPage } from "./api-page.tsx";

/** The page of a folder, or home for the recipe directory itself. */
export function FolderPage({ path }: { path: string }) {
  const isHome = path === "";
  const back = isHome ? undefined : folderAddress(parentPath(path));
  return (
    <ApiPage<FolderResponse> address={folderApiAddress(path)} back={back} mobileSearch>
      {(folder) => (
        <PageLayout back={back} title={isHome ? undefined : pathName(path)} mobileSearch>
          <FolderContent folder={folder} />
        </PageLayout>
      )}
    </ApiPage>
  );
}

function FolderContent({ folder: { path, directory, folders, recipes, recipeCount } }: { folder: FolderResponse }) {
  const counts = [folders.length > 0 && formatCount(folders.length, "folder"), formatCount(recipeCount, "recipe")];
  return (
    <>
      <PageHeading title={pathName(path) || "Recipes"} count={counts.filter(Boolean).join(", ")}>
        {path !== "" && <Breadcrumb folder={path} page="folder" />}
      </PageHeading>
      {recipeCount === 0 ? (
        <EmptyState
          icon="folder_open"
          title="This folder is empty"
          text={`Put a .cook file in ${directory} and it shows up here.`}
        />
      ) : (
        <CardGrid>
          {folders.map((folder) => (
            <FolderCard key={folder.path} folder={folder} />
          ))}
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.path} recipe={recipe} />
          ))}
        </CardGrid>
      )}
    </>
  );
}
