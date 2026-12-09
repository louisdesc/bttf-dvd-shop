"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import type { Suggestion } from "@/catalog/catalog";
import { PosterThumbnail } from "./poster";
import styles from "./search-box.module.css";

interface SearchBoxProps {
  /** The field's id, for its label. */
  id: string;
  /** The search the field starts with. */
  defaultValue?: string;
  placeholder?: string;
  /** Classes added to the field's, to restyle it. */
  className?: string;
}

/** Suggestions start with the second character typed. */
const MIN_LENGTH = 2;
/** The pause in typing after which suggestions are fetched. */
const DELAY = 150;

/**
 * The catalogue's search field, which suggests films as the customer types.
 * Arrow keys move through the suggestions and Enter opens the film chosen;
 * otherwise, Enter searches the whole catalogue, as the field does without
 * JavaScript. Follows the ARIA combobox pattern.
 */
export function SearchBox({
  id,
  defaultValue = "",
  placeholder,
  className,
}: SearchBoxProps) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultValue);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();

  useEffect(() => {
    const search = query.trim();
    if (search.length < MIN_LENGTH) {
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/suggestions?q=${encodeURIComponent(search)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          setResults((await response.json()) as Suggestion[]);
          setActive(-1);
        }
      } catch {
        // Aborted by the next keystroke, or offline: no suggestions.
      }
    }, DELAY);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const suggestions = query.trim().length >= MIN_LENGTH ? results : [];
  const expanded = open && suggestions.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  function choose(suggestion: Suggestion) {
    setOpen(false);
    router.push(`/films/${suggestion.id}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const count = suggestions.length;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        if (count === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive((index) =>
          event.key === "ArrowDown"
            ? (index + 1) % count
            : (index <= 0 ? count : index) - 1,
        );
        break;
      case "Enter": {
        const suggestion = expanded ? suggestions[active] : undefined;
        if (suggestion) {
          // Opens the film instead of submitting the search.
          event.preventDefault();
          choose(suggestion);
        } else {
          setOpen(false);
        }
        break;
      }
      case "Escape":
        if (expanded) {
          event.preventDefault();
          setOpen(false);
          setActive(-1);
        }
        break;
    }
  }

  return (
    <div className={styles.searchBox}>
      <input
        id={id}
        name="q"
        type="search"
        className={className ? `field ${className}` : "field"}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={
          expanded && active >= 0 ? optionId(active) : undefined
        }
        autoComplete="off"
        spellCheck={false}
        value={query}
        placeholder={placeholder}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        className={styles.suggestions}
        hidden={!expanded}
      >
        {suggestions.map((suggestion, index) => (
          <li
            key={suggestion.id}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            className={styles.suggestion}
            // Keeps the focus in the field, which would close the list.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(suggestion)}
          >
            <PosterThumbnail
              title={suggestion.title}
              poster={suggestion.poster}
              width={32}
              className={styles.thumb}
            />
            <span className={styles.text}>
              <span className={styles.title}>{suggestion.title}</span>{" "}
              <span className={styles.meta}>
                {[suggestion.year, suggestion.hint]
                  .filter((part) => part !== null)
                  .join(" · ")}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <span role="status" className="visually-hidden">
        {expanded &&
          `${suggestions.length} suggestion${suggestions.length > 1 ? "s" : ""}`}
      </span>
    </div>
  );
}
