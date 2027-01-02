import type { ReactNode } from "react";
import type { Recipe, RecipeTime, Source } from "server";
import { photoAddress } from "../../browser/addresses.ts";
import { formatDuration } from "../../model/format.ts";
import { Icon } from "../shared/icon.tsx";
import styles from "./recipe-header.module.scss";

interface RecipeHeaderProps {
  recipe: Recipe;
  /** The button beside the title. */
  action?: ReactNode;
}

export function RecipeHeader({ recipe, action }: RecipeHeaderProps) {
  const { title, description, tags, source, photo } = recipe;
  const time = describeTime(recipe.time);
  return (
    <div className={styles.recipeHeader}>
      <div className={styles.text}>
        {tags.length > 0 && (
          <div className="tag-list tag-list--wrap">
            {tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        )}
        <h1 className={styles.title}>{title}</h1>
        {description !== null && <p className={styles.description}>{description}</p>}
        {(time !== "" || source) && (
          <div className={styles.facts}>
            {time !== "" && (
              <span className={styles.fact}>
                <Icon name="schedule" />
                {time}
              </span>
            )}
            {source && <SourceFact source={source} />}
          </div>
        )}
      </div>
      {action && <div className={styles.action}>{action}</div>}
      {photo !== null && (
        <div className={styles.photo}>
          <img src={photoAddress(photo)} alt={title} loading="lazy" />
        </div>
      )}
    </div>
  );
}

function SourceFact({ source: { text, url } }: { source: Source }) {
  if (url === null) {
    return (
      <span className={styles.fact}>
        <Icon name="menu_book" />
        <span>{text}</span>
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={styles.source}>
      <Icon name="link" />
      <span>{new URL(url).hostname.replace(/^www\./, "")}</span>
    </a>
  );
}

/** "35 min (prep 20 min, cook 15 min)". Empty if no time is known. */
function describeTime({ total, prep, cook }: RecipeTime): string {
  const parts = [
    prep !== null && `prep ${formatDuration(prep)}`,
    cook !== null && `cook ${formatDuration(cook)}`,
  ].filter((part) => part !== false);
  if (total === null) return parts.join(", ");
  return parts.length === 0 ? formatDuration(total) : `${formatDuration(total)} (${parts.join(", ")})`;
}
