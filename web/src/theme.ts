import { useLayoutEffect, useState } from "react";
import { useMediaQuery } from "./use-media-query.ts";

type Theme = "light" | "dark";

/** Also read by the script in index.html. */
const STORAGE_KEY = "theme";

/** Follows the system until the user chooses. The choice is kept in this browser. */
export function useTheme(): { theme: Theme; choose: (theme: Theme) => void } {
  const [chosen, setChosen] = useState(readChoice);
  const systemIsDark = useMediaQuery("(prefers-color-scheme: dark)");

  useLayoutEffect(() => {
    if (chosen) document.documentElement.dataset.theme = chosen;
  }, [chosen]);

  const choose = (theme: Theme) => {
    setChosen(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Without storage the choice lasts until the reload.
    }
  };
  return { theme: chosen ?? (systemIsDark ? "dark" : "light"), choose };
}

function readChoice(): Theme | null {
  // Without storage, the page itself still knows the choice.
  let choice = document.documentElement.dataset.theme;
  try {
    choice = localStorage.getItem(STORAGE_KEY) ?? choice;
  } catch {
    // Storage is blocked.
  }
  return choice === "light" || choice === "dark" ? choice : null;
}
