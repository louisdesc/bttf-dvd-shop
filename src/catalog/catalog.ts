import "server-only";
import type { CartFilm } from "@/cart/cart";
import { editDistance } from "@/domain/recognition";
import { normalizeTitle } from "@/domain/title";
import films from "./films.json";

/**
 * The films the shop sells, best-known first: a snapshot of Wikidata and
 * Wikipedia written by `npm run catalog:update`. It stays on the server: pages
 * pass on only what they display.
 */
export interface Film {
  /** Wikidata identifier, which also serves as product reference. */
  id: string;
  /** French title, or English when the film has none. */
  title: string;
  /** Title in the film's own language, when it differs. */
  originalTitle: string | null;
  year: number | null;
  /** Running time in minutes. */
  runtime: number | null;
  genres: string[];
  directors: string[];
  /** The best-known actors, at most four. */
  cast: string[];
  /** Other titles the film is known by. */
  aliases: string[];
  /** Introduction of the French Wikipedia article. */
  summary: string | null;
  poster: { url: string; width: number; height: number } | null;
  /** Title of the French Wikipedia article, the summary's source. */
  wikipedia: string | null;
  /** Number of Wikipedia languages with an article on the film. */
  sitelinks: number;
}

export const FILMS: readonly Film[] = films;

const FILM_BY_ID = new Map(FILMS.map((film) => [film.id, film]));

export function getFilm(id: string): Film | undefined {
  return FILM_BY_ID.get(id);
}

/** Genres worth filtering by: those of at least 25 films, by name. */
export const GENRES: readonly string[] = (() => {
  const counts = new Map<string, number>();
  for (const genre of FILMS.flatMap((film) => film.genres)) {
    counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= 25)
    .map(([genre]) => genre)
    .sort((a, b) => a.localeCompare(b, "fr"));
})();

export const SORTS = {
  relevance: "Pertinence",
  title: "Titre",
  newest: "Les plus récents",
  oldest: "Les plus anciens",
} as const;

export type Sort = keyof typeof SORTS;

export interface Search {
  /** Words to find in a title, a director's or an actor's name. */
  query?: string;
  genre?: string;
  sort?: Sort;
  /** 1-based. */
  page?: number;
}

export const PAGE_SIZE = 24;

/**
 * The films matching a search, one page of them, and how many in all. By
 * relevance, the best matches come first, then the best-known films; without
 * words to search, relevance is fame.
 */
