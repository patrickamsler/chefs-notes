import { Fragment } from "react";
import type { Cookware, Ingredient, Recipe } from "server";
import { formatAmount, formatCount } from "../format.ts";
import styles from "./ingredient-list.module.scss";

export function IngredientList({ recipe }: { recipe: Recipe }) {
  const { servings, ingredients, cookware } = recipe;
  return (
    <aside aria-label="Ingredients" className={`card ${styles.ingredients}`}>
      <div className={styles.header}>
        <h2 className={styles.title}>Ingredients</h2>
      </div>
      <div className={styles.written}>
        <span>
          {servings === null ? "No servings given in the recipe" : `Written for ${formatCount(servings, "serving")}`}
        </span>
      </div>
      {ingredients.map((group, index) => (
        <Fragment key={index}>
          {group.section !== null && <h3 className={styles.section}>{group.section}</h3>}
          {group.ingredients.map((ingredient, index) => (
            <IngredientRow key={index} ingredient={ingredient} />
          ))}
        </Fragment>
      ))}
      {cookware.length > 0 && (
        <div className={styles.cookware}>
          <h3>Cookware</h3>
          <p>{cookware.map(describeCookware).join(", ")}</p>
        </div>
      )}
    </aside>
  );
}

function IngredientRow({ ingredient }: { ingredient: Ingredient }) {
  const { name, amount, preparation, optional } = ingredient;
  const details = [preparation, optional && "optional"].filter(Boolean);
  return (
    <div className={styles.ingredient}>
      <span>
        {name}
        {details.length > 0 && <span className={styles.prep}>, {details.join(", ")}</span>}
      </span>
      <span className={styles.amount}>
        {amount && formatAmount(amount)}
        {amount?.fixed && <span className={styles.fixed}>fixed</span>}
      </span>
    </div>
  );
}

function describeCookware({ name, amount, optional }: Cookware): string {
  const details = [amount && formatAmount(amount), optional && "optional"].filter(Boolean);
  return details.length === 0 ? name : `${name} (${details.join(", ")})`;
}
