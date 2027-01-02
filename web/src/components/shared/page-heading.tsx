import type { ReactNode } from "react";
import styles from "./page-heading.module.scss";

interface PageHeadingProps {
  title: string;
  /** What the page shows, such as "2 folders, 6 recipes". */
  count?: string | undefined;
  /** Shown above the title. */
  children?: ReactNode;
}

export function PageHeading({ title, count, children }: PageHeadingProps) {
  return (
    <div className={styles.pageHeading}>
      {children}
      <h1 className={styles.title}>{title}</h1>
      <p aria-live="polite" className={styles.count}>
        {count}
      </p>
    </div>
  );
}
