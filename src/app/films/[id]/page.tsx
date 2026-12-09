import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import {
  FILMS,
  getFilm,
  similarFilms,
  toCartFilm,
  type Film,
} from "@/catalog/catalog";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { FilmGrid } from "@/components/film-card";
import { Poster } from "@/components/poster";
import { SAGA_DISCOUNT_TIERS, SAGA_FILM_IDS } from "@/domain/catalog";
import { unitPriceOf } from "@/domain/pricing";
import { sagaEpisodeOf } from "@/domain/saga";
import { formatEuros, formatPercent } from "@/lib/format";
import styles from "./film.module.css";

// The whole page depends on the film, so there is no part to share between
// the links to different films: each link prefetches its own page, which is
// prerendered. Reading the id first also lets an unknown one answer a 404.
export const instant = false;

export function generateStaticParams() {
  return FILMS.map((film) => ({ id: film.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/films/[id]">): Promise<Metadata> {
  const film = getFilm((await params).id);
  if (film === undefined) {
    return {};
  }
  const price = formatEuros(unitPriceOf(film.id));
  return {
    title: film.title,
    description: `${film.title}${film.year ? ` (${film.year})` : ""} en DVD, ${price}.`,
  };
}

export default async function FilmPage({ params }: PageProps<"/films/[id]">) {
  const film = getFilm((await params).id);
  if (film === undefined) {
    notFound();
  }
  const episode = sagaEpisodeOf(film.id);

  return (
    <div className={`container ${styles.page}`}>
      <nav aria-label="Fil d’Ariane" className={styles.breadcrumb}>
        <Link href="/films">Catalogue</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{film.title}</span>
      </nav>

      <article className={styles.film}>
        <div className={styles.poster}>
          <Poster
            title={film.title}
            year={film.year}
            poster={film.poster}
            sizes="(min-width: 52rem) 20rem, 60vw"
            priority
          />
        </div>

        <div className={styles.info}>
          <div className={styles.heading}>
            {episode !== undefined && (
              <p className={styles.sagaTag}>
                Retour vers le futur, volet&nbsp;{episode} sur 3
              </p>
            )}
            <h1 className={styles.title}>{film.title}</h1>
            {film.originalTitle && (
              <p className={styles.original}>
                Titre original&nbsp;: {film.originalTitle}
              </p>
            )}
            <p className={styles.facts}>{facts(film).join(" · ")}</p>
          </div>

          <div className={styles.buy}>
            <p className={styles.price}>
              {formatEuros(unitPriceOf(film.id))}{" "}
              <span className={styles.priceNote}>le DVD</span>
            </p>
            <AddToCartButton films={toCartFilm(film)} />
          </div>

          {episode !== undefined && <SagaOffer />}

          <dl className={styles.credits}>
            {film.directors.length > 0 && (
              <div>
                <dt>Réalisation</dt>
                <dd>{film.directors.join(", ")}</dd>
              </div>
            )}
            {film.cast.length > 0 && (
              <div>
                <dt>Avec</dt>
                <dd>{film.cast.join(", ")}</dd>
              </div>
            )}
            {film.genres.length > 0 && (
              <div>
                <dt>Genres</dt>
                <dd>{film.genres.join(", ")}</dd>
              </div>
            )}
          </dl>

          {film.summary && (
            <section className={styles.summary} aria-labelledby="summary">
              <h2 id="summary" className={styles.subheading}>
                Résumé
              </h2>
              {film.summary.split("\n\n").map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              {film.wikipedia && (
                <p className={styles.source}>
                  Source&nbsp;: article{" "}
                  <a href={wikipediaUrl(film.wikipedia)}>
                    «&nbsp;{film.wikipedia}&nbsp;»
                  </a>{" "}
                  de Wikipédia, sous licence CC BY-SA 4.0.
                </p>
              )}
            </section>
          )}
        </div>
      </article>

      <Related film={film} />
    </div>
  );
}

function SagaOffer() {
  return (
    <p className={styles.offer}>
      Avec d’autres volets de la saga&nbsp;:{" "}
      {SAGA_DISCOUNT_TIERS.map((tier, index) => (
        <Fragment key={tier.distinctEpisodes}>
          {index > 0 && ", "}
          <strong>−{formatPercent(tier.percent)}</strong> pour{" "}
          {tier.distinctEpisodes} volets différents
        </Fragment>
      ))}
      , sur tous les DVD de la saga du panier.
    </p>
  );
}

/** The rest of the trilogy for a saga film, else films of the same genres. */
function Related({ film }: { film: Film }) {
  const isSaga = sagaEpisodeOf(film.id) !== undefined;
  const films = isSaga
    ? Object.values(SAGA_FILM_IDS)
        .filter((id) => id !== film.id)
        .map((id) => getFilm(id)!)
    : similarFilms(film, 6);
  if (films.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="related" className={styles.related}>
      <div className="section-heading">
        <h2 id="related">
          {isSaga ? "Complétez la trilogie" : "Dans le même genre"}
        </h2>
      </div>
      <FilmGrid films={films} />
    </section>
  );
}

function facts(film: Film): string[] {
  return [
    film.year?.toString(),
    film.runtime ? formatRuntime(film.runtime) : undefined,
  ].filter((fact) => fact !== undefined);
}

/** 116 minutes read "1 h 56". */
function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours} h ${rest}` : `${minutes} min`;
}

function wikipediaUrl(article: string): string {
  return `https://fr.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(" ", "_"))}`;
}
