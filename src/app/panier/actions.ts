"use server";

import type { CartFilm } from "@/cart/cart";
import { FILMS, getFilm, toCartFilm } from "@/catalog/catalog";
import { readBasket } from "@/domain/basket";
import { createRecognizer } from "@/domain/recognition";

const recognize = createRecognizer(FILMS);

/** Enough for any real basket, and keeps the work of one request bounded. */
const MAX_LENGTH = 10_000;

export interface RecognizedLine {
  /** Its number in the typed text, counting from 1. */
  line: number;
  /** The line as the customer typed it. */
  typed: string;
  /** The title it names, without list marker or quantity. */
  title: string;
  quantity: number;
  /** The catalogue film it names, if any. */
  film: CartFilm | null;
  /** A catalogue film close to an unknown title, to offer instead. */
  suggestion: CartFilm | null;
  /** Other catalogue films with the same title, to offer instead. */
  homonyms: CartFilm[];
}

/**
 * Tells which catalogue film each line of a typed basket names. Runs on the
 * server, where the catalogue is: the browser never downloads it whole.
 */
export async function recognizeBasket(text: string): Promise<RecognizedLine[]> {
  if (typeof text !== "string" || text.length > MAX_LENGTH) {
    throw new Error("Le panier saisi est trop long.");
  }
  return readBasket(text, recognize).map(
    ({ line, typed, title, quantity, recognition }) =>
      recognition.kind === "film"
        ? {
            line,
            typed,
            title,
            quantity,
            film: cartFilm(recognition.filmId),
            suggestion: null,
            homonyms: recognition.homonyms.map(cartFilm),
          }
        : {
            line,
            typed,
            title,
            quantity,
            film: null,
            suggestion:
              recognition.suggestion === null
                ? null
                : cartFilm(recognition.suggestion),
            homonyms: [],
          },
  );
}

function cartFilm(id: string): CartFilm {
  return toCartFilm(getFilm(id)!);
}
