"use client";

import Link from "next/link";
import { isCustomFilm, MAX_QUANTITY, type CartItem } from "@/cart/cart";
import { useCart } from "@/cart/use-cart";
import {
  nextDiscountTier,
  priceCart,
  type Quote,
  type QuoteLine,
} from "@/domain/pricing";
import { formatEuros, formatPercent } from "@/lib/format";
import { PosterThumbnail } from "@/components/poster";
import styles from "./cart-view.module.css";

/**
 * The cart, line by line, then its price. Every change is saved at once and
 * reprices the cart.
 */
export function CartView() {
  const { items } = useCart();
  const quote = priceCart(items);

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <div className={styles.emptyText}>
          <p className={styles.emptyTitle}>Votre panier est vide.</p>
          <p>
            Choisissez des films dans le catalogue, ou tapez directement une
            liste de titres.
          </p>
        </div>
        <Link
          href="/films"
          className={`button button-primary ${styles.browse}`}
        >
          Parcourir le catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.cart}>
      <ul className={styles.lines}>
        {quote.lines.map((line) => (
          <CartLineItem key={line.filmId} line={line} />
        ))}
      </ul>
      <CartTotals quote={quote} />
    </div>
  );
}

function CartLineItem({ line }: { line: QuoteLine<CartItem> }) {
  const { setQuantity, remove } = useCart();
  const custom = isCustomFilm(line.filmId);

  return (
    <li className={styles.line}>
      <PosterThumbnail
        title={line.title}
        poster={line.poster}
        width={56}
        className={styles.thumb}
      />
      <div className={styles.details}>
        {custom ? (
          <p className={styles.title}>{line.title}</p>
        ) : (
          <Link href={`/films/${line.filmId}`} className={styles.title}>
            {line.title}
          </Link>
        )}
        <p className={styles.meta}>
          {line.episode !== null ? (
            <span className={styles.sagaTag}>
              Saga, volet&nbsp;{line.episode}
            </span>
          ) : custom ? (
            <span className={styles.customTag}>Hors catalogue</span>
          ) : (
            line.year
          )}
          <span>{formatEuros(line.unitPrice)} l’unité</span>
        </p>
        <div className={styles.controls}>
          <div
            className={styles.quantity}
            role="group"
            aria-label={`Quantité : ${line.title}`}
          >
            <button
              type="button"
              className={styles.step}
              aria-label={`Un exemplaire de moins : ${line.title}`}
              onClick={() => setQuantity(line.filmId, line.quantity - 1)}
              disabled={line.quantity <= 1}
            >
              −
            </button>
            <span className={styles.count}>{line.quantity}</span>
            <button
              type="button"
              className={styles.step}
              aria-label={`Un exemplaire de plus : ${line.title}`}
              onClick={() => setQuantity(line.filmId, line.quantity + 1)}
              disabled={line.quantity >= MAX_QUANTITY}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className={styles.remove}
            aria-label={`Retirer ${line.title}`}
            onClick={() => remove(line.filmId)}
          >
            Retirer
          </button>
        </div>
      </div>
      <p className={styles.price}>{formatEuros(line.price)}</p>
    </li>
  );
}

function CartTotals({ quote }: { quote: Quote<CartItem> }) {
  const { discount, total } = quote;
  const nextTier = nextDiscountTier(quote);

  return (
    <div className={styles.totals}>
      <output className={styles.total}>
        <span>Total</span>{" "}
        <span className={styles.totalAmount}>{formatEuros(total)}</span>
      </output>
      {discount && (
        <p className={styles.discount}>
          dont réduction saga Retour vers le futur, {discount.distinctEpisodes}{" "}
          volets (−{formatPercent(discount.percent)}){" "}
          <span className={styles.discountAmount}>
            −{formatEuros(discount.amount)}
          </span>
        </p>
      )}
      {nextTier && (
        <p className={styles.hint}>
          Ajoutez{" "}
          {nextTier.missing === 1 ? "un volet" : `${nextTier.missing} volets`}{" "}
          de la saga que vous n’avez pas encore pour obtenir −
          {formatPercent(nextTier.percent)}.
        </p>
      )}
    </div>
  );
}
