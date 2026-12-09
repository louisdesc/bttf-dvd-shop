"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { recognizeBasket, type RecognizedLine } from "@/app/panier/actions";
import { customFilm, type CartFilm, type CartItem } from "@/cart/cart";
import { useCart } from "@/cart/use-cart";
import { PosterThumbnail } from "@/components/poster";
import { SAGA_FILM_IDS, type SagaEpisode } from "@/domain/catalog";
import {
  nextDiscountTier,
  priceCart,
  unitPriceOf,
  type CartLine,
} from "@/domain/pricing";
import { sagaEpisodeOf } from "@/domain/saga";
import { formatEuros, formatPercent } from "@/lib/format";
import {
  asksForListEntry,
  ListIcon,
  withoutListEntryRequest,
} from "./list-entry-link";
import styles from "./list-entry.module.css";

/** How long typing must pause before the list is read again. */
const READ_DELAY_MS = 300;

const PLACEHOLDER = [
  "Back to the Future 1",
  "Retour vers le futur 2",
  "2 x Titanic",
  "La chèvre",
].join("\n");

/**
 * Adds films typed or pasted as text, one per line. The block opens on
 * demand. Each line is read on the server while the customer types, and what
 * it was understood as is shown, with the price, before anything enters the
 * cart.
 *
 * The text stays the single source of the list: picking a suggested title or
 * another film of the same name rewrites the line, and adding reads the text.
 *
 * Links elsewhere, such as the mini cart's, open it too: see `LIST_ENTRY_HREF`.
 */
