import { describe, expect, it } from "vitest";
import {
  addToCart,
  customFilm,
  isCustomFilm,
  parseStoredCart,
  removeFromCart,
  setQuantity,
  type CartFilm,
} from "./cart";

const inception: CartFilm = {
  filmId: "Q25188",
  title: "Inception",
  year: 2010,
  poster: null,
};

const jaws: CartFilm = {
  filmId: "Q189505",
  title: "Les Dents de la mer",
  year: 1975,
  poster: null,
};

describe("addToCart", () => {
  it("adds a film on a new line, after the others", () => {
    expect(addToCart(addToCart([], inception), jaws)).toEqual([
      { ...inception, quantity: 1 },
      { ...jaws, quantity: 1 },
    ]);
  });

  it("adds copies of a film already in the cart to its line", () => {
    expect(addToCart(addToCart([], inception), inception, 2)).toEqual([
      { ...inception, quantity: 3 },
    ]);
  });

  it("holds at most 99 copies of a film", () => {
    expect(addToCart([{ ...inception, quantity: 98 }], inception, 5)).toEqual([
      { ...inception, quantity: 99 },
    ]);
  });
});

describe("setQuantity", () => {
  it("changes how many copies of one film the cart holds", () => {
    const cart = [
      { ...inception, quantity: 1 },
      { ...jaws, quantity: 1 },
    ];

    expect(setQuantity(cart, jaws.filmId, 4)).toEqual([
      { ...inception, quantity: 1 },
      { ...jaws, quantity: 4 },
    ]);
  });

  it.each([
    [0, 1],
    [-3, 1],
    [2.7, 2],
    [150, 99],
  ])("keeps %d copies between 1 and 99: %d", (quantity, kept) => {
    expect(
      setQuantity([{ ...inception, quantity: 1 }], "Q25188", quantity),
    ).toEqual([{ ...inception, quantity: kept }]);
  });
});

describe("removeFromCart", () => {
  it("removes a film's line, whatever its quantity", () => {
    const cart = [
      { ...inception, quantity: 3 },
      { ...jaws, quantity: 1 },
    ];

    expect(removeFromCart(cart, inception.filmId)).toEqual([
      { ...jaws, quantity: 1 },
    ]);
  });
});

describe("customFilm", () => {
  it("orders a title outside the catalogue", () => {
    const film = customFilm("La chèvre");

    expect(film).toEqual({
      filmId: "custom:la chevre",
      title: "La chèvre",
      year: null,
      poster: null,
    });
    expect(isCustomFilm(film.filmId)).toBe(true);
    expect(isCustomFilm(inception.filmId)).toBe(false);
  });

  it("gives the same reference to the same title however it is typed", () => {
    expect(customFilm("LA CHEVRE").filmId).toBe(customFilm("La chèvre").filmId);
  });
});

describe("parseStoredCart", () => {
  it("reads back a saved cart", () => {
    const cart = [{ ...inception, quantity: 2 }];

    expect(parseStoredCart(JSON.stringify(cart))).toEqual(cart);
  });

  it.each([
    ["nothing saved", null],
    ["text that is not JSON", "{oops"],
    ["JSON that is not a list", '{"filmId":"Q25188"}'],
  ])("starts an empty cart from %s", (_, stored) => {
    expect(parseStoredCart(stored)).toEqual([]);
  });

  it("drops the lines that do not have the expected shape", () => {
    const stored = JSON.stringify([
      { ...inception, quantity: 2 },
      { ...jaws, quantity: 0 },
      { filmId: "Q1", quantity: 1 },
      "Inception",
    ]);

    expect(parseStoredCart(stored)).toEqual([{ ...inception, quantity: 2 }]);
  });
});
