"use client";

import Form from "next/form";
import { usePathname } from "next/navigation";
import { SearchBox } from "./search-box";
import styles from "./header-search.module.css";

/**
 * The header's search, which suggests films as the customer types and,
 * like the catalogue's, searches it on Enter, even without JavaScript. The
 * catalogue page has its own, with the filters: the header leaves it there.
 * On a phone, the catalogue link stands in for it.
 */
export function HeaderSearch() {
  const pathname = usePathname();
  if (pathname === "/films") {
    return null;
  }

  return (
    <Form action="/films" role="search" className={styles.search}>
      <label htmlFor="site-search" className="visually-hidden">
        Rechercher un film
      </label>
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <SearchBox
        id="site-search"
        placeholder="Titre, réalisateur ou acteur"
        className={styles.field}
      />
    </Form>
  );
}
