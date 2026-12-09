"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { isCustomFilm } from "@/cart/cart";
import { useCart } from "@/cart/use-cart";
import { PosterThumbnail } from "@/components/poster";
import { priceCart } from "@/domain/pricing";
import { formatEuros, formatPercent } from "@/lib/format";
import { LIST_ENTRY_HREF, ListIcon } from "./list-entry-link";
import styles from "./mini-cart.module.css";

interface MiniCartProps {
  /** The id of the popover the mini cart is shown in, for its close button. */
  popoverId: string;
  /** The id its title takes, to name the popover. */
  titleId: string;
  /** The films just added, to point out: none when the customer opened it. */
  added: readonly string[];
}

/**
 * The cart at a glance, under the header's button: a line per film, the total
 * and the way to the cart page, where quantities change and orders are made.
 * Past a few films, the list scrolls. A link also opens, on the cart page, the
 * block that adds films by text: too wide to fit here.
 */
export function MiniCart({ popoverId, titleId, added }: MiniCartProps) {
  const { items, remove } = useCart();
  const quote = priceCart(items);
  const justAdded = items.filter((item) => added.includes(item.filmId));
  const closeButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Scrolls the films just added into view, the first one above all.
  useEffect(() => {
    const lines = list.current?.querySelectorAll<HTMLElement>(
      '[data-added="true"]',
    );
    if (list.current && lines?.length) {
      scrollIntoList(list.current, lines[lines.length - 1]!);
      scrollIntoList(list.current, lines[0]!);
    }
  }, [added]);

  return (
    <>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          Votre panier
        </h2>
        <span className={styles.count}>{quote.quantity} DVD</span>
        <button
          ref={closeButton}
          type="button"
          className={styles.close}
          popoverTarget={popoverId}
          popoverTargetAction="hide"
        >
          <span aria-hidden="true">×</span>
          <span className="visually-hidden">Fermer le panier</span>
        </button>
      </div>

      {justAdded.length > 0 && (
        <p className={styles.notice}>
          <svg
            viewBox="0 0 16 16"
            width="16"
            height="16"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m3 8.5 3 3 7-7" />
          </svg>
          {justAdded.length === 1
            ? `${justAdded[0]!.title} ajouté au panier`
            : `${justAdded.length} films ajoutés au panier`}
        </p>
      )}

      {items.length === 0 ? (
        <div className={styles.empty}>
          <p>Votre panier est vide.</p>
          <div className={styles.actions}>
            <Link href="/films" className="button button-secondary">
              Parcourir le catalogue
            </Link>
            <ListEntryLink />
          </div>
        </div>
      ) : (
        <>
          <ul ref={list} className={styles.lines}>
            {quote.lines.map((line) => (
              <li
                key={line.filmId}
                className={styles.line}
                data-added={added.includes(line.filmId)}
              >
                <PosterThumbnail
                  title={line.title}
                  poster={line.poster}
                  width={28}
                  className={styles.thumb}
                />
                {isCustomFilm(line.filmId) ? (
                  <p className={styles.name}>{line.title}</p>
                ) : (
                  <Link href={`/films/${line.filmId}`} className={styles.name}>
                    {line.title}
                  </Link>
                )}
                <p className={styles.copies}>
                  {line.quantity > 1 && (
                    <>
                      <span aria-hidden="true">×</span>
                      <span className="visually-hidden">quantité</span>{" "}
                      {line.quantity}
                    </>
                  )}
                </p>
                <p className={styles.price}>{formatEuros(line.price)}</p>
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Retirer ${line.title}`}
                  onClick={() => {
                    remove(line.filmId);
                    // The button goes with its line: keep the focus nearby.
                    closeButton.current?.focus();
                  }}
                >
                  <svg
                    viewBox="0 0 16 16"
                    width="12"
                    height="12"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  >
                    <path d="m4 4 8 8M12 4l-8 8" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>

          <div className={styles.summary}>
            <output className={styles.total}>
              <span>Total</span>{" "}
              <span className={styles.totalAmount}>
                {formatEuros(quote.total)}
              </span>
            </output>
            {quote.discount && (
              <p className={styles.discount}>
                dont réduction saga Retour vers le futur,{" "}
                {quote.discount.distinctEpisodes} volets (−
                {formatPercent(quote.discount.percent)}){" "}
                <span className={styles.discountAmount}>
                  −{formatEuros(quote.discount.amount)}
                </span>
              </p>
            )}
            <div className={styles.actions}>
              <ListEntryLink />
              <Link href="/panier" className="button button-primary">
                Voir le panier
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function ListEntryLink() {
  return (
    <Link href={LIST_ENTRY_HREF} className="button button-secondary">
      <ListIcon />
      Ajouter par texte
    </Link>
  );
}

/** Scrolls a list as little as it takes to show one of its lines whole. */
function scrollIntoList(list: HTMLElement, line: HTMLElement) {
  const top = line.offsetTop;
  const bottom = top + line.offsetHeight;
  if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
}
