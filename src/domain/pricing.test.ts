import { describe, expect, it } from "vitest";
import { SAGA_FILM_IDS, type SagaEpisode } from "./catalog";
import { nextDiscountTier, priceCart, type CartLine } from "./pricing";

const saga = (episode: SagaEpisode, quantity = 1): CartLine => ({
  filmId: SAGA_FILM_IDS[episode],
  quantity,
});

const other = (filmId: string, quantity = 1): CartLine => ({
  filmId,
  quantity,
});

describe("priceCart", () => {
  it("prices an empty cart at zero", () => {
    expect(priceCart([])).toEqual({
      lines: [],
      quantity: 0,
      subtotal: 0,
      discount: null,
      total: 0,
    });
  });

  it("sells a saga DVD 15 €", () => {
    expect(priceCart([saga(2)]).total).toBe(1500);
  });

  it("sells any other DVD 20 €", () => {
    expect(priceCart([other("Q25188")]).total).toBe(2000);
  });

  it("details each line with its quantity and undiscounted price", () => {
    const cart = [
      { ...other("Q25188", 2), title: "Inception" },
      { ...saga(3), title: "Retour vers le futur 3" },
    ];

    expect(priceCart(cart)).toMatchObject({
      lines: [
        {
          filmId: "Q25188",
          title: "Inception",
          quantity: 2,
          episode: null,
          unitPrice: 2000,
          price: 4000,
        },
        {
          filmId: "Q230552",
          title: "Retour vers le futur 3",
          quantity: 1,
          episode: 3,
          unitPrice: 1500,
          price: 1500,
        },
      ],
      quantity: 3,
      subtotal: 5500,
    });
  });

  describe("saga discount", () => {
    it("is not granted for a single episode, even bought several times", () => {
      const quote = priceCart([saga(1, 3)]);

      expect(quote.discount).toBeNull();
      expect(quote.total).toBe(4500);
    });

    it("takes 10 % off for two different episodes", () => {
      const quote = priceCart([saga(1), saga(3)]);

      expect(quote.discount).toEqual({
        distinctEpisodes: 2,
        percent: 10,
        base: 3000,
        amount: 300,
      });
      expect(quote.total).toBe(2700);
    });

    it("takes 20 % off for three different episodes, not 10 % + 20 %", () => {
      const quote = priceCart([saga(1), saga(2), saga(3)]);

      expect(quote.discount).toEqual({
        distinctEpisodes: 3,
        percent: 20,
        base: 4500,
        amount: 900,
      });
      expect(quote.total).toBe(3600);
    });

    it("applies to every saga DVD, copies of the same episode included", () => {
      const quote = priceCart([saga(1), saga(2, 2)]);

      expect(quote.discount).toMatchObject({ base: 4500, amount: 450 });
      expect(quote.total).toBe(4050);
    });

    it("leaves other films at full price", () => {
      const quote = priceCart([saga(1), saga(2), other("Q25188")]);

      expect(quote.subtotal).toBe(5000);
      expect(quote.discount).toMatchObject({ base: 3000, amount: 300 });
      expect(quote.total).toBe(4700);
    });

    it("is not granted for other films only, however many", () => {
      const quote = priceCart([other("Q25188", 2), other("Q47703")]);

      expect(quote.discount).toBeNull();
      expect(quote.total).toBe(6000);
    });

    it("ignores an episode left in the cart with no DVD", () => {
      expect(priceCart([saga(1), saga(2, 0)]).discount).toBeNull();
    });
  });
});

describe("nextDiscountTier", () => {
  const next = (...cart: CartLine[]) => nextDiscountTier(priceCart(cart));

  it("is none without a saga DVD", () => {
    expect(next()).toBeUndefined();
    expect(next(other("Q25188"))).toBeUndefined();
  });

  it("counts the episodes still missing for the next discount", () => {
    expect(next(saga(1, 2))).toEqual({ missing: 1, percent: 10 });
    expect(next(saga(1), saga(3))).toEqual({ missing: 1, percent: 20 });
  });

  it("is none once the cart has the best discount", () => {
    expect(next(saga(1), saga(2), saga(3))).toBeUndefined();
  });

  it("ignores an episode left in the cart with no DVD", () => {
    expect(next(saga(1), saga(2, 0))).toEqual({ missing: 1, percent: 10 });
  });
});
