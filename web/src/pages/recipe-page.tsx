import type { Recipe, RecipeResponse } from "server";
import { folderAddress, parentPath, recipeApiAddress } from "../browser/addresses.ts";
import { Breadcrumb } from "../components/shared/breadcrumb.tsx";
import { CookingMode } from "../components/recipe/cooking-mode.tsx";
import { FileError } from "../components/recipe/file-error.tsx";
import { Icon } from "../components/shared/icon.tsx";
import { IngredientList } from "../components/recipe/ingredient-list.tsx";
import { RecipeHeader } from "../components/recipe/recipe-header.tsx";
import { Steps } from "../components/recipe/steps.tsx";
import { useCookingNavigation } from "../browser/page-history.ts";
import { useScaledRecipe } from "../model/scaled-recipe.ts";
import { ApiPage } from "./api-page.tsx";
import styles from "./recipe-page.module.scss";

export function RecipePage({ path }: { path: string }) {
  return (
    <ApiPage<RecipeResponse>
      address={recipeApiAddress(path)}
      back={folderAddress(parentPath(path))}
      title={(recipe) => recipe.title}
    >
      {(recipe) =>
        recipe.faulty ? (
          <>
            <RecipeBreadcrumb recipe={recipe} />
            <FileError recipe={recipe} />
          </>
        ) : (
          <ReadableRecipe recipe={recipe} />
        )
      }
    </ApiPage>
  );
}

function RecipeBreadcrumb({ recipe }: { recipe: RecipeResponse }) {
  return <Breadcrumb folder={parentPath(recipe.path)} page="recipe" />;
}

/** The recipe page or its cooking mode, which share the servings. */
function ReadableRecipe({ recipe }: { recipe: Recipe }) {
  const scaled = useScaledRecipe(recipe);
  const { step, open } = useCookingNavigation();
  const canCook = scaled.steps.length > 0;

  if (step !== null && canCook) return <CookingMode recipe={scaled} step={step} />;
  const startCooking = canCook && (
    <button type="button" className="button button--filled button--large" onClick={() => open(recipe.path, 1)}>
      <Icon name="skillet" />
      Start cooking
    </button>
  );
  return (
    <>
      <RecipeBreadcrumb recipe={recipe} />
      <RecipeHeader recipe={recipe} action={startCooking} />
      <div className={styles.recipeLayout}>
        <IngredientList recipe={scaled} />
        <Steps recipe={scaled} />
      </div>
    </>
  );
}
