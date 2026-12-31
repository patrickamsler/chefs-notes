import { Fragment } from "react";
import type { Cookware, Ingredient, Recipe } from "server";
import { formatAmount, formatCount } from "../format.ts";
import type { Servings } from "../servings.ts";
import { Icon } from "./icon.tsx";
import styles from "./ingredient-list.module.scss";

interface IngredientListProps {
  /** With its amounts already scaled to `servings`. */
  recipe: Recipe;
  servings: Servings;
}

export function IngredientList({ recipe, servings }: IngredientListProps) {
  const { ingredients, cookware } = recipe;
  const { value, written, change } = servings;
  const hasServings = recipe.servings !== null;
  return (
    <aside aria-label="Ingredients" className={`card ${styles.ingredients}`}>
      <div className={styles.header}>
        <h2 className={styles.title}>Ingredients</h2>
        <ServingsStepper servings={servings} hasServings={hasServings} />
      </div>
      <div className={styles.written}>
        <span>
          {hasServings ? `Written for ${formatCount(written, "serving")}` : "No servings given in the recipe"}
        </span>
        {value !== written && (
          <button
            type="button"
            aria-label={`Reset to ${formatServings(written, hasServings)}`}
            className={styles.reset}
            onClick={() => change(written)}
          >
            Reset
          </button>
        )}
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

function ServingsStepper({ servings, hasServings }: { servings: Servings; hasServings: boolean }) {
  const { value, less, more, change } = servings;
  return (
    <div role="group" aria-label={hasServings ? "Servings" : "Batch size"} className={styles.stepper}>
      <StepperButton label="Less" icon="remove" target={less} change={change} />
      <span aria-live="polite" className={styles.value}>
        {formatServings(value, hasServings)}
      </span>
      <StepperButton label="More" icon="add" target={more} change={change} />
    </div>
  );
}

interface StepperButtonProps {
  label: string;
  icon: string;
  /** The servings the button leads to. Null disables it. */
  target: number | null;
  change: (value: number) => void;
}

function StepperButton({ label, icon, target, change }: StepperButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`icon-button ${styles.button}`}
      disabled={target === null}
      onClick={() => target !== null && change(target)}
    >
      <Icon name={icon} />
    </button>
  );
}

/** "4 servings", or "×2" for a recipe that gives no servings */
function formatServings(value: number, hasServings: boolean): string {
  return hasServings ? formatCount(value, "serving") : `×${value}`;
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
