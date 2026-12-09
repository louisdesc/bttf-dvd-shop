import type { CartLine } from "@/domain/pricing";
import { normalizeTitle } from "@/domain/title";

/** A film in the cart, with what the cart shows of it. */
export interface CartItem extends CartLine {
  title: string;
  year: number | null;
  poster: string | null;
}

/** What adding a film to the cart needs to know about it. */
export type CartFilm = Omit<CartItem, "quantity">;

export const MAX_QUANTITY = 99;

/**
 * A film ordered outside the catalogue, from a typed title. It sells at the
 * price of any film other than the saga, and typing the same title twice
 * adds a second copy rather than a second line.
 */
export function customFilm(title: string): CartFilm {
  return {
    filmId: `custom:${normalizeTitle(title)}`,
    title,
    year: null,
    poster: null,
  };
}

export function isCustomFilm(filmId: string): boolean {
  return filmId.startsWith("custom:");
}

/** Adds copies of a film: a new line, or more copies on its existing line. */
export function addToCart(
  items: readonly CartItem[],
  film: CartFilm,
  quantity = 1,
): CartItem[] {
  const existing = items.find((item) => item.filmId === film.filmId);
  if (existing === undefined) {
    return [...items, { ...film, quantity: clamp(quantity) }];
  }
  return setQuantity(items, film.filmId, existing.quantity + quantity);
}

/** Sets how many copies of a film the cart holds, between 1 and 99. */
export function setQuantity(
  items: readonly CartItem[],
  filmId: string,
  quantity: number,
): CartItem[] {
  return items.map((item) =>
    item.filmId === filmId ? { ...item, quantity: clamp(quantity) } : item,
  );
}

export function removeFromCart(
  items: readonly CartItem[],
  filmId: string,
): CartItem[] {
  return items.filter((item) => item.filmId !== filmId);
}

function clamp(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_QUANTITY);
}

/**
 * Keeps the items of a stored cart that have the expected shape, so that a
 * cart saved by an older version of the shop, or edited by hand, cannot
 * break the page.
 */
export function parseStoredCart(stored: string | null): CartItem[] {
  if (stored === null) {
    return [];
  }
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) ? value.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.filmId === "string" &&
    typeof item.title === "string" &&
    (typeof item.year === "number" || item.year === null) &&
    (typeof item.poster === "string" || item.poster === null) &&
    Number.isInteger(item.quantity) &&
    (item.quantity as number) >= 1 &&
    (item.quantity as number) <= MAX_QUANTITY
  );
}
