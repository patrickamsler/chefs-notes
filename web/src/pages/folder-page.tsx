import type { FolderResponse } from "server";
import { folderAddress, folderApiAddress, parentPath, pathName } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { FolderCard, RecipeCard } from "../components/cards.tsx";
import { EmptyState } from "../components/empty-state.tsx";
import { PageLayout } from "../components/layout.tsx";
import { formatCount } from "../format.ts";
import { ApiPage } from "./api-page.tsx";
import styles from "./folder-page.module.scss";

/** The page of a folder, or home for the recipe directory itself. */
export function FolderPage({ path }: { path: string }) {
  const isHome = path === "";
  const back = isHome ? undefined : folderAddress(parentPath(path));
  return (
    <ApiPage<FolderResponse> address={folderApiAddress(path)} back={back}>
      {(folder) => (
        <PageLayout back={back} title={isHome ? undefined : pathName(path)}>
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
      <div className={styles.pageHeading}>
        {path !== "" && <Breadcrumb folder={path} page="folder" />}
        <h1 className={styles.title}>{pathName(path) || "Recipes"}</h1>
        <p aria-live="polite" className={styles.count}>
          {counts.filter(Boolean).join(", ")}
        </p>
      </div>
      {recipeCount === 0 ? (
        <EmptyState
          icon="folder_open"
          title="This folder is empty"
          text={`Put a .cook file in ${directory} and it shows up here.`}
        />
      ) : (
        <div className={styles.cardGrid}>
          {folders.map((folder) => (
            <FolderCard key={folder.path} folder={folder} />
          ))}
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.path} recipe={recipe} />
          ))}
        </div>
      )}
    </>
  );
}
