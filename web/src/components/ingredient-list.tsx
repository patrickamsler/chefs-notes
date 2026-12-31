import { Fragment } from "react";
import type { Cookware, Ingredient, Recipe } from "server";
import { formatAmount, formatCount, formatServings } from "../format.ts";
import type { IconName } from "../icon-names.ts";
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
  const { isMultiplier, value, written, change } = servings;
  return (
    <aside aria-label="Ingredients" className={`card ${styles.ingredients}`}>
      <div className={styles.header}>
        <h2 className={styles.title}>Ingredients</h2>
        <ServingsStepper servings={servings} />
      </div>
      <div className={styles.written}>
        <span>
          {isMultiplier ? "No servings given in the recipe" : `Written for ${formatCount(written, "serving")}`}
        </span>
        {value !== written && (
          <button
            type="button"
            aria-label={`Reset to ${formatServings(written, isMultiplier)}`}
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

function ServingsStepper({ servings }: { servings: Servings }) {
  const { isMultiplier, value, less, more, change } = servings;
  return (
    <div role="group" aria-label={isMultiplier ? "Batch size" : "Servings"} className={styles.stepper}>
      <StepperButton label="Less" icon="remove" target={less} change={change} />
      <span aria-live="polite" className={styles.value}>
        {formatServings(value, isMultiplier)}
      </span>
      <StepperButton label="More" icon="add" target={more} change={change} />
    </div>
  );
}

interface StepperButtonProps {
  label: string;
  icon: IconName;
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

interface IngredientRowProps {
  ingredient: Ingredient;
  /** For cooking mode. */
  large?: boolean;
}

export function IngredientRow({ ingredient, large = false }: IngredientRowProps) {
  const { name, amount, preparation, optional } = ingredient;
  const details = [preparation, optional && "optional"].filter(Boolean);
  return (
    <div className={large ? `${styles.ingredient} ${styles.large}` : styles.ingredient}>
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
