import { describe, expect, it } from "vitest";
import { readBasket } from "./basket";
import { priceCart } from "./pricing";
import { createRecognizer } from "./recognition";

// The few catalogue films the scenarios need, best-known first.
const recognize = createRecognizer([
  {
    id: "Q47703",
    title: "Le Bon, la Brute et le Truand",
    year: 1966,
    aliases: ["The Good, the Bad and the Ugly"],
  },
]);

/**
 * Prices a typed basket the way the shop does: each recognized title adds
 * its catalogue film, and an unknown one is ordered outside the catalogue,
 * at the price of any film other than the saga.
 */
function priceTypedBasket(text: string) {
  return priceCart(
    readBasket(text, recognize).map(({ title, quantity, recognition }) => ({
      filmId:
        recognition.kind === "film" ? recognition.filmId : `custom:${title}`,
      quantity,
    })),
  );
}

/** Whole scenarios, from the text typed by the customer to the total. */
describe("pricing a typed basket", () => {
  it.each([
    {
      scenario: "a single episode costs 15 €",
      basket: ["Back to the Future 1"],
      total: 1500,
    },
    {
      scenario: "two different episodes cost 27 €",
      basket: ["Back to the Future 1", "Back to the Future 3"],
      total: 2700, // (15 + 15) × 0.9
    },
    {
      scenario: "the three episodes cost 36 €",
      basket: [
        "Back to the Future 1",
        "Back to the Future 2",
        "Back to the Future 3",
      ],
      total: 3600, // (15 + 15 + 15) × 0.8
    },
    {
      scenario: "the three episodes plus a copy of one cost 48 €",
      basket: [
        "Back to the Future 1",
        "Back to the Future 2",
        "Back to the Future 3",
        "Back to the Future 2",
      ],
      total: 4800, // (15 + 15 + 15 + 15) × 0.8
    },
    {
      scenario: "the three episodes plus another film cost 56 €",
      basket: [
        "Back to the Future 1",
        "Back to the Future 2",
        "Back to the Future 3",
        "La chèvre",
      ],
      total: 5600, // (15 + 15 + 15) × 0.8 + 20
    },
    {
      scenario: "the same basket, with a quantity, costs 48 € too",
      basket: [
        "Back to the Future 1",
        "2 x Back to the Future 2",
        "Back to the Future 3",
      ],
      total: 4800, // (15 + 2 × 15 + 15) × 0.8
    },
    {
      scenario: "a list pasted with its bullets reads the same: 56 €",
      basket: [
        "- Back to the Future 1",
        "- Back to the Future 2",
        "- Back to the Future 3",
        "- La chèvre",
      ],
      total: 5600,
    },
    {
      scenario: "a loosely typed basket of two episodes and a film costs 47 €",
      basket: [
        "  back to the future part II",
        "",
        "BACK TO THE FUTURE",
        "Le Bon, la Brute et le Truand",
      ],
      total: 4700, // (15 + 15) × 0.9 + 20
    },
  ])("$scenario", ({ basket, total }) => {
    expect(priceTypedBasket(basket.join("\n")).total).toBe(total);
  });
});
