/**
 * How a link anywhere on the site opens the block that adds films by text:
 * it leads to the cart page with a request in its address, which the block
 * takes on arrival, then removes, so that the next link opens it again. Being
 * a plain link, it also works opened in a new tab.
 */

const NAME = "ajout";
const VALUE = "texte";

/** The cart page, with the block that adds films by text open. */
export const LIST_ENTRY_HREF = `/panier?${NAME}=${VALUE}`;

/** Whether the query of an address asks for the block. */
export function asksForListEntry(query: URLSearchParams): boolean {
  return query.get(NAME) === VALUE;
}

/** The query of an address without that request, as it comes after "?". */
export function withoutListEntryRequest(query: URLSearchParams): string {
  const rest = new URLSearchParams(query);
  rest.delete(NAME);
  return rest.toString();
}

/** The icon of the block and of the links to it: lines of text. */
export function ListIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M4 6h16M4 11h16M4 16h10" />
    </svg>
  );
}
