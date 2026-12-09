import {
  OTHER_DVD_PRICE,
  SAGA_DISCOUNT_TIERS,
  SAGA_DVD_PRICE,
  type Cents,
  type SagaEpisode,
} from "./catalog";
import { sagaEpisodeOf } from "./saga";

/** A film of the cart and how many DVDs of it the customer takes. */
export interface CartLine {
  filmId: string;
  quantity: number;
}

/** A line of the cart with its price before any discount. */
export type QuoteLine<Line extends CartLine = CartLine> = Line & {
  /** The saga episode the film is, or null for any other film. */
  episode: SagaEpisode | null;
  unitPrice: Cents;
  price: Cents;
};

export interface SagaDiscount {
  /** How many different episodes the cart holds, which sets the rate. */
  distinctEpisodes: number;
  percent: number;
  /** Price of all the saga DVDs of the cart, on which the rate applies. */
  base: Cents;
  amount: Cents;
}

/** The price of a cart and how it is reached. */
export interface Quote<Line extends CartLine = CartLine> {
  /** The cart lines, in cart order. */
  lines: QuoteLine<Line>[];
  /** How many DVDs the cart holds in all. */
  quantity: number;
  subtotal: Cents;
  /** Null when the cart reaches no discount tier. */
  discount: SagaDiscount | null;
  total: Cents;
}

/**
 * Prices a cart. Each line keeps whatever the caller attached to it, such as
 * a title to display, so the quote can be rendered as is.
 */
export function priceCart<Line extends CartLine>(
  cart: readonly Line[],
): Quote<Line> {
  const lines = cart.map((line) => {
    const unitPrice = unitPriceOf(line.filmId);
    return {
      ...line,
      episode: sagaEpisodeOf(line.filmId) ?? null,
      unitPrice,
      price: unitPrice * line.quantity,
    };
  });
  const subtotal = sum(lines.map((line) => line.price));
  const discount = sagaDiscount(lines);

  return {
    lines,
    quantity: sum(lines.map((line) => line.quantity)),
    subtotal,
    discount,
    total: subtotal - (discount?.amount ?? 0),
  };
}

/** A saga discount a cart does not reach yet, and what it lacks. */
export interface NextDiscountTier {
  /** How many more distinct episodes the cart needs. */
  missing: number;
  percent: number;
}

/**
 * The next saga discount a cart could reach. Undefined for a cart without
 * any saga DVD, which is not on its way to one, or with the best discount.
 */
export function nextDiscountTier({
  lines,
}: Quote): NextDiscountTier | undefined {
  const distinctEpisodes = new Set(
    lines.flatMap((line) =>
      line.episode !== null && line.quantity > 0 ? [line.episode] : [],
    ),
  ).size;
  if (distinctEpisodes === 0) {
    return undefined;
  }
  const tier = SAGA_DISCOUNT_TIERS.find(
    (tier) => tier.distinctEpisodes > distinctEpisodes,
  );
  return (
    tier && {
      missing: tier.distinctEpisodes - distinctEpisodes,
      percent: tier.percent,
    }
  );
}

/** The price of one DVD of a film, before any discount. */
export function unitPriceOf(filmId: string): Cents {
  return sagaEpisodeOf(filmId) === undefined ? OTHER_DVD_PRICE : SAGA_DVD_PRICE;
}

function sagaDiscount(lines: readonly QuoteLine[]): SagaDiscount | null {
  const sagaLines = lines.filter(
    (line) => line.episode !== null && line.quantity > 0,
  );
  const distinctEpisodes = new Set(sagaLines.map((line) => line.episode)).size;
  const tier = SAGA_DISCOUNT_TIERS.findLast(
    (tier) => distinctEpisodes >= tier.distinctEpisodes,
  );
  if (tier === undefined) {
    return null;
  }

  const base = sum(sagaLines.map((line) => line.price));
  // Exact with the current prices; rounding to the nearest cent keeps amounts
  // whole should prices or rates change.
  const amount = Math.round((base * tier.percent) / 100);

  return { distinctEpisodes, percent: tier.percent, base, amount };
}

function sum(amounts: readonly number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
