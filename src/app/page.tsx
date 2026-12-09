import Link from "next/link";
import { FILMS, GENRES, getFilm } from "@/catalog/catalog";
import { FilmGrid } from "@/components/film-card";
import { SagaHero } from "@/components/saga-hero";
import { SAGA_FILM_IDS } from "@/domain/catalog";
import { sagaEpisodeOf } from "@/domain/saga";
import { formatCount } from "@/lib/format";
import styles from "./page.module.css";

const SAGA = Object.values(SAGA_FILM_IDS).map((id) => getFilm(id)!);

const BEST_KNOWN = FILMS.filter(
  (film) => sagaEpisodeOf(film.id) === undefined,
).slice(0, 12);

export default function HomePage() {
  return (
    <>
      <SagaHero films={SAGA} />

      <div className={`container ${styles.sections}`}>
        <section aria-labelledby="best-known" className={styles.section}>
          <div className="section-heading">
            <h2 id="best-known">Les films les plus connus</h2>
            <Link href="/films">
              Tout le catalogue ({formatCount(FILMS.length)} films)
              <span aria-hidden="true"> →</span>
            </Link>
          </div>
          <FilmGrid films={BEST_KNOWN} />
        </section>

        <section aria-labelledby="genres" className={styles.section}>
          <div className="section-heading">
            <h2 id="genres">Par genre</h2>
          </div>
          <ul className={styles.genres}>
            {GENRES.map((genre) => (
              <li key={genre}>
                <Link
                  href={`/films?genre=${encodeURIComponent(genre)}`}
                  className={styles.genre}
                >
                  {genre}
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
