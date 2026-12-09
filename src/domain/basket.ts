import type { Recognition } from "./recognition";

/** A line of a typed basket, once read. */
export interface BasketLine {
  /** Its number in the typed text, counting from 1, blank lines included. */
  line: number;
  /** The line as typed, without the spaces around it. */
  typed: string;
  /** The title it names, without list marker or quantity. */
  title: string;
  /** How many DVDs of that film it orders. */
  quantity: number;
  recognition: Recognition;
}

/** One way of reading a line: a title, and how many copies of it. */
interface Reading {
  title: string;
  quantity: number;
}

/** "- ", "• " or "1. " at the start of a line pasted from a list. */
const LIST_MARKER = /^(?:[-*•‣◦–—]|\d{1,3}[.)])\s+/u;

/** "2 x Titanic", "2× Titanic", "Titanic x2", "Titanic (×2)". */
const EXPLICIT_QUANTITY = [
  /^(?<quantity>\d{1,2})\s*[x×]\s+(?<title>\S.*)$/iu,
  /^(?<title>.*\S)\s+[x×]\s*(?<quantity>\d{1,2})$/iu,
  /^(?<title>.*\S)\s*\(\s*[x×]\s*(?<quantity>\d{1,2})\s*\)$/iu,
];

/** "2 Titanic": only a quantity if what follows is a known title. */
const LEADING_NUMBER = /^(?<quantity>\d{1,2})\s+(?<title>\S.*)$/u;

/**
 * Reads a basket typed as text, one film per line, with the help of
 * `recognize`, which tells which catalogue film a title names.
 *
 * Lines are trimmed and blank ones skipped. Commas do not separate films:
 * titles may contain them ("Le Bon, la Brute et le Truand"). A film bought
 * twice is written on two lines, or with a quantity: "2 x Titanic",
 * "Titanic x2". A list pasted with its bullets or numbers reads the same.
 *
 * Titles may start with a number ("1917", "300", "2 Fast 2 Furious"), so the
 * whole line, list marker aside, is tried as a title first. Only if it names
 * no film is it read with a quantity. A line that names no film at
 * all is ordered outside the catalogue; its quantity counts only when it is
 * explicit ("2 x La chèvre"): "2 La chèvre" could be a title.
 */
export function readBasket(
  text: string,
  recognize: (title: string) => Recognition,
): BasketLine[] {
  return basketLines(text).map(({ line, typed }) => {
    for (const reading of readingsOf(typed)) {
      const recognition = recognize(reading.title);
      if (recognition.kind === "film") {
        return { line, typed, ...reading, recognition };
      }
    }
    const fallback = fallbackReading(typed);
    return { line, typed, ...fallback, recognition: recognize(fallback.title) };
  });
}

/** The non-blank lines of a text, trimmed, with their line numbers. */
export function basketLines(text: string): { line: number; typed: string }[] {
  return text
    .split(/\r\n|\r|\n/)
    .map((typed, index) => ({ line: index + 1, typed: typed.trim() }))
    .filter(({ typed }) => typed !== "");
}

/** The ways a line can be read, most literal first. */
function readingsOf(typed: string): Reading[] {
  const unmarked = withoutListMarker(typed);
  const readings: Reading[] = [{ title: unmarked, quantity: 1 }];
  if (unmarked !== typed) {
    readings.push({ title: typed, quantity: 1 });
  }
  const explicit = explicitQuantity(unmarked);
  if (explicit) {
    readings.push(explicit);
  }
  const leading = matchQuantity(LEADING_NUMBER, unmarked);
  if (leading) {
    readings.push(leading);
  }
  return readings;
}

/** How a line that names no catalogue film is ordered. */
function fallbackReading(typed: string): Reading {
  const unmarked = withoutListMarker(typed);
  return explicitQuantity(unmarked) ?? { title: unmarked, quantity: 1 };
}

function withoutListMarker(typed: string): string {
  const unmarked = typed.replace(LIST_MARKER, "");
  return unmarked === "" ? typed : unmarked;
}

function explicitQuantity(text: string): Reading | undefined {
  for (const pattern of EXPLICIT_QUANTITY) {
    const reading = matchQuantity(pattern, text);
    if (reading) {
      return reading;
    }
  }
  return undefined;
}

function matchQuantity(pattern: RegExp, text: string): Reading | undefined {
  const groups = pattern.exec(text)?.groups;
  if (groups === undefined) {
    return undefined;
  }
  const quantity = Number(groups.quantity);
  return quantity >= 1 ? { title: groups.title!.trim(), quantity } : undefined;
}
