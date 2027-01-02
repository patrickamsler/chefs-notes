import { useCookingNavigation } from "../../browser/page-history.ts";
import { formatServings } from "../../model/format.ts";
import type { CookingStep, ScaledRecipe, Servings } from "../../model/scaled-recipe.ts";
import { useTimerStore } from "../../model/timers.ts";
import { CookingBar } from "../frame/app-bar.tsx";
import { Icon } from "../shared/icon.tsx";
import { IngredientRow } from "./ingredient-list.tsx";
import { FrameReplacement } from "../frame/layout.tsx";
import { Note, StepPhoto, StepText } from "./steps.tsx";
import { TimerTray } from "../frame/timer-tray.tsx";
import styles from "./cooking-mode.module.scss";

interface CookingModeProps {
  /** With at least one step. */
  recipe: ScaledRecipe;
  /** The step to show, counted in the whole recipe from 1. After the last one, the last one is shown. */
  step: number;
}

export function CookingMode({ recipe, step: requestedStep }: CookingModeProps) {
  const { servings, steps } = recipe;
  // The recipe may have fewer steps than when its timer was started.
  const current = Math.min(requestedStep, steps.length);
  const { open, close } = useCookingNavigation();
  const { step, section, sectionSteps, notes } = steps[current - 1]!;
  const timers = useTimerStore();
  const label = `${section ?? recipe.title}, step ${step.number}`;
  const ingredients = step.items.filter((item) => item.type === "ingredient");

  return (
    <FrameReplacement>
      <CookingBar title={recipe.title} servings={describeServings(servings)} close={close} />
      <CookingProgress steps={steps} current={current} />
      {/* The key makes each step start at the top. */}
      <main key={current} className={styles.cooking}>
        <div className={styles.step}>
          <div className={styles.heading}>
            {section !== null && <h2 className={styles.section}>{section}</h2>}
            <span className={styles.count}>
              Step {step.number} of {sectionSteps}
            </span>
          </div>
          <p className={styles.text}>
            <StepText
              items={step.items}
              startTimer={(duration) => timers.start({ recipe: recipe.path, step: current, label }, duration)}
            />
          </p>
          {step.photo !== null && <StepPhoto photo={step.photo} />}
          {notes.map((note, index) => (
            <Note key={index} note={note} large />
          ))}
        </div>
        {ingredients.length > 0 && (
          <aside className={`card ${styles.ingredients}`}>
            <h2 className={styles.ingredientsTitle}>For this step</h2>
            {ingredients.map((ingredient, index) => (
              <IngredientRow key={index} ingredient={ingredient} large />
            ))}
          </aside>
        )}
      </main>
      <TimerTray cooking />
      <div className={styles.cookingNav}>
        <button
          type="button"
          className="button button--outlined button--xlarge"
          disabled={current === 1}
          onClick={() => open(recipe.path, current - 1)}
        >
          <Icon name="arrow_back" />
          Previous
        </button>
        {current < steps.length ? (
          <button
            type="button"
            className={`button button--filled button--xlarge ${styles.next}`}
            onClick={() => open(recipe.path, current + 1)}
          >
            Next step
            <Icon name="arrow_forward" />
          </button>
        ) : (
          <button type="button" className={`button button--filled button--xlarge ${styles.next}`} onClick={close}>
            Finish
            <Icon name="check" />
          </button>
        )}
      </div>
    </FrameReplacement>
  );
}

/** One segment for each step of the whole recipe, with a wider gap between sections. */
function CookingProgress({ steps, current }: { steps: CookingStep[]; current: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuenow={current}
      aria-valuemax={steps.length}
      aria-label={`Step ${current} of ${steps.length} in the whole recipe`}
      className={styles.cookingProgress}
    >
      {steps.map(({ step }, index) => {
        const isSectionStart = index > 0 && step.number === 1;
        const classes = [styles.segment, index < current && styles.done, isSectionStart && styles.sectionStart];
        return <i key={index} className={classes.filter(Boolean).join(" ")} />;
      })}
    </div>
  );
}

/** "6 servings (written for 4)", or "×2" for a recipe that gives no servings */
function describeServings({ value, written, isMultiplier }: Servings): string {
  const chosen = formatServings(value, isMultiplier);
  return isMultiplier || value === written ? chosen : `${chosen} (written for ${written})`;
}
