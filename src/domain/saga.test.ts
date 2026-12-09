import { describe, expect, it } from "vitest";
import { sagaEpisodeFromTitle, sagaEpisodeOf } from "./saga";

describe("sagaEpisodeOf", () => {
  it.each([
    ["Q91540", 1],
    ["Q109331", 2],
    ["Q230552", 3],
  ])("knows the catalogue film %s as episode %i", (filmId, episode) => {
    expect(sagaEpisodeOf(filmId)).toBe(episode);
  });

  it("finds no episode in another film", () => {
    expect(sagaEpisodeOf("Q25188")).toBeUndefined();
  });
});

describe("sagaEpisodeFromTitle", () => {
  describe("recognizes a Back to the Future episode", () => {
    it.each([
      ["Back to the Future 1", 1],
      ["Back to the Future 2", 2],
      ["Back to the Future 3", 3],
    ])("numbered in Arabic numerals: %j", (title, episode) => {
      expect(sagaEpisodeFromTitle(title)).toBe(episode);
    });

    it.each([
      ["Back to the Future I", 1],
      ["Back to the Future II", 2],
      ["Back to the Future III", 3],
    ])("numbered in Roman numerals: %j", (title, episode) => {
      expect(sagaEpisodeFromTitle(title)).toBe(episode);
    });

    it.each([
      ["Back to the Future Part II", 2],
      ["Back to the Future Part III", 3],
      ["Back to the Future part 2", 2],
    ])("named after its official title: %j", (title, episode) => {
      expect(sagaEpisodeFromTitle(title)).toBe(episode);
    });

    it.each([
      ["Retour vers le futur", 1],
      ["Retour vers le futur 2", 2],
      ["Retour vers le Futur III", 3],
    ])("named after its French title: %j", (title, episode) => {
      expect(sagaEpisodeFromTitle(title)).toBe(episode);
    });

    it("as the first film when the title has no number", () => {
      expect(sagaEpisodeFromTitle("Back to the Future")).toBe(1);
    });

    it.each([
      ["back to the future 2", 2],
      ["BACK TO THE FUTURE III", 3],
      ["Back  to   the Future 1", 1],
      ["Back to the Future: Part II", 2],
      ["Back-to-the-Future 3", 3],
      ["- Back to the Future 1", 1],
      ["Back to the Future 2.", 2],
      ["Rétour vers le futur 2", 2],
    ])(
      "whatever the case, accents, punctuation or spacing: %j",
      (title, episode) => {
        expect(sagaEpisodeFromTitle(title)).toBe(episode);
      },
    );

    it.each([
      ["Back to the Future2", 2],
      ["Back to the FutureIII", 3],
      ["Back to the Future Part2", 2],
    ])("with the number stuck to the title: %j", (title, episode) => {
      expect(sagaEpisodeFromTitle(title)).toBe(episode);
    });
  });

  describe("names no episode for any other title", () => {
    it.each([
      ["La chèvre"],
      ["Le Bon, la Brute et le Truand"],
      ["The Making of Back to the Future"],
      ["Back to the Future: The Ride"],
    ])("a different film: %j", (title) => {
      expect(sagaEpisodeFromTitle(title)).toBeUndefined();
    });

    it.each([["Back to the Future 4"], ["Back to the Future 0"]])(
      "an episode that does not exist: %j",
      (title) => {
        expect(sagaEpisodeFromTitle(title)).toBeUndefined();
      },
    );

    it.each([
      ["Back to the Futur 2"],
      ["Back to the Future Part"],
      ["Back to the Future 1 2"],
      ["Back to the Future (1985)"],
      ["Back to the Futures"],
      ["BackToTheFuture 2"],
    ])("a title that does not follow the saga pattern: %j", (title) => {
      expect(sagaEpisodeFromTitle(title)).toBeUndefined();
    });
  });
});
