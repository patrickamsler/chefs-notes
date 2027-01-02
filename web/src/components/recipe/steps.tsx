import { Fragment } from "react";
import { Link } from "react-router";
import type { Note as NoteBlock, NoteRun, Step as StepBlock, StepItem } from "server";
import { photoAddress, recipeAddress } from "../../browser/addresses.ts";
import { formatAmount } from "../../model/format.ts";
import type { ScaledRecipe } from "../../model/scaled-recipe.ts";
import { getTimerDuration } from "../../model/timers.ts";
import { Icon } from "../shared/icon.tsx";
import { TimerButton } from "./timer-button.tsx";
import styles from "./steps.module.scss";

export function Steps({ recipe }: { recipe: ScaledRecipe }) {
  return (
    <div className={styles.steps}>
      {recipe.sections.map(({ name, blocks }, index) => (
        <section key={index} className={styles.stepSection}>
          {name !== null && <h2 className={styles.title}>{name}</h2>}
          {blocks.map((block, index) =>
            block.type === "step" ? <Step key={index} step={block} /> : <Note key={index} note={block} />,
          )}
        </section>
      ))}
    </div>
  );
}

function Step({ step: { number, items, photo } }: { step: StepBlock }) {
  const ingredients = items.filter((item) => item.type === "ingredient");
  return (
    <div className={styles.step}>
      <span className={styles.number}>{number}</span>
      <div className={styles.content}>
        <p className={styles.text}>
          <StepText items={items} />
        </p>
        {ingredients.length > 0 && (
          <div className={styles.ingredients}>
            {ingredients.map(({ name, amount }, index) => (
              <span key={index}>
                {name} <b>{amount && formatAmount(amount)}</b>
              </span>
            ))}
          </div>
        )}
        {photo !== null && <StepPhoto photo={photo} />}
      </div>
    </div>
  );
}

export function StepPhoto({ photo }: { photo: string }) {
  return (
    <div className={styles.photo}>
      <img src={photoAddress(photo)} alt="Photo for this step" loading="lazy" />
    </div>
  );
}

interface StepTextProps {
  items: StepItem[];
  /** Only for cooking mode, where times start a timer and other recipes aren't linked. Takes milliseconds. */
  startTimer?: (duration: number) => void;
}

export function StepText({ items, startTimer }: StepTextProps) {
  return items.map((item, index) => <Item key={index} item={item} startTimer={startTimer} />);
}

function Item({ item, startTimer }: { item: StepItem; startTimer: StepTextProps["startTimer"] }) {
  switch (item.type) {
    case "text":
      return <TextWithBreaks text={item.value} />;
    case "cookware":
      return item.name;
    case "timer": {
      const time = item.amount ? formatAmount(item.amount) : item.name;
      const duration = getTimerDuration(item.amount);
      if (startTimer && time !== null && duration !== null) {
        return <TimerButton time={time} start={() => startTimer(duration)} />;
      }
      return (
        <span className={styles.duration}>
          <Icon name="timer" />
          {time}
        </span>
      );
    }
    case "ingredient":
      if (startTimer) return <span className={`${styles.ingredientMention} ${styles.light}`}>{item.name}</span>;
      if (item.recipe === null) return <span className={styles.ingredientMention}>{item.name}</span>;
      return (
        <Link to={recipeAddress(item.recipe)} className={`${styles.ingredientMention} ${styles.link}`}>
          {item.name}
        </Link>
      );
  }
}

interface NoteProps {
  note: NoteBlock;
  /** For cooking mode. */
  large?: boolean;
}

export function Note({ note, large = false }: NoteProps) {
  return (
    <div role="note" className={large ? `${styles.note} ${styles.large}` : styles.note}>
      <Icon name="sticky_note_2" />
      <span>
        {note.runs.map((run, index) => (
          <Run key={index} run={run} />
        ))}
      </span>
    </div>
  );
}

function Run({ run: { value, strong, emphasis, link } }: { run: NoteRun }) {
  let content = <TextWithBreaks text={value} />;
  if (emphasis) content = <em>{content}</em>;
  if (strong) content = <strong>{content}</strong>;
  // The address comes from the file, and one such as "javascript:" would run code.
  if (link === null || !/^(?:https?:\/\/|mailto:)/i.test(link)) return content;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  );
}

function TextWithBreaks({ text }: { text: string }) {
  return text.split("\n").map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));
}
