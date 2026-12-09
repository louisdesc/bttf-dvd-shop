import { describe, expect, it } from "vitest";
import { createRecognizer, editDistance, type KnownFilm } from "./recognition";

// Best-known first, as in the catalogue.
const films: KnownFilm[] = [
  {
    id: "Q25188",
    title: "Inception",
    year: 2010,
    aliases: ["Origine"],
  },
  {
    id: "Q91540",
    title: "Retour vers le futur",
    year: 1985,
    aliases: ["Back to the Future"],
  },
  {
    id: "Q186341",
    title: "King Kong",
    year: 2005,
    aliases: [],
  },
  {
    id: "Q309153",
    title: "King Kong",
    year: 1933,
    aliases: [],
  },
  {
    id: "Q47703",
    title: "Le Bon, la Brute et le Truand",
    year: 1966,
    aliases: ["The Good, the Bad and the Ugly"],
  },
];

const recognize = createRecognizer(films);

describe("createRecognizer", () => {
  it.each([
    ["Inception", "Q25188"],
    ["Origine", "Q25188"],
    ["The Good, the Bad and the Ugly", "Q47703"],
    ["le bon la brute et le truand", "Q47703"],
    ["LE BON, LA BRUTE ET LE TRUAND !", "Q47703"],
  ])("finds a film by any of its titles: %j", (title, filmId) => {
    expect(recognize(title)).toEqual({ kind: "film", filmId, homonyms: [] });
  });

  it.each([
    ["Back to the Future Part II", "Q109331"],
    ["Retour vers le futur 3", "Q230552"],
  ])("finds a saga episode however it is numbered: %j", (title, filmId) => {
    expect(recognize(title)).toEqual({ kind: "film", filmId, homonyms: [] });
  });

  it("picks the best-known of the films sharing a title, and names the others", () => {
    expect(recognize("King Kong")).toEqual({
      kind: "film",
      filmId: "Q186341",
      homonyms: ["Q309153"],
    });
  });

  it.each([["King Kong (1933)"], ["King Kong 1933"]])(
    "picks a film by its year: %j",
    (title) => {
      expect(recognize(title)).toEqual({
        kind: "film",
        filmId: "Q309153",
        homonyms: ["Q186341"],
      });
    },
  );

  it("suggests the film a typo is close to, without picking it", () => {
    expect(recognize("Inceptio")).toEqual({
      kind: "unknown",
      suggestion: "Q25188",
    });
  });

  it.each([["La chèvre"], ["Kong"], ["Back to the Future 4"]])(
    "knows nothing of a film outside the catalogue: %j",
    (title) => {
      expect(recognize(title)).toMatchObject({ kind: "unknown" });
    },
  );

  it("suggests nothing when no title is close", () => {
    expect(recognize("La chèvre")).toEqual({
      kind: "unknown",
      suggestion: null,
    });
  });
});

describe("editDistance", () => {
  it.each([
    ["inception", "inception", 0],
    ["inceptoin", "inception", 2],
    ["incepton", "inception", 1],
    ["", "kong", 4],
  ])("counts the edits from %j to %j", (a, b, edits) => {
    expect(editDistance(a, b)).toBe(edits);
  });
});
