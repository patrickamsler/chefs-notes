import { Fragment } from "react";
import { Link } from "react-router";
import type { IngredientMention, Note as NoteBlock, NoteRun, RecipeSection, Step as StepBlock, StepItem } from "server";
import { photoAddress, recipeAddress } from "../addresses.ts";
import { formatAmount } from "../format.ts";
import { Icon } from "./icon.tsx";
import styles from "./steps.module.scss";

export function Steps({ sections }: { sections: RecipeSection[] }) {
  return (
    <div className={styles.steps}>
      {sections.map(({ name, blocks }, index) => (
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
  const ingredients = items.filter((item): item is IngredientMention => item.type === "ingredient");
  return (
    <div className={styles.step}>
      <span className={styles.number}>{number}</span>
      <div className={styles.content}>
        <p className={styles.text}>
          {items.map((item, index) => (
            <Item key={index} item={item} />
          ))}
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
        {photo !== null && (
          <div className={styles.photo}>
            <img src={photoAddress(photo)} alt="Photo for this step" loading="lazy" />
          </div>
        )}
      </div>
    </div>
  );
}

function Item({ item }: { item: StepItem }) {
  switch (item.type) {
    case "text":
      return <TextWithBreaks text={item.value} />;
    case "cookware":
      return item.name;
    case "timer":
      return (
        <span className={styles.duration}>
          <Icon name="timer" />
          {item.amount ? formatAmount(item.amount) : item.name}
        </span>
      );
    case "ingredient":
      if (item.recipe === null) return <span className={styles.ingredientMention}>{item.name}</span>;
      return (
        <Link to={recipeAddress(item.recipe)} className={`${styles.ingredientMention} ${styles.link}`}>
          {item.name}
        </Link>
      );
  }
}

function Note({ note }: { note: NoteBlock }) {
  return (
    <div role="note" className={styles.note}>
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
