/**
 * Rebuilds src/catalog/films.json, the films the shop sells.
 *
 * The catalogue holds the 1000 best-known films, measured by the number of
 * Wikipedia languages with an article about them, plus the Back to the Future
 * trilogy whatever its rank. Facts come from Wikidata, the summary from French
 * Wikipedia and the poster from English Wikipedia. No API key is needed.
 *
 * Run with `npm run catalog:update` (ten to thirty minutes, depending on the
 * services' rate limits), then review the diff.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CATALOGUE_SIZE = 1000;
const SAGA_FILM_IDS = ["Q91540", "Q109331", "Q230552"];
const OUTPUT = new URL("../src/catalog/films.json", import.meta.url);

// Wikimedia asks automated clients to identify themselves.
const USER_AGENT = "bttf-dvd-shop/0.1 (catalogue script)";

// Replies are kept a day: a rerun after a failure is quick, and spares the
// services.
const CACHE = join(tmpdir(), "bttf-dvd-shop-catalogue");
const CACHE_AGE = 24 * 60 * 60 * 1000;

interface CatalogueFilm {
  id: string;
  title: string;
  originalTitle: string | null;
  year: number | null;
  runtime: number | null;
  genres: string[];
  directors: string[];
  cast: string[];
  /** Other titles the film is known by, to recognize it in a typed list. */
  aliases: string[];
  summary: string | null;
  poster: { url: string; width: number; height: number } | null;
  wikipedia: string | null;
  sitelinks: number;
}

type Row = Record<string, string | undefined>;
type WikipediaPage = Record<string, unknown> & { title: string };

async function main() {
  const ids = await topFilmIds();
  console.log(`${ids.length} films`);

  // One query at a time: the query service limits each client's load.
  const base = await baseFacts(ids);
  const genres = await labelsOf(ids, "wdt:P136");
  const directors = await labelsOf(ids, "wdt:P57");
  const cast = await castOf(ids);
  const titles = await titlesOf(ids);
  const frArticles = base.flatMap((row) => row.frArticle ?? []);
  const enArticles = base.flatMap((row) => row.enArticle ?? []);
  const summaries = await frenchSummaries(frArticles);
  const posters = await englishPosters(enArticles);

  const films = base.map((row): CatalogueFilm => {
    const id = entityId(row.film);
    const title = row.label ?? id;
    const known = titles.get(id) ?? { originals: [], aliases: [] };
    const originalTitle = pickOriginalTitle(known.originals, row.enLabel);
    return {
      id,
      title,
      originalTitle:
        originalTitle && originalTitle !== title ? originalTitle : null,
      year: row.year ? Number(row.year) : null,
      runtime: row.runtime ? Math.round(Number(row.runtime)) : null,
      genres: shopGenres(genres.get(id) ?? [], row.animated === "true"),
      directors: (directors.get(id) ?? []).sort(),
      cast: cast.get(id) ?? [],
      aliases: unique([row.enLabel, ...known.originals, ...known.aliases])
        .filter((alias) => alias !== title)
        .sort(),
      summary: (row.frArticle && summaries.get(row.frArticle)) || null,
      poster: (row.enArticle && posters.get(row.enArticle)) || null,
      wikipedia: row.frArticle ?? null,
      sitelinks: Number(row.sitelinks),
    };
  });

  films.sort((a, b) => b.sitelinks - a.sitelinks || a.id.localeCompare(b.id));
  await writeFile(OUTPUT, `${JSON.stringify(films, null, 2)}\n`);
  console.log(`Wrote ${films.length} films to ${OUTPUT.pathname}`);
}

/** The best-known films first, the saga included. */
async function topFilmIds(): Promise<string[]> {
  const rows = await sparql(`
    SELECT DISTINCT ?film ?sitelinks WHERE {
      VALUES ?class { wd:Q11424 wd:Q24869 wd:Q29168811 wd:Q202866 }
      ?film wdt:P31 ?class ; wikibase:sitelinks ?sitelinks .
      FILTER(?sitelinks >= 40)
    }
    ORDER BY DESC(?sitelinks) ?film
    LIMIT ${CATALOGUE_SIZE * 2}`);
  const top = unique(rows.map((row) => entityId(row.film))).slice(
    0,
    CATALOGUE_SIZE,
  );
  return unique([...top, ...SAGA_FILM_IDS]);
}

