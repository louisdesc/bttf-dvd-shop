import { describe, expect, it } from "vitest";
import { readBasket } from "./basket";
import { createRecognizer } from "./recognition";

// A few catalogue films, best-known first, among them titles that start with
// a number.
const recognize = createRecognizer([
  { id: "Q44578", title: "Titanic", year: 1997, aliases: [] },
  { id: "Q62721520", title: "1917", year: 2019, aliases: [] },
  { id: "Q131390", title: "300", year: 2006, aliases: [] },
  { id: "Q222867", title: "2 Fast 2 Furious", year: 2003, aliases: [] },
  { id: "Q229633", title: "3 Idiots", year: 2009, aliases: [] },
  {
    id: "Q47703",
    title: "Le Bon, la Brute et le Truand",
    year: 1966,
    aliases: ["The Good, the Bad and the Ugly"],
  },
]);

const read = (text: string) => readBasket(text, recognize);

/** What a line reads as, without its recognition details. */
const reading = (text: string) =>
  read(text).map(({ title, quantity, recognition }) => ({
    title,
    quantity,
    filmId: recognition.kind === "film" ? recognition.filmId : null,
  }));

describe("readBasket", () => {
  it("reads one film per line, in order, numbering the lines as typed", () => {
    expect(read("Back to the Future 2\n\nLa chèvre")).toEqual([
      {
        line: 1,
        typed: "Back to the Future 2",
        title: "Back to the Future 2",
        quantity: 1,
        recognition: { kind: "film", filmId: "Q109331", homonyms: [] },
      },
      {
        line: 3,
        typed: "La chèvre",
        title: "La chèvre",
        quantity: 1,
        recognition: { kind: "unknown", suggestion: null },
      },
    ]);
  });

  it.each([
    ["an empty text", ""],
    ["a text made of blank lines", "\n   \n\t\n"],
  ])("returns an empty basket for %s", (_, text) => {
    expect(read(text)).toEqual([]);
  });

  it("trims each line and skips blank ones", () => {
    expect(read("\n  La chèvre  \n\n\tLes Visiteurs\t\n")).toMatchObject([
      { line: 2, typed: "La chèvre" },
      { line: 4, typed: "Les Visiteurs" },
    ]);
  });

  it.each([
    ["Unix", "\n"],
    ["Windows", "\r\n"],
    ["classic Mac OS", "\r"],
  ])("splits lines on %s line breaks", (_, lineBreak) => {
    expect(
      read(`La chèvre${lineBreak}Les Visiteurs`).map((line) => line.title),
    ).toEqual(["La chèvre", "Les Visiteurs"]);
  });

  it("lists a film as many times as it is typed", () => {
    expect(reading("Titanic\nTitanic")).toEqual([
      { title: "Titanic", quantity: 1, filmId: "Q44578" },
      { title: "Titanic", quantity: 1, filmId: "Q44578" },
    ]);
  });

  it("keeps a title containing commas as a single film", () => {
    expect(reading("Le Bon, la Brute et le Truand")).toEqual([
      { title: "Le Bon, la Brute et le Truand", quantity: 1, filmId: "Q47703" },
    ]);
  });

  it.each([
    "2 x Titanic",
    "2x Titanic",
    "2 × Titanic",
    "Titanic x2",
    "Titanic ×2",
    "Titanic x 2",
    "Titanic (x2)",
    "2 Titanic",
  ])("reads a quantity: %j", (text) => {
    expect(reading(text)).toEqual([
      { title: "Titanic", quantity: 2, filmId: "Q44578" },
    ]);
  });

  it("reads a quantity of a saga episode, apart from its number", () => {
    expect(reading("2 x Retour vers le futur 3\nBack to the Future 2")).toEqual(
      [
        { title: "Retour vers le futur 3", quantity: 2, filmId: "Q230552" },
        { title: "Back to the Future 2", quantity: 1, filmId: "Q109331" },
      ],
    );
  });

  it.each([
    ["1917", "Q62721520"],
    ["300", "Q131390"],
    ["2 Fast 2 Furious", "Q222867"],
    ["3 Idiots", "Q229633"],
  ])("reads a title starting with a number as a title: %j", (text, filmId) => {
    expect(reading(text)).toEqual([{ title: text, quantity: 1, filmId }]);
  });

  it("orders an explicit quantity of a film outside the catalogue", () => {
    expect(reading("2 x La chèvre")).toEqual([
      { title: "La chèvre", quantity: 2, filmId: null },
    ]);
  });

  it("reads a leading number as part of an unknown title", () => {
    expect(reading("2 La chèvre")).toEqual([
      { title: "2 La chèvre", quantity: 1, filmId: null },
    ]);
  });

  it("reads no quantity of zero", () => {
    expect(reading("0 x Titanic")).toEqual([
      { title: "0 x Titanic", quantity: 1, filmId: null },
    ]);
  });

  it.each(["- Titanic", "• Titanic", "* Titanic", "1. Titanic", "2) Titanic"])(
    "reads a line pasted from a list: %j",
    (text) => {
      expect(reading(text)).toEqual([
        { title: "Titanic", quantity: 1, filmId: "Q44578" },
      ]);
    },
  );

  it("reads a numbered list line with a quantity", () => {
    expect(reading("3. 2 x Titanic")).toEqual([
      { title: "Titanic", quantity: 2, filmId: "Q44578" },
    ]);
  });

  it("drops the list marker from a title outside the catalogue", () => {
    expect(reading("- La chèvre")).toEqual([
      { title: "La chèvre", quantity: 1, filmId: null },
    ]);
  });
});
