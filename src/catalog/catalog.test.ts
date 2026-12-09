import { describe, expect, it, vi } from "vitest";
import { SAGA_FILM_IDS } from "@/domain/catalog";
import {
  FILMS,
  GENRES,
  PAGE_SIZE,
  closeFilms,
  getFilm,
  searchFilms,
  similarFilms,
  suggestFilms,
  toCartFilm,
} from "./catalog";

const SAGA = Object.values(SAGA_FILM_IDS);
const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const ids = (films: readonly { id: string }[]) => films.map((film) => film.id);

// The guard against importing the catalogue in the browser has nothing to
// guard in a test.
vi.mock("server-only", () => ({}));

describe("the catalogue", () => {
  it("sells the whole saga", () => {
    for (const id of Object.values(SAGA_FILM_IDS)) {
      expect(getFilm(id)?.title).toMatch(/^Retour vers le futur/);
    }
  });

  it("lists each film once, best-known first", () => {
    expect(new Set(FILMS.map((film) => film.id)).size).toBe(FILMS.length);
    const sitelinks = FILMS.map((film) => film.sitelinks);
    expect(sitelinks).toEqual(sitelinks.toSorted((a, b) => b - a));
  });

  it("offers genres shared by many films, in alphabetical order", () => {
    expect(GENRES.length).toBeGreaterThan(5);
    expect(GENRES).toEqual(GENRES.toSorted((a, b) => a.localeCompare(b, "fr")));
  });
});

describe("searchFilms", () => {
  it("returns the first page of the whole catalogue by default", () => {
    const result = searchFilms({});

    expect(result.total).toBe(FILMS.length);
    expect(result.films).toEqual(FILMS.slice(0, PAGE_SIZE));
    expect(result.page).toBe(1);
    expect(result.pageCount).toBe(Math.ceil(FILMS.length / PAGE_SIZE));
  });

  it("finds films by title, whatever the case and accents", () => {
    const { films } = searchFilms({ query: "RETOUR vers le FUTÛR" });

    expect(ids(films).slice(0, 3)).toEqual(SAGA);
  });

  it("finds films by their original or English title", () => {
    const { films } = searchFilms({ query: "back to the future" });

    expect(ids(films).slice(0, 3)).toEqual(SAGA);
  });

  it("finds films by director or actor", () => {
    expect(ids(searchFilms({ query: "zemeckis" }).films)).toEqual(
      expect.arrayContaining(SAGA),
    );
    expect(ids(searchFilms({ query: "michael j fox" }).films)).toEqual(
      expect.arrayContaining(SAGA),
    );
  });

  it("ranks the exact title first, then titles starting with the query", () => {
    const { films } = searchFilms({ query: "titanic" });

    expect(films[0]).toMatchObject({ title: "Titanic", year: 1997 });
    const starts = films.map((film) =>
      normalize(film.title).startsWith("titanic"),
    );
    expect(starts).toEqual(starts.toSorted((a, b) => Number(b) - Number(a)));
  });

  it("matches words from their start only", () => {
    // "art" is in "Spartacus" and "Shining", but starts none of their words.
    expect(
      searchFilms({ query: "art" }).films.every((film) =>
        /(^|[^\p{L}])art/iu.test(
          [film.title, ...film.aliases, ...film.directors, ...film.cast].join(
            " ",
          ),
        ),
      ),
    ).toBe(true);
  });

  it("keeps only the films of a genre", () => {
    const genre = GENRES[0]!;
    const { films, total } = searchFilms({ genre });

    expect(total).toBeGreaterThan(0);
    expect(films.every((film) => film.genres.includes(genre))).toBe(true);
  });

  it("finds nothing for words no film has", () => {
    expect(searchFilms({ query: "zzzz qqqq" })).toMatchObject({
      films: [],
      total: 0,
      page: 1,
      pageCount: 1,
    });
  });

  it.each([
    ["newest", (a: number, b: number) => a >= b],
    ["oldest", (a: number, b: number) => a <= b],
  ] as const)("sorts by year, %s first", (sort, inOrder) => {
    const years = searchFilms({ sort }).films.flatMap(
      (film) => film.year ?? [],
    );

    expect(
      years.every((year, i) => i === 0 || inOrder(years[i - 1]!, year)),
    ).toBe(true);
  });

  it("brings a page number out of range back within the results", () => {
    const { pageCount } = searchFilms({});

    expect(searchFilms({ page: 9999 }).page).toBe(pageCount);
    expect(searchFilms({ page: -1 }).page).toBe(1);
  });
});

