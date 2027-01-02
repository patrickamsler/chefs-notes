import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePageKey } from "../../browser/page-history.ts";
import { useIsDesktop } from "../../browser/use-media-query.ts";
import { AppBar } from "./app-bar.tsx";
import { SearchField } from "./search-field.tsx";
import { TimerTray } from "./timer-tray.tsx";
import styles from "./layout.module.scss";

/** What a page needs from the frame. */
interface FrameOptions {
  /** Address that the back arrow on mobile leads to. Without it, the logo is shown. */
  back?: string | undefined;
  /** Where the page has a search field: in the top bar on desktop, and also as its first element on mobile. */
  search?: "everywhere" | "desktop" | "nowhere";
}

interface Frame {
  setOptions: (options: FrameOptions) => void;
  /** The element that fills the window. Null until it exists. */
  windowElement: HTMLElement | null;
  setReplaced: (isReplaced: boolean) => void;
}

const FrameContext = createContext<Frame | null>(null);

function useFrame(): Frame {
  const frame = useContext(FrameContext);
  if (frame === null) throw new Error("There is no page frame");
  return frame;
}

/**
 * The top bar, the search field and the timers around the pages. It stays when another page opens, so that typing in
 * the search field is never interrupted.
 */
export function PageFrame({ children }: { children: ReactNode }) {
  const [{ back, search = "desktop" }, setOptions] = useState<FrameOptions>({});
  const [isReplaced, setReplaced] = useState(false);
  const [windowElement, setWindowElement] = useState<HTMLElement | null>(null);
  const scroll = useRef<HTMLElement>(null);
  const pageKey = usePageKey();
  const isDesktop = useIsDesktop();

  useLayoutEffect(() => {
    scroll.current!.scrollTop = 0;
  }, [pageKey, isReplaced]);

  return (
    <FrameContext value={{ setOptions, windowElement, setReplaced }}>
      <div ref={setWindowElement} className={styles.app}>
        {!isReplaced && <AppBar back={back} hasSearch={search !== "nowhere"} />}
        <main ref={scroll} hidden={isReplaced} className={styles.scroll}>
          {search === "everywhere" && !isDesktop && (
            <div className={styles.search}>
              <SearchField />
            </div>
          )}
          {children}
        </main>
        {!isReplaced && <TimerTray />}
      </div>
    </FrameContext>
  );
}

export interface PageProps extends FrameOptions {
  /** Shown in the browser tab. */
  title?: string | undefined;
  /** Leaves out the usual width and spacing. */
  fullWidth?: boolean;
  children?: ReactNode;
}

/** The content of a page, and what it needs from the frame. */
export function Page({ title, back, search, fullWidth = false, children }: PageProps) {
  const { setOptions } = useFrame();
  useLayoutEffect(() => setOptions({ back, search }), [setOptions, back, search]);
  useEffect(() => {
    document.title = title === undefined ? "Chef’s Notes" : `${title} – Chef’s Notes`;
  }, [title]);

  return fullWidth ? children : <div className={styles.page}>{children}</div>;
}

/** Fills the window in place of the frame, while the page that shows it stays. */
export function FrameReplacement({ children }: { children: ReactNode }) {
  const { windowElement, setReplaced } = useFrame();
  useLayoutEffect(() => {
    setReplaced(true);
    return () => setReplaced(false);
  }, [setReplaced]);
  return windowElement && createPortal(children, windowElement);
}
