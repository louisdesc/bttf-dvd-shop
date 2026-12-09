import { SAGA_FILM_IDS } from "./catalog";
import { sagaEpisodeFromTitle } from "./saga";
import { normalizeTitle } from "./title";

/** What recognizing a title needs to know about a catalogue film. */
export interface KnownFilm {
  id: string;
  title: string;
  year: number | null;
  /** Other titles the film is known by: original, English, alternative. */
  aliases: readonly string[];
}

export type Recognition =
  /** A catalogue film, and the other films sharing its title, if any. */
  | { kind: "film"; filmId: string; homonyms: string[] }
  /** Not in the catalogue, possibly with a close catalogue film to suggest. */
  | { kind: "unknown"; suggestion: string | null };

/**
 * Builds a function that tells which catalogue film a typed title names.
 *
 * A saga title is recognized by its pattern, however it is numbered. Any
 * other title must match one of a film's titles exactly, once normalized
 * (case, accents and punctuation do not matter). Several films may share a
 * title, as remakes do: the best-known one wins, unless the year follows the
 * title ("King Kong (1933)"). Either way, the others are given as homonyms,
 * so that the customer can pick another. Films are expected best-known first.
 *
 * A title that matches no film is unknown. If a catalogue title is only a
 * typo or two away, it is suggested, but never picked on the customer's
 * behalf: a suggestion only changes the cart once accepted.
 */
export function createRecognizer(films: readonly KnownFilm[]) {
  const filmIdByTitle = new Map<string, string>();
  // Every film known by a title, best-known first, and the title that a
  // "title year" key stands for.
  const filmIdsByTitle = new Map<string, string[]>();
  const titleOfDated = new Map<string, string>();
  for (const film of films) {
    for (const title of [film.title, ...film.aliases]) {
      const key = normalizeTitle(title);
      if (key === "") continue;
      addOnce(filmIdByTitle, key, film.id);
      const sameTitle = filmIdsByTitle.get(key) ?? [];
      if (!sameTitle.includes(film.id)) {
        filmIdsByTitle.set(key, [...sameTitle, film.id]);
      }
      if (film.year !== null) {
        const dated = `${key} ${film.year}`;
        addOnce(filmIdByTitle, dated, film.id);
        addOnce(titleOfDated, dated, key);
      }
    }
  }

  /** The other films known by the title that found this film. */
  function homonymsOf(filmId: string, key: string): string[] {
    const title = filmIdsByTitle.get(key)?.includes(filmId)
      ? key
      : titleOfDated.get(key);
    const sameTitle = title === undefined ? [] : filmIdsByTitle.get(title);
    return (sameTitle ?? []).filter((id) => id !== filmId);
  }

  return function recognize(title: string): Recognition {
    const episode = sagaEpisodeFromTitle(title);
    if (episode !== undefined) {
      return { kind: "film", filmId: SAGA_FILM_IDS[episode], homonyms: [] };
    }
    const key = normalizeTitle(title);
    const filmId = filmIdByTitle.get(key);
    if (filmId !== undefined) {
      return { kind: "film", filmId, homonyms: homonymsOf(filmId, key) };
    }
    return { kind: "unknown", suggestion: closestFilm(key, filmIdByTitle) };
  };
}

function addOnce(map: Map<string, string>, key: string, value: string) {
  if (!map.has(key)) {
    map.set(key, value);
  }
}

/**
 * The film whose title is the fewest edits away from the typed one, if it is
 * close enough to be a typo: one edit per five characters, at most.
 */
function closestFilm(
  key: string,
  filmIdByTitle: ReadonlyMap<string, string>,
): string | null {
  const allowedEdits = Math.floor(key.length / 5);
  let closest: string | null = null;
  let fewestEdits = allowedEdits + 1;
  for (const [title, filmId] of filmIdByTitle) {
    if (Math.abs(title.length - key.length) >= fewestEdits) continue;
    const edits = editDistance(key, title);
    if (edits < fewestEdits) {
      closest = filmId;
      fewestEdits = edits;
    }
  }
  return closest;
}

/** How many single-character insertions, deletions or substitutions. */
export function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length]!;
}
