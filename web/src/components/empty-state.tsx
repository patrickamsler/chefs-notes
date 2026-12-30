import type { ReactNode } from "react";
import { Icon } from "./icon.tsx";
import "./empty-state.scss";

interface EmptyStateProps {
  icon: string;
  title: string;
  text: string;
  /** Stands for the whole page, which then has no other heading. */
  wholePage?: boolean;
  children?: ReactNode;
}

export function EmptyState({ icon, title, text, wholePage = false, children }: EmptyStateProps) {
  const Heading = wholePage ? "h1" : "h2";
  return (
    <div className={wholePage ? "empty-state empty-state--page" : "empty-state"}>
      <div className="empty-state__icon">
        <Icon name={icon} />
      </div>
      <Heading className="empty-state__title">{title}</Heading>
      <p className="empty-state__text">{text}</p>
      {children}
    </div>
  );
}
