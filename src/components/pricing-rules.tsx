import { useId } from "react";
import {
  OTHER_DVD_PRICE,
  SAGA_DISCOUNT_TIERS,
  SAGA_DVD_PRICE,
} from "@/domain/catalog";
import { formatEuros, formatPercent } from "@/lib/format";
import styles from "./pricing-rules.module.css";

/** The shop's prices, read from the catalogue so they never drift from it. */
export function PricingRules() {
  const titleId = useId();

  return (
    <section className={styles.rules} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.heading}>
        Tarifs et remises
      </h2>
      <dl className={styles.list}>
        <div className={styles.row}>
          <dt>DVD de la saga Retour vers le futur</dt>
          <dd>{formatEuros(SAGA_DVD_PRICE)}</dd>
        </div>
        <div className={styles.row}>
          <dt>Tout autre film</dt>
          <dd>{formatEuros(OTHER_DVD_PRICE)}</dd>
        </div>
        {SAGA_DISCOUNT_TIERS.map((tier) => (
          <div
            key={tier.distinctEpisodes}
            className={`${styles.row} ${styles.discount}`}
          >
            <dt>Remise pour {tier.distinctEpisodes} volets différents</dt>
            <dd>−{formatPercent(tier.percent)}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>
        Les remises portent sur les DVD de la saga et ne se cumulent pas&nbsp;:
        seule la plus forte s’applique.
      </p>
    </section>
  );
}
