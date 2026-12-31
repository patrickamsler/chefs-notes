import type { Recipe, RecipeResponse } from "server";
import { folderAddress, parentPath, recipeApiAddress } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { FileError } from "../components/file-error.tsx";
import { IngredientList } from "../components/ingredient-list.tsx";
import { RecipeHeader } from "../components/recipe-header.tsx";
import { Steps } from "../components/steps.tsx";
import { scaleRecipe } from "../scaling.ts";
import { useServings } from "../servings.ts";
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
          {recipe.faulty ? <FileError recipe={recipe} /> : <ReadableRecipe recipe={recipe} />}
        </>
      )}
    </ApiPage>
  );
}

function ReadableRecipe({ recipe }: { recipe: Recipe }) {
  const servings = useServings(recipe);
  const scaled = scaleRecipe(recipe, servings.value / servings.written);
  return (
    <>
      <RecipeHeader recipe={recipe} />
      <div className={styles.recipeLayout}>
        <IngredientList recipe={scaled} servings={servings} />
        <Steps sections={scaled.sections} />
      </div>
    </>
  );
}
