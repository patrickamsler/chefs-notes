import type { ReactNode } from "react";
import { Link } from "react-router";
import type { FolderCard as FolderCardData, RecipeCard as RecipeCardData, SearchMatch, SearchResult } from "server";
import { folderAddress, parentPath, pathName, photoAddress, recipeAddress } from "../../browser/addresses.ts";
import { formatCount } from "../../model/format.ts";
import type { IconName } from "./icon-names.ts";
import { Icon } from "./icon.tsx";
import styles from "./cards.module.scss";

const TAGS_ON_CARD = 3;

/** All cards in it have the same height. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <div className={styles.cardGrid}>{children}</div>;
}

export function FolderCard({ folder }: { folder: FolderCardData }) {
  return (
    <Card address={folderAddress(folder.path)} photo={folder.photo} icon="folder" title={folder.name}>
      <span className={styles.count}>{formatCount(folder.recipeCount, "recipe")}</span>
    </Card>
  );
}

export function RecipeCard({ recipe }: { recipe: RecipeCardData }) {
  return <AnyRecipeCard recipe={recipe} />;
}

/** The card of a recipe with what matched the search, and its folder. */
export function SearchResultCard({ result }: { result: SearchResult }) {
  return <AnyRecipeCard recipe={result} match={result.match} />;
}

function AnyRecipeCard({ recipe, match }: { recipe: RecipeCardData; match?: SearchMatch }) {
  const { path, faulty, title, description, tags, servings, photo } = recipe;
  const folder = match && <FolderName path={parentPath(path)} />;
  const address = recipeAddress(path);
  if (faulty) {
    return (
      <Card address={address} photo={null} icon="draft" title={title}>
        <span className={styles.footer}>
          {folder}
          <span className={styles.meta}>
            <span className="tag tag--error">
              <Icon name="error" />
              Can’t be shown
            </span>
          </span>
        </span>
      </Card>
    );
  }

  return (
    <Card address={address} photo={photo} icon="restaurant" title={title}>
      {description !== null && <span className={styles.description}>{description}</span>}
      {match && match.ingredient !== null && (
        <span className={styles.match}>
          Ingredient: <strong>{match.ingredient}</strong>
        </span>
      )}
      <span className={styles.footer}>
        {folder}
        <span className={styles.meta}>
          {tags.length > 0 && <Tags tags={tags} matching={match?.tags ?? []} />}
          {servings !== null && (
            <span role="img" aria-label={`Serves ${servings}`} title={`Serves ${servings}`} className={styles.servings}>
              <Icon name="group" />
              {servings}
            </span>
          )}
        </span>
      </span>
    </Card>
  );
}

/** Nothing for a recipe that is in no folder. */
function FolderName({ path }: { path: string }) {
  if (path === "") return null;
  return (
    <span className={styles.folder}>
      <Icon name="folder" />
      {pathName(path)}
    </span>
  );
}

/** Shows matching tags in place of others if there isn't enough room for all. */
function Tags({ tags, matching }: { tags: string[]; matching: string[] }) {
  const isMatch = (tag: string) => matching.includes(tag);
  const preferred = [...tags.filter(isMatch), ...tags.filter((tag) => !isMatch(tag))].slice(0, TAGS_ON_CARD);
  return (
    <span className="tag-list">
      {tags
        .filter((tag) => preferred.includes(tag))
        .map((tag) => (
          <span key={tag} className={isMatch(tag) ? "tag tag--match" : "tag"}>
            {tag}
          </span>
        ))}
      {tags.length > TAGS_ON_CARD && <span className="tag-list__more">+{tags.length - TAGS_ON_CARD}</span>}
    </span>
  );
}

interface CardProps {
  address: string;
  photo: string | null;
  /** Shown without a photo. */
  icon: IconName;
  title: string;
  children: ReactNode;
}

function Card({ address, photo, icon, title, children }: CardProps) {
  return (
    <Link to={address} className={`card ${styles.recipeCard}`}>
      <span className={styles.media}>
        {photo === null ? <Icon name={icon} /> : <img src={photoAddress(photo)} alt="" loading="lazy" />}
      </span>
      <span className={styles.body}>
        <span className={styles.title}>{title}</span>
        {children}
      </span>
    </Link>
  );
}
