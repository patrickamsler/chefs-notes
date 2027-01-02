import { Fragment } from "react";
import { Link } from "react-router";
import { folderAddress, pathName } from "../../browser/addresses.ts";
import styles from "./breadcrumb.module.scss";

interface BreadcrumbProps {
  /** The folder whose page this is, or that holds the recipe. */
  folder: string;
  page: "folder" | "recipe";
}

export function Breadcrumb({ folder, page }: BreadcrumbProps) {
  const names = folder === "" ? [] : folder.split("/");
  const paths = ["", ...names.map((_, index) => names.slice(0, index + 1).join("/"))];
  const links = page === "folder" ? paths.slice(0, -1) : paths;

  return (
    <nav
      aria-label="Folders"
      className={page === "recipe" ? `${styles.breadcrumb} ${styles.recipe}` : styles.breadcrumb}
    >
      {links.map((path) => (
        <Fragment key={path}>
          <Link to={folderAddress(path)} className={styles.link}>
            {pathName(path) || "Recipes"}
          </Link>
          <span aria-hidden="true" className={styles.separator}>
            /
          </span>
        </Fragment>
      ))}
      {page === "folder" && (
        <b aria-current="page" className={styles.current}>
          {pathName(folder)}
        </b>
      )}
    </nav>
  );
}
