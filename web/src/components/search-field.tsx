import { type ChangeEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchNavigation } from "../search-navigation.ts";
import { Icon } from "./icon.tsx";
import styles from "./search-field.module.scss";

/** How long typing must pause before the search page follows, in milliseconds. */
const TYPING_PAUSE = 150;

/** Set when the field opens another page, whose own field then goes on in its place. */
let isHandingOver = false;

interface SearchFieldProps {
  /** For the top bar. */
  bar?: boolean;
}

export function SearchField({ bar = false }: SearchFieldProps) {
  const { query, isSearchPage, search, leave } = useSearchNavigation();
  const [text, setText] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);

  useLayoutEffect(() => {
    if (!isHandingOver) return;
    isHandingOver = false;
    input.current?.focus();
    input.current?.setSelectionRange(query.length, query.length);
    // Only when the field appears.
  }, []);
  useEffect(() => () => clearTimeout(pause.current), []);

  const change = ({ target: { value } }: ChangeEvent<HTMLInputElement>) => {
    setText(value);
    clearTimeout(pause.current);
    if (isSearchPage) {
      pause.current = setTimeout(() => search(value), TYPING_PAUSE);
    } else if (/[\p{L}\p{N}]/u.test(value)) {
      // Until then it may be a dead key, such as "´" for "é", and leaving this field would break it off.
      isHandingOver = true;
      search(value);
    }
  };
  const clear = () => {
    clearTimeout(pause.current);
    setText("");
    input.current?.focus();
    if (!isSearchPage) return;
    isHandingOver = true;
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
