/**
 * Puts a title in a canonical form, so that two ways of typing it compare
 * equal: lower case, accents dropped, and each run of characters that are
 * neither letters nor digits replaced with a single space.
 *
 * "Back to the Future: Part II" becomes "back to the future part ii", and
 * "La Chèvre" becomes "la chevre".
 */
export function normalizeTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
