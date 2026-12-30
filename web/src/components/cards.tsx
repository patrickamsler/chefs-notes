import type { ReactNode } from "react";
import { Link } from "react-router";
import type { FolderCard as FolderCardData, RecipeCard as RecipeCardData } from "server";
import { folderAddress, photoAddress, recipeAddress } from "../addresses.ts";
import { formatCount } from "../format.ts";
import { Icon } from "./icon.tsx";
import "./cards.scss";

const TAGS_ON_CARD = 3;

export function FolderCard({ folder }: { folder: FolderCardData }) {
  return (
    <Card address={folderAddress(folder.path)} photo={folder.photo} icon="folder" title={folder.name}>
      <span className="recipe-card__count">{formatCount(folder.recipeCount, "recipe")}</span>
    </Card>
  );
}

export function RecipeCard({ recipe }: { recipe: RecipeCardData }) {
  const address = recipeAddress(recipe.path);
  if (recipe.faulty) {
    return (
      <Card address={address} photo={null} icon="draft" title={recipe.title}>
        <span className="recipe-card__footer">
          <span className="recipe-card__meta">
            <span className="tag tag--error">
              <Icon name="error" />
              Can’t be shown
            </span>
          </span>
        </span>
      </Card>
    );
  }

  const { title, description, tags, servings, photo } = recipe;
  return (
    <Card address={address} photo={photo} icon="restaurant" title={title}>
      {description !== null && <span className="recipe-card__description">{description}</span>}
      <span className="recipe-card__footer">
        <span className="recipe-card__meta">
          {tags.length > 0 && (
            <span className="tag-list">
              {tags.slice(0, TAGS_ON_CARD).map((tag) => (
                <span key={tag} className="tag">
                  {tag}
                </span>
              ))}
              {tags.length > TAGS_ON_CARD && <span className="tag-list__more">+{tags.length - TAGS_ON_CARD}</span>}
            </span>
          )}
          {servings !== null && (
            <span
              role="img"
              aria-label={`Serves ${servings}`}
              title={`Serves ${servings}`}
              className="recipe-card__servings"
            >
              <Icon name="group" />
              {servings}
            </span>
          )}
        </span>
      </span>
    </Card>
  );
}

interface CardProps {
  address: string;
  photo: string | null;
  /** Shown without a photo. */
  icon: string;
  title: string;
  children: ReactNode;
}

function Card({ address, photo, icon, title, children }: CardProps) {
  return (
    <Link to={address} className="card recipe-card">
      <span className="recipe-card__media">
        {photo === null ? <Icon name={icon} /> : <img src={photoAddress(photo)} alt="" loading="lazy" />}
      </span>
      <span className="recipe-card__body">
        <span className="recipe-card__title">{title}</span>
        {children}
      </span>
    </Link>
  );
}
