import { type ReactNode, useEffect } from "react";
import { AppBar } from "./app-bar.tsx";
import "./layout.scss";

interface LayoutProps {
  /** Shown in the browser tab. */
  title?: string | undefined;
  /** Address that the back arrow on mobile leads to. Without it, the logo is shown. */
  back?: string | undefined;
  children?: ReactNode;
}

export function Layout({ title, back, children }: LayoutProps) {
  useEffect(() => {
    document.title = title === undefined ? "Chef’s Notes" : `${title} – Chef’s Notes`;
  }, [title]);

  return (
    <div className="app">
      <AppBar back={back} />
      <main className="app__scroll">{children}</main>
    </div>
  );
}
