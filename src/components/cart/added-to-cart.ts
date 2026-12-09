import type { CartFilm } from "@/cart/cart";

/** Films a button just put in the cart, and that button. */
export interface AddedToCart {
  films: CartFilm[];
  from: HTMLElement;
}

type Listener = (added: AddedToCart) => void;

const listeners = new Set<Listener>();

/**
 * Tells the header's cart that a button just added films, so that it shows
 * them. The cart has changed already: this only concerns what is on screen.
 */
export function announceAdded(added: AddedToCart) {
  listeners.forEach((listener) => listener(added));
}

/** Listens to `announceAdded`; returns the function that stops listening. */
export function onAdded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
