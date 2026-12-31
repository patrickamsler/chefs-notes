import type { ReactNode } from "react";
import type { Recipe, RecipeResponse } from "server";
import { folderAddress, parentPath, recipeApiAddress } from "../addresses.ts";
import { Breadcrumb } from "../components/breadcrumb.tsx";
import { CookingMode } from "../components/cooking-mode.tsx";
import { FileError } from "../components/file-error.tsx";
import { Icon } from "../components/icon.tsx";
import { IngredientList } from "../components/ingredient-list.tsx";
import { PageLayout } from "../components/layout.tsx";
import { RecipeHeader } from "../components/recipe-header.tsx";
import { Steps } from "../components/steps.tsx";
import { useCookingNavigation } from "../cooking-navigation.ts";
import { listCookingSteps } from "../cooking-steps.ts";
import { scaleRecipe } from "../scaling.ts";
import { useServings } from "../servings.ts";
import { ApiPage } from "./api-page.tsx";
import styles from "./recipe-page.module.scss";

export function RecipePage({ path }: { path: string }) {
  return (
    <ApiPage<RecipeResponse> address={recipeApiAddress(path)} back={folderAddress(parentPath(path))}>
      {(recipe) =>
        recipe.faulty ? (
          <RecipeLayout recipe={recipe}>
            <FileError recipe={recipe} />
          </RecipeLayout>
        ) : (
          <ReadableRecipe recipe={recipe} />
        )
      }
    </ApiPage>
  );
}

function RecipeLayout({ recipe, children }: { recipe: RecipeResponse; children: ReactNode }) {
  const folder = parentPath(recipe.path);
  return (
    <PageLayout back={folderAddress(folder)} title={recipe.title}>
      <Breadcrumb folder={folder} page="recipe" />
      {children}
    </PageLayout>
  );
}

/** The recipe page or its cooking mode, which share the servings. */
function ReadableRecipe({ recipe }: { recipe: Recipe }) {
  const servings = useServings(recipe);
  const { step, open } = useCookingNavigation();
  const scaled = scaleRecipe(recipe, servings.value / servings.written);
  const steps = listCookingSteps(scaled);

  if (step !== null && steps.length > 0) {
    // The recipe may have fewer steps than when its timer was started.
    return <CookingMode recipe={scaled} servings={servings} steps={steps} current={Math.min(step, steps.length)} />;
  }
  const startCooking = steps.length > 0 && (
    <button type="button" className="button button--filled button--large" onClick={() => open(recipe.path, 1)}>
      <Icon name="skillet" />
      Start cooking
    </button>
  );
  return (
    <RecipeLayout recipe={recipe}>
      <RecipeHeader recipe={recipe} action={startCooking} />
      <div className={styles.recipeLayout}>
        <IngredientList recipe={scaled} servings={servings} />
        <Steps sections={scaled.sections} />
      </div>
    </RecipeLayout>
  );
}
