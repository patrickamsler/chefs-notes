import type { RecipeResponse } from "server";
import { folderAddress, parentPath, recipeApiAddress } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { FileError } from "../components/file-error.tsx";
import { IngredientList } from "../components/ingredient-list.tsx";
import { RecipeHeader } from "../components/recipe-header.tsx";
import { Steps } from "../components/steps.tsx";
import { ApiPage } from "./api-page.tsx";
import styles from "./recipe-page.module.scss";

export function RecipePage({ path }: { path: string }) {
  const folder = parentPath(path);
  return (
    <ApiPage<RecipeResponse>
      address={recipeApiAddress(path)}
      back={folderAddress(folder)}
      getTitle={(recipe) => recipe.title}
    >
      {(recipe) => (
        <>
          <Breadcrumb folder={folder} page="recipe" />
          {recipe.faulty ? (
            <FileError recipe={recipe} />
          ) : (
            <>
              <RecipeHeader recipe={recipe} />
              <div className={styles.recipeLayout}>
                <IngredientList recipe={recipe} />
                <Steps sections={recipe.sections} />
              </div>
            </>
          )}
        </>
      )}
    </ApiPage>
  );
}
