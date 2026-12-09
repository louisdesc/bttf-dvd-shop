/**
 * What the shop sells, and at which price.
 *
 * Amounts are integers in euro cents, so that every computation is exact.
 */

/** An amount of money in euro cents: 1500 is 15,00 €. */
export type Cents = number;

/** The three films of the Back to the Future saga, in release order. */
export type SagaEpisode = 1 | 2 | 3;

/**
 * The saga films by episode. The catalogue identifies each film by its
 * Wikidata identifier, which therefore serves as product reference.
 */
export const SAGA_FILM_IDS = {
  1: "Q91540",
  2: "Q109331",
  3: "Q230552",
} as const satisfies Record<SagaEpisode, string>;

export const SAGA_DVD_PRICE: Cents = 1500;

export const OTHER_DVD_PRICE: Cents = 2000;

/**
 * Discount on every saga DVD of the basket, depending on how many different
 * episodes it holds. Sorted by threshold. Tiers do not add up: only the
 * highest one reached applies.
 */
export const SAGA_DISCOUNT_TIERS = [
  { distinctEpisodes: 2, percent: 10 },
  { distinctEpisodes: 3, percent: 20 },
] as const;