export function searchFilms({
  query = "",
  genre,
  sort = "relevance",
  page = 1,
}: Search) {
  const ranked =
    normalizeTitle(query) === ""
      ? FILMS.map((film) => ({ film }))
      : matchFilms(query);
  const films = ranked
    .filter(({ film }) => genre === undefined || film.genres.includes(genre))
    .map(({ film }) => film);
  if (sort !== "relevance") {
    films.sort(COMPARE[sort]);
  }

  const pageCount = Math.max(1, Math.ceil(films.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    films: films.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    total: films.length,
    page: current,
    pageCount,
  };
}

/** A film offered as the customer types, and why when it is not its title. */
export interface Suggestion {
  id: string;
  title: string;
  year: number | null;
  poster: string | null;
  /** The other title, director or actor that matched, if any. */
  hint: string | null;
}

/**
 * The films to offer as the customer types: the best matches, completed with
 * titles a typo or two away when there are few.
 */
export function suggestFilms(query: string, count: number): Suggestion[] {
  const matches = matchFilms(query).slice(0, count);
  const close = closeFilms(query, count).filter(
    (film) => !matches.some((match) => match.film.id === film.id),
  );
  return [...matches, ...close.map((film) => ({ film, hint: null }))]
    .slice(0, count)
    .map(({ film, hint }) => ({
      id: film.id,
      title: film.title,
      year: film.year,
      poster: film.poster?.url ?? null,
      hint: hint ?? null,
    }));
}

/**
 * How well a film matches, from best to worst: its title is the query,
 * starts with it, or has a word starting with it; then another of its titles
 * starts with it; then a word of another title, or of a director's or actor's
 * name, starts with it (both rank alike, as some other titles name a person:
 * "Munich, un film de Steven Spielberg"); last, a film whose names hold every
 * word of the query, in any order. Case, accents and punctuation do not
 * matter.
 */
const Rank = {
  Title: 0,
  TitleStart: 1,
  TitleWord: 2,
  OtherTitle: 3,
  OtherWord: 4,
  AllWords: 5,
} as const;

type Rank = (typeof Rank)[keyof typeof Rank];

interface Match {
  film: Film;
  rank: Rank;
  hint: string | null;
}

/** The films that match a query, best matches first, then best-known. */
function matchFilms(query: string): Match[] {
  const key = normalizeTitle(query);
  if (key === "") {
    return [];
  }
  return FILMS.flatMap((film) => matchFilm(film, key) ?? []).sort(
    (a, b) => a.rank - b.rank, // A stable sort: fame breaks ties.
  );
}

function matchFilm(film: Film, key: string): Match | undefined {
  const names = NAMES.get(film.id)!;
  const match = (rank: Rank, hint: string | null = null) => ({
    film,
    rank,
    hint,
  });
  if (names.title === key) return match(Rank.Title);
  if (names.title.startsWith(key)) return match(Rank.TitleStart);
  if (hasWordStarting(names.title, key)) return match(Rank.TitleWord);
  const other = names.others.find(({ name }) => name.startsWith(key));
  if (other) return match(Rank.OtherTitle, other.text);
  // A person's name makes the clearer hint, so it is looked for first.
  const word =
    names.people.find(({ name }) => hasWordStarting(name, key)) ??
    names.others.find(({ name }) => hasWordStarting(name, key));
  if (word) return match(Rank.OtherWord, word.text);
  const words = key.split(" ");
  if (words.every((word) => hasWordStarting(names.all, word))) {
    return match(Rank.AllWords);
  }
  return undefined;
}

function hasWordStarting(text: string, start: string): boolean {
  return ` ${text}`.includes(` ${start}`);
}

/**
 * Films whose title starts like the query, but for a typo per four
 * characters: what the customer may have meant. None for a query shorter
 * than four characters, which too many titles start like.
 */
export function closeFilms(query: string, count: number): Film[] {
  const key = normalizeTitle(query);
  const allowedEdits = Math.floor(key.length / 4);
  if (allowedEdits === 0) {
    return [];
  }
  return FILMS.map((film) => {
    const names = NAMES.get(film.id)!;
    const edits = Math.min(
      ...[names.title, ...names.others.map(({ name }) => name)].map((name) =>
        prefixDistance(key, name),
      ),
    );
    return { film, edits };
  })
    .filter(({ edits }) => edits <= allowedEdits)
    .sort((a, b) => a.edits - b.edits)
    .slice(0, count)
    .map(({ film }) => film);
}

/** The edits that turn the start of a name into the query. */
function prefixDistance(key: string, name: string): number {
  return Math.min(
    ...[key.length - 1, key.length, key.length + 1].map((length) =>
      editDistance(key, name.slice(0, length)),
    ),
  );
}

/** Each film's names, normalized for matching, with their text to show. */
const NAMES = new Map(
  FILMS.map((film) => {
    const named = (text: string) => ({ text, name: normalizeTitle(text) });
    const others = film.aliases.map(named);
    const people = [...film.directors, ...film.cast].map(named);
    return [
      film.id,
      {
        title: normalizeTitle(film.title),
        others,
        people,
        all: [film.title, ...film.aliases, ...film.directors, ...film.cast]
          .map(normalizeTitle)
          .join(" "),
      },
    ];
  }),
);

const byTitle = new Intl.Collator("fr");

const COMPARE: Record<
  Exclude<Sort, "relevance">,
  (a: Film, b: Film) => number
> = {
  title: (a, b) => byTitle.compare(a.title, b.title),
  newest: (a, b) => (b.year ?? 0) - (a.year ?? 0),
  oldest: (a, b) => (a.year ?? Infinity) - (b.year ?? Infinity),
};

/**
 * Films close to a given one: those sharing the most genres with it, the
 * best-known first among equals.
 */
export function similarFilms(film: Film, count: number): Film[] {
  const shared = (other: Film) =>
    other.genres.filter((genre) => film.genres.includes(genre)).length;
  return FILMS.filter((other) => other.id !== film.id && shared(other) > 0)
    .map((other) => ({ other, score: shared(other) }))
    .sort((a, b) => b.score - a.score) // Stable: popularity order holds.
    .slice(0, count)
    .map(({ other }) => other);
}

/** What the cart keeps of a film, to show it without the catalogue. */
export function toCartFilm(film: Film): CartFilm {
  return {
    filmId: film.id,
    title: film.title,
    year: film.year,
    poster: film.poster?.url ?? null,
  };
}
