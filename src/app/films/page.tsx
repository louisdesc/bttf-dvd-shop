import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import {
  closeFilms,
  FILMS,
  GENRES,
  SORTS,
  searchFilms,
  type Search,
  type Sort,
} from "@/catalog/catalog";
import { FilmGrid } from "@/components/film-card";
import { SearchBox } from "@/components/search-box";
import { formatCount } from "@/lib/format";
import styles from "./catalogue.module.css";

export const metadata: Metadata = { title: "Catalogue" };

export default function CataloguePage({ searchParams }: PageProps<"/films">) {
  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.intro}>
        <h1 className={styles.title}>Catalogue</h1>
        <p className={styles.lead}>
          Les {formatCount(FILMS.length)} films les plus connus, à 20&nbsp;€ le
          DVD, et la trilogie <em>Retour vers le futur</em> à 15&nbsp;€.
        </p>
      </div>
      {/* The results depend on the URL: they render at request time. */}
      <Suspense fallback={<p className={styles.loading}>Chargement…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({
  searchParams,
}: {
  searchParams: PageProps<"/films">["searchParams"];
}) {
  const search = parseSearch(await searchParams);
  const { films, total, page, pageCount } = searchFilms(search);

  return (
    <>
      <Filters search={search} />
      <p className={styles.count} role="status">
        {total === 0
          ? "Aucun film ne correspond à cette recherche."
          : `${formatCount(total)} film${total > 1 ? "s" : ""}`}
      </p>
      {total === 0 && search.query && <DidYouMean query={search.query} />}
      {films.length > 0 && <FilmGrid films={films} />}
      {pageCount > 1 && (
        <nav aria-label="Pages" className={styles.pagination}>
          {page > 1 ? (
            <Link
              href={pageHref(search, page - 1)}
              className="button button-secondary"
            >
              ← Précédente
            </Link>
          ) : (
            <span />
          )}
          <span className={styles.pageNumber}>
            Page {page} sur {pageCount}
          </span>
          {page < pageCount ? (
            <Link
              href={pageHref(search, page + 1)}
              className="button button-secondary"
            >
              Suivante →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

/** Films the customer may have meant, when a search finds nothing. */
function DidYouMean({ query }: { query: string }) {
  const films = closeFilms(query, 3);
  if (films.length === 0) {
    return null;
  }
  return (
    <p className={styles.didYouMean}>
      Vouliez-vous dire{" "}
      {films.map((film, index) => (
        <Fragment key={film.id}>
          {index > 0 && (index === films.length - 1 ? " ou " : ", ")}
          <Link href={`/films/${film.id}`}>{film.title}</Link>
        </Fragment>
      ))}
      &nbsp;?
    </p>
  );
}

function Filters({ search }: { search: Search }) {
  return (
    // Remounted on each search, so that the fields show the current one.
    <Form action="/films" key={pageHref(search, 1)} className={styles.filters}>
      <div className={styles.field}>
        <label htmlFor="query">Titre, réalisateur ou acteur</label>
        <SearchBox
          id="query"
          defaultValue={search.query}
          placeholder="Par exemple : Spielberg"
        />
      </div>
      <div className={styles.field}>
        <label htmlFor="genre">Genre</label>
        <select
          id="genre"
          name="genre"
          defaultValue={search.genre ?? ""}
          className="field"
        >
          <option value="">Tous les genres</option>
          {GENRES.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label htmlFor="sort">Trier par</label>
        <select
          id="sort"
          name="sort"
          defaultValue={search.sort}
          className="field"
        >
          {Object.entries(SORTS).map(([sort, label]) => (
            <option key={sort} value={sort}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="button button-primary">
        Rechercher
      </button>
    </Form>
  );
}

/** Reads the search from the URL, ignoring values the shop does not know. */
function parseSearch(params: Record<string, string | string[] | undefined>) {
  const first = (name: string) => [params[name]].flat()[0] ?? "";
  const genre = first("genre");
  const sort = first("sort");
  const page = Number.parseInt(first("page"), 10);
  return {
    query: first("q").trim(),
    genre: GENRES.includes(genre) ? genre : undefined,
    sort: Object.hasOwn(SORTS, sort) ? (sort as Sort) : "relevance",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  } satisfies Search;
}

function pageHref({ query, genre, sort }: Search, page: number): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (genre) params.set("genre", genre);
  if (sort && sort !== "relevance") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/films?${search}` : "/films";
}
