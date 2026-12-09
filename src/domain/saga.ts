import { SAGA_FILM_IDS, type SagaEpisode } from "./catalog";
import { normalizeTitle } from "./title";

const EPISODE_BY_FILM_ID = new Map<string, SagaEpisode>(
  Object.entries(SAGA_FILM_IDS).map(([episode, filmId]) => [
    filmId,
    Number(episode) as SagaEpisode,
  ]),
);

/** The saga episode a catalogue film is, if any. */
export function sagaEpisodeOf(filmId: string): SagaEpisode | undefined {
  return EPISODE_BY_FILM_ID.get(filmId);
}

/**
 * The English or French title of the saga, then optionally one word naming
 * the episode, itself optionally preceded by "part". Applied to a normalized
 * title. The space before the numeral is optional, as in "future2".
 */
const SAGA_TITLE =
  /^(?:back to the future|retour vers le futur)(?: ?(?:part ?)?(?<numeral>\S+))?$/;

const EPISODE_BY_NUMERAL = new Map<string, SagaEpisode>([
  ["1", 1],
  ["i", 1],
  ["2", 2],
  ["ii", 2],
  ["3", 3],
  ["iii", 3],
]);

/**
 * Tells which saga episode a typed title names, if any.
 *
 * Ignoring case, accents, punctuation and extra spaces, a saga title reads
 * "Back to the Future" or "Retour vers le futur", optionally followed by the
 * episode number in Arabic (1 to 3) or Roman (I to III) numerals, itself
 * optionally preceded by "Part", as in the official titles of the sequels
 * ("Back to the Future Part II"). The number may be stuck to the word before
 * it ("Back to the Future2"). Without a number, it is the first film, whose
 * actual title is "Back to the Future".
 *
 * Every other title names no episode, including episodes that do not exist
 * ("Back to the Future 4").
 */
export function sagaEpisodeFromTitle(title: string): SagaEpisode | undefined {
  const match = SAGA_TITLE.exec(normalizeTitle(title));
  if (match === null) {
    return undefined;
  }
  const numeral = match.groups?.numeral;
  return numeral === undefined ? 1 : EPISODE_BY_NUMERAL.get(numeral);
}
