import Link from "next/link";
import { toCartFilm, type Film } from "@/catalog/catalog";
import { unitPriceOf } from "@/domain/pricing";
import { sagaEpisodeOf } from "@/domain/saga";
import { formatEuros } from "@/lib/format";
import { AddToCartButton } from "./add-to-cart-button";
import styles from "./film-card.module.css";
import { Poster } from "./poster";

/** A film in a list: its poster and title lead to its page. */
export function FilmCard({ film }: { film: Film }) {
  const episode = sagaEpisodeOf(film.id);

  return (
    <article className={styles.card}>
      <Link href={`/films/${film.id}`} className={styles.link}>
        <Poster
          title={film.title}
          year={film.year}
          poster={film.poster}
          sizes="(min-width: 78rem) 12rem, (min-width: 40rem) 30vw, 50vw"
        />
        <h3 className={styles.title}>{film.title}</h3>
      </Link>
      <p className={styles.meta}>
        {film.year ?? "Année inconnue"}
        {episode !== undefined && (
          <>
            {" · "}
            <span className={styles.sagaTag}>volet&nbsp;{episode}</span>
          </>
        )}
      </p>
      <div className={styles.buy}>
        <span className={styles.price}>
          {formatEuros(unitPriceOf(film.id))}
        </span>
        <AddToCartButton
          films={toCartFilm(film)}
          label="Ajouter"
          className={`button button-secondary ${styles.add}`}
        />
      </div>
    </article>
  );
}

/** A responsive grid of films. */
export function FilmGrid({ films }: { films: readonly Film[] }) {
  return (
    <ul className={styles.grid}>
      {films.map((film) => (
        <li key={film.id}>
          <FilmCard film={film} />
        </li>
      ))}
    </ul>
  );
}