function baseFacts(ids: string[]): Promise<Row[]> {
  return sparqlForFilms(
    ids,
    (films) => `
    SELECT ?film ?sitelinks ?label ?enLabel ?animated ?frArticle ?enArticle
           (MIN(YEAR(?date)) AS ?year) (MIN(?minutes) AS ?runtime)
    WHERE {
      VALUES ?film { ${films} }
      ?film wikibase:sitelinks ?sitelinks .
      # A title shared by many languages is only given once, as "mul".
      OPTIONAL { ?film rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
      OPTIONAL { ?film rdfs:label ?mul FILTER(LANG(?mul) = "mul") }
      OPTIONAL { ?film rdfs:label ?en FILTER(LANG(?en) = "en") }
      BIND(COALESCE(?fr, ?mul, ?en) AS ?label)
      BIND(COALESCE(?en, ?mul) AS ?enLabel)
      BIND(EXISTS {
        VALUES ?animation { wd:Q202866 wd:Q29168811 }
        ?film wdt:P31 ?animation .
      } AS ?animated)
      OPTIONAL { ?film wdt:P577 ?date }
      OPTIONAL {
        ?film p:P2047/psv:P2047 [ wikibase:quantityAmount ?minutes ;
                                  wikibase:quantityUnit wd:Q7727 ] .
      }
      OPTIONAL {
        ?frPage schema:about ?film ;
                schema:isPartOf <https://fr.wikipedia.org/> ;
                schema:name ?frArticle .
      }
      OPTIONAL {
        ?enPage schema:about ?film ;
                schema:isPartOf <https://en.wikipedia.org/> ;
                schema:name ?enArticle .
      }
    }
    GROUP BY ?film ?sitelinks ?label ?enLabel ?animated ?frArticle ?enArticle`,
  );
}

/** French names of the entities a property points to, such as genres. */
async function labelsOf(
  ids: string[],
  property: string,
): Promise<Map<string, string[]>> {
  const rows = await sparqlForFilms(
    ids,
    (films) => `
    SELECT ?film ?name WHERE {
      VALUES ?film { ${films} }
      ?film ${property} ?item .
      ${nameOf("item")}
    }`,
  );
  return groupBy(rows, (row) => row.name);
}

/**
 * The first four actors of each film, or voice actors for an animated film.
 * Wikidata keeps a film's cast in the order of its credits, which SPARQL does
 * not preserve: the entities are read through the Wikidata API instead.
 */
async function castOf(ids: string[]): Promise<Map<string, string[]>> {
  const films = await wikidataEntities(ids, { props: "claims" });
  const actorIds = new Map<string, string[]>();
  for (const [id, film] of films) {
    const claims = (film.claims ?? {}) as Record<string, Statement[]>;
    const statements = claims.P161?.length ? claims.P161 : (claims.P725 ?? []);
    actorIds.set(
      id,
      unique(
        statements
          .filter((statement) => statement.rank !== "deprecated")
          .flatMap((statement) => statement.mainsnak.datavalue?.value.id ?? []),
      ).slice(0, 4),
    );
  }

  const actors = await wikidataEntities(unique([...actorIds.values()].flat()), {
    props: "labels",
    languages: "fr",
    // French name, else the one shared by many languages, else English.
    languagefallback: "1",
  });
  const cast = new Map<string, string[]>();
  for (const [id, actorsOfFilm] of actorIds) {
    cast.set(
      id,
      actorsOfFilm.flatMap((actor) => {
        const labels = actors.get(actor)?.labels as
          Record<string, { value: string }> | undefined;
        return labels?.fr?.value ?? [];
      }),
    );
  }
  return cast;
}

interface Statement {
  rank: "preferred" | "normal" | "deprecated";
  mainsnak: { datavalue?: { value: { id: string } } };
}

/** Entities read through the Wikidata API, 50 per request. */
async function wikidataEntities(
  ids: string[],
  params: Record<string, string>,
): Promise<Map<string, Record<string, unknown>>> {
  const entities = new Map<string, Record<string, unknown>>();
  for (const batch of chunks(ids, 50)) {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.search = new URLSearchParams({
      action: "wbgetentities",
      format: "json",
      ids: batch.join("|"),
      ...params,
    }).toString();
    const body = await fetchJson<{
      entities: Record<string, Record<string, unknown>>;
    }>(url);
    for (const [id, entity] of Object.entries(body.entities)) {
      entities.set(id, entity);
    }
  }
  console.log(`  ${entities.size} entities`);
  return entities;
}

