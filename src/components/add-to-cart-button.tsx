"use client";

import { useEffect, useState } from "react";
import type { CartFilm } from "@/cart/cart";
import { useCart } from "@/cart/use-cart";
import { announceAdded } from "./cart/added-to-cart";

interface AddToCartButtonProps {
  /** One film, or several added at once, such as the whole trilogy. */
  films: CartFilm | CartFilm[];
  label?: string;
  className?: string;
}

/**
 * Adds films to the cart, and says so for a moment. The header's cart then
 * shows them.
 */
export function AddToCartButton({
  films,
  label = "Ajouter au panier",
  className = "button button-primary",
}: AddToCartButtonProps) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const list = [films].flat();

  useEffect(() => {
    if (!added) return;
    const timeout = setTimeout(() => setAdded(false), 2000);
    return () => clearTimeout(timeout);
  }, [added]);

  const text = added ? "Ajouté" : label;

  return (
    <>
      <button
        type="button"
        className={className}
        // Tells apart the many such buttons of a list of films. The name
        // starts with the visible text, as speech recognition users say it.
        aria-label={
          Array.isArray(films) ? undefined : `${text} : ${films.title}`
        }
        onClick={(event) => {
          list.forEach((film) => add(film));
          setAdded(true);
          announceAdded({ films: list, from: event.currentTarget });
        }}
      >
        {text}
        {added && (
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
        )}
      </button>
      <span role="status" className="visually-hidden">
        {added &&
          (list.length === 1
            ? `${list[0]!.title} ajouté au panier.`
            : `${list.length} films ajoutés au panier.`)}
      </span>
    </>
  );
}
