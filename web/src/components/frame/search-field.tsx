import { type ChangeEvent, useLayoutEffect, useRef, useState } from "react";
import { usePageKey, useSearchNavigation } from "../../browser/page-history.ts";
import { Icon } from "../shared/icon.tsx";
import styles from "./search-field.module.scss";

/** How long typing must pause before the search page follows, in milliseconds. */
const TYPING_PAUSE = 150;

interface SearchFieldProps {
  /** For the top bar. */
  bar?: boolean;
}

export function SearchField({ bar = false }: SearchFieldProps) {
  const { query, isSearchPage, search, leave } = useSearchNavigation();
  const pageKey = usePageKey();
  const [text, setText] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Whether this field is what opens the next page. */
  const isOpening = useRef(false);

  // The field outlives the page. On another one it starts anew, unless it opened that page itself.
  useLayoutEffect(() => {
    setText(query);
    if (!isOpening.current) input.current?.blur();
    isOpening.current = false;
    return () => clearTimeout(pause.current);
    // Only when another page opens, not when its text changes.
  }, [pageKey]);

  const change = ({ target: { value } }: ChangeEvent<HTMLInputElement>) => {
    setText(value);
    clearTimeout(pause.current);
    if (isSearchPage) {
      pause.current = setTimeout(() => search(value), TYPING_PAUSE);
    } else if (/[\p{L}\p{N}]/u.test(value)) {
      // Until then it may be a dead key, such as "´" for "é", which is nothing to search for yet.
      isOpening.current = true;
      search(value);
    }
  };
  const clear = () => {
    clearTimeout(pause.current);
    setText("");
    input.current?.focus();
    if (!isSearchPage) return;
    isOpening.current = true;
    leave();
  };

  return (
    <div role="search" className={bar ? `${styles.search} ${styles.bar}` : styles.search}>
      <Icon name="search" />
      <input
        ref={input}
        aria-label="Search recipes"
        placeholder="Search recipes"
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        className={styles.input}
        onChange={change}
      />
      {text !== "" && (
        <button type="button" aria-label="Clear search" className={`icon-button ${styles.clear}`} onClick={clear}>
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