async function titlesOf(
  ids: string[],
): Promise<Map<string, { originals: string[]; aliases: string[] }>> {
  const rows = await sparqlForFilms(
    ids,
    (films) => `
    SELECT ?film ?original ?alias WHERE {
      VALUES ?film { ${films} }
      { ?film wdt:P1476 ?original }
      UNION
      {
        ?film skos:altLabel ?alias
        FILTER(LANG(?alias) IN ("fr", "en", "mul"))
      }
    }`,
  );
  const titles = new Map<string, { originals: string[]; aliases: string[] }>();
  for (const row of rows) {
    const id = entityId(row.film);
    const known = titles.get(id) ?? { originals: [], aliases: [] };
    if (row.original) known.originals.push(row.original);
    if (row.alias) known.aliases.push(row.alias);
    titles.set(id, known);
  }
  return titles;
}

/** The name of an entity in French, else its default or English name. */
function nameOf(variable: string): string {
  return `
    OPTIONAL { ?${variable} rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
    OPTIONAL { ?${variable} rdfs:label ?mul FILTER(LANG(?mul) = "mul") }
    OPTIONAL { ?${variable} rdfs:label ?en FILTER(LANG(?en) = "en") }
    BIND(COALESCE(?fr, ?mul, ?en) AS ?name)
    FILTER(BOUND(?name))`;
}

/** The title in the film's own language: the English one when it has one. */
function pickOriginalTitle(
  originals: string[],
  englishLabel: string | undefined,
): string | null {
  if (englishLabel && originals.includes(englishLabel)) return englishLabel;
  return unique(originals).sort()[0] ?? null;
}

/**
 * The shop's genres, and the Wikidata genres that belong to each, in French
 * or English. Wikidata has hundreds of genres, labelled "film ou téléfilm
 * d'aventure" or "drame historique": a film takes every shop genre one of its
 * genres matches, and genres too specific to match any are left out.
 */
const SHOP_GENRES: [string, RegExp][] = [
  ["Action", /\baction\b/],
  ["Arts martiaux", /arts martiaux|martial/],
  ["Aventure", /aventure|adventure/],
  ["Biographie", /biograph/],
  ["Catastrophe", /catastrophe|disaster/],
  ["Comédie", /comédie|comedy/],
  ["Documentaire", /documentaire|documentary/],
  ["Drame", /drame|drama/],
  ["Espionnage", /espionnage|\bspy\b/],
  ["Familial", /famil|enfants|children/],
  ["Fantastique", /fantastique|fantasy|conte de fées|fairy/],
  ["Guerre", /guerre|\bwar\b/],
  ["Historique", /histori/],
  ["Horreur", /horreur|horror|épouvante/],
  ["Musical", /musical|musique|\bmusic\b/],
  ["Policier", /policier|criminel|\bcrime|gangster|\bnoir\b|casse|heist/],
  ["Romance", /amour|romanti|romance/],
  [
    "Science-fiction",
    /science-fiction|science fiction|dystop|apocalyp|voyage dans le temps|time travel|space opera|cyberpunk/,
  ],
  ["Sport", /sport/],
  ["Super-héros", /super-?héros|superhero/],
  ["Thriller", /thriller|suspense|énigme|mystery/],
  ["Western", /western/],
];

function shopGenres(labels: string[], animated: boolean): string[] {
  const genres = SHOP_GENRES.filter(([, pattern]) =>
    labels.some((label) => pattern.test(label.toLowerCase())),
  ).map(([genre]) => genre);
  return animated ? ["Animation", ...genres].sort() : genres;
}

/** The introduction of each French article, cut to a few sentences. */
async function frenchSummaries(
  articles: string[],
): Promise<Map<string, string>> {
  const summaries = new Map<string, string>();
  // The API returns at most 20 introductions per request.
  for (const batch of chunks(articles, 20)) {
    const pages = await wikipedia("fr", {
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      exlimit: "20",
      titles: batch.join("|"),
    });
    for (const page of pages) {
      if (typeof page.extract === "string" && page.extract.trim()) {
        summaries.set(page.title, shorten(page.extract));
      }
    }
  }
  return summaries;
}

/** The image that illustrates each English article: the film's poster. */
async function englishPosters(
  articles: string[],
): Promise<Map<string, CatalogueFilm["poster"]>> {
  const posters = new Map<string, CatalogueFilm["poster"]>();
  for (const batch of chunks(articles, 50)) {
    const pages = await wikipedia("en", {
      prop: "pageimages",
      piprop: "thumbnail",
      pithumbsize: "600",
      // Posters are not free: English Wikipedia shows them as fair use.
      pilicense: "any",
      pilimit: "50",
      titles: batch.join("|"),
    });
    for (const page of pages) {
      const thumbnail = page.thumbnail as
        { source: string; width: number; height: number } | undefined;
      if (thumbnail && thumbnail.height > thumbnail.width) {
        posters.set(page.title, {
          url: thumbnail.source.split("?")[0]!,
          width: thumbnail.width,
          height: thumbnail.height,
        });
      }
    }
  }
  return posters;
}