export function ListEntry() {
  const { items, add } = useCart();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // The last reading of the text, and the text it read.
  const [reading, setReading] = useState<{
    text: string;
    lines: RecognizedLine[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const [adding, startAdding] = useTransition();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const focusAfterRender = useRef<"textarea" | "toggle" | null>(null);
  const id = useId();

  useEffect(() => {
    if (text.trim() === "") {
      return;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const lines = await recognizeBasket(text);
        if (!stale) {
          setReading({ text, lines });
          setError(null);
        }
      } catch {
        if (!stale) {
          setError("La liste n’a pas pu être lue. Réessayez.");
        }
      }
    }, READ_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [text]);

  // Waits for the element to be rendered: a link opens the block before its
  // first rendering is done.
  useEffect(() => {
    const target =
      focusAfterRender.current === "textarea"
        ? textarea.current
        : focusAfterRender.current === "toggle"
          ? toggle.current
          : null;
    if (target) {
      target.focus();
      focusAfterRender.current = null;
    }
  }, [open]);

  function show(next: boolean) {
    if (next && open) {
      textarea.current?.focus();
      return;
    }
    focusAfterRender.current = next ? "textarea" : "toggle";
    setOpen(next);
    if (next) {
      setAdded(null);
    }
  }

  function addList() {
    if (text.trim() === "" || adding) {
      return;
    }
    startAdding(async () => {
      try {
        const lines =
          reading?.text === text ? reading.lines : await recognizeBasket(text);
        for (const line of lines) {
          add(filmOf(line), line.quantity);
        }
        setAdded(lines.reduce((sum, line) => sum + line.quantity, 0));
        setText("");
        setReading(null);
        setError(null);
        focusAfterRender.current = "toggle";
        setOpen(false);
      } catch {
        setError("La liste n’a pas pu être ajoutée. Réessayez.");
      }
    });
  }

  /**
   * Replaces a line of the text with another title, keeping its quantity.
   * Does nothing if the line was edited since it was read.
   */
  function rewriteLine(line: RecognizedLine, title: string) {
    const rows = text.split(/\r\n|\r|\n/);
    if (rows[line.line - 1]?.trim() !== line.typed) {
      return;
    }
    rows[line.line - 1] =
      line.quantity > 1 ? `${line.quantity} x ${title}` : title;
    setText(rows.join("\n"));
  }

  function appendLine(title: string) {
    const trimmed = text.replace(/\s+$/, "");
    setText(trimmed === "" ? title : `${trimmed}\n${title}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      addList();
    }
  }

  // Always rendered, so that screen readers announce what it comes to say.
  const status = (
    <p className={styles.added} role="status">
      {added !== null &&
        `${added} DVD ajouté${added > 1 ? "s" : ""} au panier.`}
    </p>
  );

  // In both renderings below, at the same place, so that it stays mounted.
  const opener = (
    <Suspense>
      <OpenWhenAsked onAsk={() => show(true)} />
    </Suspense>
  );

  if (!open) {
    return (
      <div>
        {opener}
        <button
          ref={toggle}
          type="button"
          className={`button button-secondary ${styles.toggle}`}
          onClick={() => show(true)}
        >
          <ListIcon />
          Ajouter des films par texte
        </button>
        {status}
      </div>
    );
  }

  const lines = text.trim() === "" ? null : (reading?.lines ?? null);
  const upToDate = reading?.text === text;
  const rowCount = Math.max(6, text.split(/\r\n|\r|\n/).length);

  return (
    <div>
      {opener}
      <section
        className={styles.panel}
        aria-labelledby={`${id}-title`}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            show(false);
          }
        }}
      >
        <div className={styles.head}>
          <div className={styles.intro}>
            <h2 id={`${id}-title`} className={styles.title}>
              Ajouter des films par texte
            </h2>
            <p className={styles.muted}>
              Un film par ligne, en français ou en anglais. Chaque ligne est
              vérifiée pendant la frappe&nbsp;; rien n’entre dans le panier
              avant votre confirmation.
            </p>
          </div>
          <button
            type="button"
            className={`button button-secondary ${styles.close}`}
            onClick={() => show(false)}
          >
            <CloseIcon />
            Fermer
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.editor}>
            <label htmlFor={`${id}-text`} className={styles.label}>
              Votre liste de films
            </label>
            <div className={styles.field}>
              <div ref={gutter} className={styles.gutter} aria-hidden="true">
                {Array.from({ length: rowCount }, (_, index) => (
                  <span key={index}>{index + 1}</span>
                ))}
              </div>
              <textarea
                ref={textarea}
                id={`${id}-text`}
                className={styles.textarea}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onScroll={(event) => {
                  if (gutter.current) {
                    gutter.current.scrollTop = event.currentTarget.scrollTop;
                  }
                }}
                onKeyDown={onKeyDown}
                placeholder={PLACEHOLDER}
                rows={6}
                wrap="off"
                spellCheck={false}
                aria-describedby={`${id}-tips`}
              />
            </div>
            <ul id={`${id}-tips`} className={styles.tips}>
              <li>
                «&nbsp;2 x Titanic&nbsp;» ou «&nbsp;Titanic x2&nbsp;» pour
                plusieurs exemplaires.
              </li>
              <li>
                L’année départage deux films du même titre&nbsp;: «&nbsp;King
                Kong (1933)&nbsp;».
              </li>
              <li>Une liste à puces ou numérotée se colle telle quelle.</li>
            </ul>
          </div>

          <div className={styles.analysis}>
            <div className={styles.analysisHead}>
              <h3 className={styles.analysisTitle}>
                Ce que nous avons compris
              </h3>
              <p className={styles.count} aria-live="polite">
                {lines && upToDate ? countOf(lines) : ""}
              </p>
            </div>
            {lines === null ? (
              <p className={styles.empty}>
                Les films reconnus s’affichent ici, ligne par ligne.
              </p>
            ) : (
              <ul className={styles.lines}>
                {lines.map((line) => (
                  <Line
                    key={`${line.line}-${line.typed}`}
                    line={line}
                    onRewrite={rewriteLine}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {lines && lines.length > 0 && (
          <Summary
            items={items}
            lines={lines}
            adding={adding}
            onAdd={addList}
            onClear={() => {
              setText("");
              setReading(null);
              textarea.current?.focus();
            }}
            onAppend={appendLine}
          />
        )}
      </section>
      {status}
    </div>
  );
}

/**
 * Opens the block when the address asks for it, then takes the request off
 * the address. Reading the address waits for the browser, hence a component
 * of its own, in its own Suspense boundary: the rest of the block renders on
 * the server.
 */
function OpenWhenAsked({ onAsk }: { onAsk: () => void }) {
  const query = useSearchParams();
  const pathname = usePathname();
  const ask = useEffectEvent(onAsk);

  useEffect(() => {
    if (asksForListEntry(query)) {
      const rest = withoutListEntryRequest(query);
      history.replaceState(null, "", rest ? `${pathname}?${rest}` : pathname);
      ask();
    }
  }, [query, pathname]);

  return null;
}

function Line({
  line,
  onRewrite,
}: {
  line: RecognizedLine;
  onRewrite: (line: RecognizedLine, title: string) => void;
}) {
  const { film, suggestion, homonyms, quantity, title } = line;
  const filmId = filmOf(line).filmId;
  const episode = sagaEpisodeOf(filmId);
  const meta = film
    ? [film.year, episode && `volet ${episode}`, `ligne ${line.line}`].filter(
        Boolean,
      )
    : ["Hors catalogue", `ligne ${line.line}`];

  return (
    <li className={styles.line}>
      {film ? (
        <PosterThumbnail
          title={film.title}
          poster={film.poster}
          width={32}
          className={styles.thumbnail}
        />
      ) : (
        <span className={styles.unknownThumbnail} aria-hidden="true" />
      )}
      <div className={styles.lineText}>
        <p className={styles.lineTitle}>
          {film ? film.title : `« ${title} »`}
          {quantity > 1 && (
            <span className={styles.quantity}> × {quantity}</span>
          )}
        </p>
        <p className={styles.meta}>{meta.join(" · ")}</p>
        {suggestion && (
          <p className={styles.offer}>
            Vouliez-vous dire{" "}
            <button
              type="button"
              className={styles.link}
              aria-label={`Remplacer « ${title} » par ${labelOf(suggestion)}`}
              onClick={() => onRewrite(line, suggestion.title)}
            >
              {labelOf(suggestion)}
            </button>
            &nbsp;?
          </p>
        )}
        {homonyms.length > 0 && (
          <p className={`${styles.offer} ${styles.muted}`}>
            {homonyms.length > 1
              ? "Autres films du même titre"
              : "Autre film du même titre"}
            &nbsp;:{" "}
            {homonyms.map((homonym, index) => (
              <span key={homonym.filmId}>
                {index > 0 && ", "}
                <button
                  type="button"
                  className={styles.link}
                  aria-label={`Choisir ${labelOf(homonym)}`}
                  onClick={() => onRewrite(line, labelOf(homonym))}
                >
                  {labelOf(homonym)}
                </button>
              </span>
            ))}
          </p>
        )}
      </div>
      <span className={styles.price}>
        {formatEuros(unitPriceOf(filmId) * quantity)}
      </span>
    </li>
  );
}

function Summary({
  items,
  lines,
  adding,
  onAdd,
  onClear,
  onAppend,
}: {
  items: readonly CartItem[];
  lines: RecognizedLine[];
  adding: boolean;
  onAdd: () => void;
  onClear: () => void;
  onAppend: (title: string) => void;
}) {
  const inCart: CartLine[] = items.map(({ filmId, quantity }) => ({
    filmId,
    quantity,
  }));
  const listed: CartLine[] = lines.map((line) => ({
    filmId: filmOf(line).filmId,
    quantity: line.quantity,
  }));
  const quote = priceCart([...inCart, ...listed]);
  const { discount } = quote;
  const count = listed.reduce((sum, line) => sum + line.quantity, 0);

  // With a saga episode in the list, the one that would raise the discount.
  const episodes = new Set(
    quote.lines.flatMap((line) => (line.episode ? [line.episode] : [])),
  );
  const listsSaga = listed.some(
    (line) => sagaEpisodeOf(line.filmId) !== undefined,
  );
  const nextTier = listsSaga ? nextDiscountTier(quote) : undefined;
  const missing = ([1, 2, 3] as const).find(
    (episode) => !episodes.has(episode),
  );
  const withMissing =
    nextTier && missing
      ? priceCart([
          ...inCart,
          ...listed,
          { filmId: SAGA_FILM_IDS[missing], quantity: 1 },
        ])
      : undefined;

  return (
    <div className={styles.summary}>
      {nextTier && missing && withMissing && (
        <div className={styles.nextTier}>
          <p>
            Avec <strong>{sagaTitle(missing)}</strong>, la réduction saga passe
            à −{formatPercent(nextTier.percent)}&nbsp;: prix total{" "}
            {formatEuros(withMissing.total)}.
          </p>
          <button
            type="button"
            className={`button button-secondary ${styles.small}`}
            onClick={() => onAppend(sagaTitle(missing))}
          >
            Ajouter la ligne
          </button>
        </div>
      )}
      <div className={styles.totals}>
        <dl className={styles.prices}>
          <dt className={styles.totalLabel}>
            {items.length === 0
              ? "Prix total"
              : "Prix total du panier, après ajout"}
          </dt>
          <dd className={styles.totalAmount}>{formatEuros(quote.total)}</dd>
          {discount && (
            <>
              <dt className={styles.muted}>
                dont réduction saga Retour vers le futur,{" "}
                {discount.distinctEpisodes} volets (−
                {formatPercent(discount.percent)})
              </dt>
              <dd className={styles.discount}>
                −{formatEuros(discount.amount)}
              </dd>
            </>
          )}
        </dl>
        <div className={styles.actions}>
          <button type="button" className={styles.clear} onClick={onClear}>
            Effacer la liste
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={onAdd}
            disabled={adding}
          >
            {adding ? "Ajout…" : `Ajouter ${count} DVD au panier`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The film a line orders: its catalogue film, or one outside it. */
function filmOf(line: RecognizedLine): CartFilm {
  return line.film ?? customFilm(line.title);
}

function labelOf(film: CartFilm): string {
  return film.year === null ? film.title : `${film.title} (${film.year})`;
}

function sagaTitle(episode: SagaEpisode): string {
  return episode === 1
    ? "Retour vers le futur"
    : `Retour vers le futur ${episode}`;
}

function countOf(lines: RecognizedLine[]): string {
  const known = lines.filter((line) => line.film !== null).length;
  const unknown = lines.length - known;
  return [
    known > 0 &&
      `${known} film${known > 1 ? "s" : ""} reconnu${known > 1 ? "s" : ""}`,
    unknown > 0 && `${unknown} hors catalogue`,
  ]
    .filter(Boolean)
    .join(", ");
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
