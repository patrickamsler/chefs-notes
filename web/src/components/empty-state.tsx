import type { ReactNode } from "react";
import type { IconName } from "../icon-names.ts";
import { Icon } from "./icon.tsx";
import styles from "./empty-state.module.scss";

interface EmptyStateProps {
  icon: IconName;
  title: string;
  text: string;
  /** Stands for the whole page, which then has no other heading. */
  wholePage?: boolean;
  children?: ReactNode;
}

export function EmptyState({ icon, title, text, wholePage = false, children }: EmptyStateProps) {
  const Heading = wholePage ? "h1" : "h2";
  return (
    <div className={wholePage ? `${styles.emptyState} ${styles.page}` : styles.emptyState}>
      <div className={styles.icon}>
        <Icon name={icon} />
      </div>
      <Heading className={styles.title}>{title}</Heading>
      <p className={styles.text}>{text}</p>
      {children}
    </div>
  );
}
