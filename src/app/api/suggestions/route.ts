import type { NextRequest } from "next/server";
import { suggestFilms } from "@/catalog/catalog";

/** Enough for any title, and keeps the work of one request bounded. */
const MAX_LENGTH = 100;
/** As many as fit under the field without scrolling, on a laptop screen. */
const COUNT = 6;

/**
 * The films to offer as the customer types in the catalogue's search field:
 * `GET /api/suggestions?q=retour` answers a list of suggestions, as JSON.
 */
export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  return Response.json(suggestFilms(query.slice(0, MAX_LENGTH), COUNT));
}
