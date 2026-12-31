import { type ReactNode, useEffect } from "react";
import { useIsDesktop } from "../use-media-query.ts";
import { AppBar } from "./app-bar.tsx";
import { SearchField } from "./search-field.tsx";
import { TimerTray } from "./timer-tray.tsx";
import styles from "./layout.module.scss";

interface AppFrameProps {
  /** Shown in the browser tab. */
  title?: string | undefined;
  /** Bars that stay in place, and the `main` element that scrolls between them. */
  children: ReactNode;
}

/** Fills the window. */
export function AppFrame({ title, children }: AppFrameProps) {
  useEffect(() => {
    document.title = title === undefined ? "Chef’s Notes" : `${title} – Chef’s Notes`;
  }, [title]);

  return <div className={styles.app}>{children}</div>;
}

interface LayoutProps {
  /** Shown in the browser tab. */
  title?: string | undefined;
  /** Address that the back arrow on mobile leads to. Without it, the logo is shown. */
  back?: string | undefined;
  /** Whether the top bar has a search field on desktop. */
  hasSearch?: boolean;
  children?: ReactNode;
}

/** The frame of every page except cooking mode. */
export function Layout({ title, back, hasSearch = true, children }: LayoutProps) {
  return (
    <AppFrame title={title}>
      <AppBar back={back} hasSearch={hasSearch} />
      <main className={styles.scroll}>{children}</main>
      <TimerTray />
    </AppFrame>
  );
}

interface PageLayoutProps extends Omit<LayoutProps, "hasSearch"> {
  /** Whether the page starts with a search field on mobile. */
  mobileSearch?: boolean;
}

/** A layout whose content has the usual width and spacing. */
export function PageLayout({ mobileSearch = false, children, ...layout }: PageLayoutProps) {
  const isDesktop = useIsDesktop();
  return (
    <Layout {...layout}>
      <div className={styles.page}>
        {mobileSearch && !isDesktop && <SearchField />}
        {children}
      </div>
    </Layout>
  );
}
