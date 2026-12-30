import { Fragment } from "react";
import type { Cookware, Ingredient, Recipe } from "server";
import { formatAmount, formatCount } from "../format.ts";
import "./ingredient-list.scss";

export function IngredientList({ recipe }: { recipe: Recipe }) {
  const { servings, ingredients, cookware } = recipe;
  return (
    <aside aria-label="Ingredients" className="card ingredients">
      <div className="ingredients__header">
        <h2 className="ingredients__title">Ingredients</h2>
      </div>
      <div className="ingredients__written">
        <span>
          {servings === null ? "No servings given in the recipe" : `Written for ${formatCount(servings, "serving")}`}
        </span>
      </div>
      {ingredients.map((group, index) => (
        <Fragment key={index}>
          {group.section !== null && <h3 className="ingredients__section">{group.section}</h3>}
          {group.ingredients.map((ingredient, index) => (
            <IngredientRow key={index} ingredient={ingredient} />
          ))}
        </Fragment>
      ))}
      {cookware.length > 0 && (
        <div className="ingredients__cookware">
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
    <div className="ingredient">
      <span>
        {name}
        {details.length > 0 && <span className="ingredient__prep">, {details.join(", ")}</span>}
      </span>
      <span className="ingredient__amount">
        {amount && formatAmount(amount)}
        {amount?.fixed && <span className="ingredient__fixed">fixed</span>}
      </span>
    </div>
  );
}

function describeCookware({ name, amount, optional }: Cookware): string {
  const details = [amount && formatAmount(amount), optional && "optional"].filter(Boolean);
  return details.length === 0 ? name : `${name} (${details.join(", ")})`;
}
