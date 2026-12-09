import { useSyncExternalStore } from "react";
import {
  addToCart,
  parseStoredCart,
  removeFromCart,
  setQuantity,
  type CartFilm,
  type CartItem,
} from "./cart";

/**
 * The cart lives in the browser's local storage, its single source of truth:
 * it survives a reload and is shared by every tab of the shop. React
 * components read it through `useCart`.
 */
const STORAGE_KEY = "bttf-dvd-shop.cart";
const NO_ITEMS: CartItem[] = [];

// The stored text and what it reads as, so that reading an unchanged cart
// returns the same array, as React expects.
let cache: { stored: string | null; items: CartItem[] } | undefined;

function read(): CartItem[] {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (cache?.stored !== stored) {
    cache = { stored, items: parseStoredCart(stored) };
  }
  return cache.items;
}

const listeners = new Set<() => void>();

function write(items: CartItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // The "storage" event tells when another tab changed the cart.
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const actions = {
  add: (film: CartFilm, quantity = 1) =>
    write(addToCart(read(), film, quantity)),
  setQuantity: (filmId: string, quantity: number) =>
    write(setQuantity(read(), filmId, quantity)),
  remove: (filmId: string) => write(removeFromCart(read(), filmId)),
  clear: () => write([]),
};

/**
 * The cart's items and the actions that change them. The server, which has
 * no access to the cart, renders an empty one; the stored cart shows once the
 * page is hydrated.
 */
export function useCart() {
  const items = useSyncExternalStore(subscribe, read, () => NO_ITEMS);
  return { items, ...actions };
}