describe("suggestFilms", () => {
  it("offers the best matches as the customer types", () => {
    expect(suggestFilms("retour vers le f", 3)).toEqual([
      {
        id: SAGA_FILM_IDS[1],
        title: "Retour vers le futur",
        year: 1985,
        poster: getFilm(SAGA_FILM_IDS[1])!.poster!.url,
        hint: null,
      },
      expect.objectContaining({ id: SAGA_FILM_IDS[2], hint: null }),
      expect.objectContaining({ id: SAGA_FILM_IDS[3], hint: null }),
    ]);
  });

  it("says which other title, director or actor matched", () => {
    expect(suggestFilms("back to the fu", 1)).toEqual([
      expect.objectContaining({
        id: SAGA_FILM_IDS[1],
        hint: "Back to the Future",
      }),
    ]);
    expect(suggestFilms("zemeckis", 8)).toContainEqual(
      expect.objectContaining({
        id: SAGA_FILM_IDS[1],
        hint: "Robert Zemeckis",
      }),
    );
  });

  it("ranks a person's films by fame, even one with the name in a title", () => {
    // Wikidata also calls Munich "Munich, un film de Steven Spielberg".
    const munich = FILMS.find(({ title }) => title === "Munich")!;
    expect(munich.aliases).toContain("Munich, un film de Steven Spielberg");

    const suggestions = suggestFilms("spielberg", 6);
    expect(suggestions.map(({ hint }) => hint)).toEqual(
      Array(6).fill("Steven Spielberg"),
    );
    expect(ids(suggestions)).not.toContain(munich.id);
  });

  it("completes with titles a typo away", () => {
    expect(ids(suggestFilms("retour vers le fitur", 3))).toEqual(SAGA);
  });

  it("suggests nothing for a blank query", () => {
    expect(suggestFilms("  ", 8)).toEqual([]);
  });
});

describe("closeFilms", () => {
  it.each([
    ["Inceptoin", "Inception"],
    ["Retour vers le fitur", "Retour vers le futur"],
  ])("finds what %j may have meant: %j", (query, title) => {
    expect(closeFilms(query, 3).map((film) => film.title)).toContain(title);
  });

  it("guesses nothing from fewer than four characters", () => {
    expect(closeFilms("ret", 3)).toEqual([]);
  });
});

describe("similarFilms", () => {
  it("finds films sharing the most genres, best-known first among equals", () => {
    const film = getFilm(SAGA_FILM_IDS[1])!;
    const shared = (other: (typeof FILMS)[number]) =>
      other.genres.filter((genre) => film.genres.includes(genre)).length;

    const similar = similarFilms(film, 6);

    expect(similar).toHaveLength(6);
    expect(similar).not.toContainEqual(film);
    const scores = similar.map(shared);
    expect(scores).toEqual(scores.toSorted((a, b) => b - a));
    expect(scores.at(-1)).toBeGreaterThan(0);
    for (const [i, other] of similar.entries()) {
      const next = similar[i + 1];
      if (next && shared(next) === shared(other)) {
        expect(FILMS.indexOf(other)).toBeLessThan(FILMS.indexOf(next));
      }
    }
  });
});

describe("toCartFilm", () => {
  it("keeps what the cart shows of a film", () => {
    const film = getFilm(SAGA_FILM_IDS[1])!;

    expect(toCartFilm(film)).toEqual({
      filmId: film.id,
      title: film.title,
      year: film.year,
      poster: film.poster?.url ?? null,
    });
  });
});