/** Whole paragraphs, until the text is long enough to tell the story. */
function shorten(extract: string): string {
  const paragraphs = extract
    .split("\n")
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  let summary = paragraphs[0]!;
  for (const paragraph of paragraphs.slice(1)) {
    if (summary.length >= 400) break;
    summary += `\n\n${paragraph}`;
  }
  return summary;
}

/** Runs a query on a few films at a time, to stay within the time limit. */
async function sparqlForFilms(
  ids: string[],
  query: (films: string) => string,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (const batch of chunks(ids, 100)) {
    const started = Date.now();
    rows.push(
      ...(await sparql(query(batch.map((id) => `wd:${id}`).join(" ")))),
    );
    console.log(`  ${rows.length} rows (${Date.now() - started} ms)`);
  }
  return rows;
}

async function sparql(query: string): Promise<Row[]> {
  const results = await sparqlResults(query);
  return results.bindings.map((binding) =>
    Object.fromEntries(
      Object.entries(binding).map(([key, { value }]) => [key, value]),
    ),
  );
}

interface SparqlResults {
  bindings: Record<string, { value: string }>[];
}

async function sparqlResults(query: string): Promise<SparqlResults> {
  const reply = await fetchJson<{ results: SparqlResults }>(
    "https://query.wikidata.org/sparql",
    {
      method: "POST",
      headers: {
        Accept: "application/sparql-results+json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ query }),
    },
  );
  return reply.results;
}

async function wikipedia(
  language: "fr" | "en",
  params: Record<string, string>,
): Promise<WikipediaPage[]> {
  const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    ...params,
  }).toString();
  const { query } = await fetchJson<{ query: { pages: WikipediaPage[] } }>(url);
  return query.pages;
}

/**
 * Fetches a JSON reply with the script's user agent, from the cache when it
 * holds a recent copy. When a service is busy or asks to slow down, waits as
 * long as it says, or longer at each attempt, and retries. So does it when
 * a query runs out of time: the reply may then have a 200 status, but an
 * error message cuts it short.
 */
async function fetchJson<T>(url: string | URL, init: RequestInit = {}) {
  const file = join(
    CACHE,
    createHash("sha256")
      .update(`${url} ${init.body ?? ""}`)
      .digest("hex"),
  );
  try {
    if (Date.now() - (await stat(file)).mtimeMs < CACHE_AGE) {
      return JSON.parse(await readFile(file, "utf8")) as T;
    }
  } catch {
    // Not in the cache yet.
  }

  for (let attempt = 1; ; attempt++) {
    // Wikimedia asks clients to space out their requests.
    await pause(1000);
    const response = await fetch(url, {
      ...init,
      headers: { ...init.headers, "User-Agent": USER_AGENT },
    });
    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    if ((!response.ok && !retryable) || (retryable && attempt === 5)) {
      throw new Error(`${response.status} ${response.statusText} on ${url}`);
    }
    if (response.ok) {
      const text = await response.text();
      try {
        const reply = JSON.parse(text) as T;
        await mkdir(CACHE, { recursive: true });
        await writeFile(file, text);
        return reply;
      } catch (error) {
        if (attempt === 5) throw error;
      }
    }
    const retryAfter = Number(response.headers.get("Retry-After"));
    const seconds = retryAfter > 0 ? retryAfter : attempt * 15;
    console.log(`  ${response.status}: retrying in ${seconds} s`);
    await pause(seconds * 1000);
  }
}

function pause(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function groupBy(
  rows: Row[],
  value: (row: Row) => string | undefined,
): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const row of rows) {
    const id = entityId(row.film);
    const item = value(row);
    if (item === undefined) continue;
    const group = groups.get(id) ?? [];
    if (!group.includes(item)) group.push(item);
    groups.set(id, group);
  }
  return groups;
}

function entityId(uri: string | undefined): string {
  return uri!.slice(uri!.lastIndexOf("/") + 1);
}

function unique<T>(values: (T | null | undefined)[]): T[] {
  return [...new Set(values)].filter((value): value is T => value != null);
}

function chunks<T>(values: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(values.length / size) }, (_, index) =>
    values.slice(index * size, (index + 1) * size),
  );
}

await main();
