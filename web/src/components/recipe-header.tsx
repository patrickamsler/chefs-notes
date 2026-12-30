import type { Recipe, RecipeTime, Source } from "server";
import { photoAddress } from "../addresses.ts";
import { formatDuration } from "../format.ts";
import { Icon } from "./icon.tsx";
import "./recipe-header.scss";

export function RecipeHeader({ recipe }: { recipe: Recipe }) {
  const { title, description, tags, source, photo } = recipe;
  const time = describeTime(recipe.time);
  return (
    <div className="recipe-header">
      <div className="recipe-header__text">
        {tags.length > 0 && (
          <div className="tag-list tag-list--wrap">
            {tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        )}
        <h1 className="recipe-header__title">{title}</h1>
        {description !== null && <p className="recipe-header__description">{description}</p>}
        {(time !== "" || source) && (
          <div className="recipe-header__facts">
            {time !== "" && (
              <span className="recipe-header__fact">
                <Icon name="schedule" />
                {time}
              </span>
            )}
            {source && <SourceFact source={source} />}
          </div>
        )}
      </div>
      {photo !== null && (
        <div className="recipe-header__photo">
          <img src={photoAddress(photo)} alt={title} loading="lazy" />
        </div>
      )}
    </div>
  );
}

function SourceFact({ source: { text, url } }: { source: Source }) {
  if (url === null) {
    return (
      <span className="recipe-header__fact">
        <Icon name="menu_book" />
        <span>{text}</span>
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="recipe-header__source">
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
