import type { RecipeResponse } from "server";
import { encodePath, folderAddress, parentPath } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { FileError } from "../components/file-error.tsx";
import { IngredientList } from "../components/ingredient-list.tsx";
import { RecipeHeader } from "../components/recipe-header.tsx";
import { Steps } from "../components/steps.tsx";
import { ApiPage } from "./api-page.tsx";

export function RecipePage({ path }: { path: string }) {
  const folder = parentPath(path);
  return (
    <ApiPage<RecipeResponse>
      address={`/api/recipes/${encodePath(path)}`}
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
              <div className="recipe-layout">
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
