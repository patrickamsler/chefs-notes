import { Link } from "react-router";
import { useTheme } from "../../browser/theme.ts";
import { useIsDesktop } from "../../browser/use-media-query.ts";
import { Icon } from "../shared/icon.tsx";
import { SearchField } from "./search-field.tsx";
import styles from "./app-bar.module.scss";

interface AppBarProps {
  back?: string | undefined;
  /** Whether it has a search field on desktop. */
  hasSearch: boolean;
}

export function AppBar({ back, hasSearch }: AppBarProps) {
  const isDesktop = useIsDesktop();
  const { theme, choose } = useTheme();
  const otherTheme = theme === "dark" ? "light" : "dark";

  return (
    <header className={styles.appBar}>
      {back !== undefined && !isDesktop ? (
        <Link to={back} aria-label="Back" className={`icon-button ${styles.back}`}>
          <Icon name="arrow_back" />
        </Link>
      ) : (
        <Link to="/" aria-label="Chef’s Notes, all recipes" className={styles.home}>
          <span className={styles.logo}>
            <Icon name="menu_book" />
          </span>
          <span className={styles.name}>Chef’s Notes</span>
        </Link>
      )}
      <div className={styles.spacer} />
      {hasSearch && isDesktop && <SearchField bar />}
      <button
        type="button"
        aria-label={`Use ${otherTheme} colours`}
        className="icon-button"
        onClick={() => choose(otherTheme)}
      >
        <Icon name={`${otherTheme}_mode`} />
      </button>
    </header>
  );
}

interface CookingBarProps {
  title: string;
  servings: string;
  close: () => void;
}

/** Replaces the normal bar in cooking mode. */
export function CookingBar({ title, servings, close }: CookingBarProps) {
  return (
    <header className={`${styles.appBar} ${styles.cooking}`}>
      <button type="button" aria-label="Exit cooking mode" className={`icon-button ${styles.close}`} onClick={close}>
        <Icon name="close" />
      </button>
      <div className={styles.recipe}>
        <span className={styles.recipeTitle}>{title}</span>
        <span className={styles.recipeServings}>{servings}</span>
      </div>
    </header>
  );
}
