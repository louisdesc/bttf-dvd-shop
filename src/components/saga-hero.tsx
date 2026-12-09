import Link from "next/link";
import { toCartFilm, type Film } from "@/catalog/catalog";
import { SAGA_DISCOUNT_TIERS, SAGA_DVD_PRICE } from "@/domain/catalog";
import { priceCart, unitPriceOf } from "@/domain/pricing";
import { formatEuros, formatPercent } from "@/lib/format";
import { AddToCartButton } from "./add-to-cart-button";
import { Poster } from "./poster";
import styles from "./saga-hero.module.css";

/** The home page's showcase: the trilogy and what buying it together saves. */
export function SagaHero({ films }: { films: readonly Film[] }) {
  const trilogy = priceCart(
    films.map((film) => ({ filmId: film.id, quantity: 1 })),
  );
  const directors = [...new Set(films.flatMap((film) => film.directors))];
  const years = films.flatMap((film) => (film.year ? [film.year] : []));

  return (
    <section className={styles.hero} aria-labelledby="saga-title">
      <div className="container">
        <div className={styles.panel}>
          <div className={styles.pitch}>
            <p className={styles.kicker}>
              La trilogie
              {directors.length > 0 && ` de ${directors.join(" et ")}`},{" "}
              {years.join(", ")}
            </p>
            <h1 id="saga-title" className={styles.title}>
              Retour vers le futur
            </h1>
            <p className={styles.lead}>
              Un DVD de la saga coûte {formatEuros(SAGA_DVD_PRICE)}. Avec
              plusieurs volets différents, tous les DVD de la saga de votre
              panier baissent&nbsp;:
            </p>
            <dl className={styles.tiers}>
              <div className={styles.tier}>
                <dt>1 volet</dt>
                <dd>{formatEuros(SAGA_DVD_PRICE)}</dd>
              </div>
              {SAGA_DISCOUNT_TIERS.map((tier, index) => (
                <div
                  key={tier.distinctEpisodes}
                  className={styles.tier}
                  data-best={index === SAGA_DISCOUNT_TIERS.length - 1}
                >
                  <dt>{tier.distinctEpisodes} volets</dt>
                  <dd>−{formatPercent(tier.percent)}</dd>
                </div>
              ))}
            </dl>
            <div className={styles.offer}>
              <AddToCartButton
                films={films.map(toCartFilm)}
                label="Ajouter la trilogie au panier"
                className={`button button-primary ${styles.offerButton}`}
              />
              <p className={styles.offerPrice}>
                {formatEuros(trilogy.total)}{" "}
                <span className={styles.offerWas}>
                  au lieu de <s>{formatEuros(trilogy.subtotal)}</s>
                </span>
              </p>
            </div>
          </div>

          <ol className={styles.episodes}>
            {films.map((film, index) => (
              <li key={film.id} className={styles.episode}>
                <Link href={`/films/${film.id}`} className={styles.episodeLink}>
                  <Poster
                    title={film.title}
                    year={film.year}
                    poster={film.poster}
                    sizes="(min-width: 64rem) 11rem, 28vw"
                    priority
                  />
                  <span className={styles.episodeTitle}>
                    <span className={styles.episodeNumber}>{index + 1}.</span>{" "}
                    {film.title}
                  </span>
                </Link>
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
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
