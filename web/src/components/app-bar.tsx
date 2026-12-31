import { Link } from "react-router";
import { useTheme } from "../theme.ts";
import { useMediaQuery } from "../use-media-query.ts";
import { Icon } from "./icon.tsx";
import styles from "./app-bar.module.scss";

export function AppBar({ back }: { back?: string | undefined }) {
  // The breakpoint of styles/_tokens.scss.
  const isDesktop = useMediaQuery("(min-width: 760px)");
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
