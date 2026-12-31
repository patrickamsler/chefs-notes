import { type ReactNode, useEffect } from "react";
import { AppBar } from "./app-bar.tsx";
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
  children?: ReactNode;
}

/** The frame of every page except cooking mode. */
export function Layout({ title, back, children }: LayoutProps) {
  return (
    <AppFrame title={title}>
      <AppBar back={back} />
      <main className={styles.scroll}>{children}</main>
      <TimerTray />
    </AppFrame>
  );
}

/** A layout whose content has the usual width and spacing. */
export function PageLayout({ children, ...layout }: LayoutProps) {
  return (
    <Layout {...layout}>
      <div className={styles.page}>{children}</div>
    </Layout>
  );
}
