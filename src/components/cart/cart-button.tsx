"use client";

import { usePathname } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import type { CartFilm } from "@/cart/cart";
import { useCart } from "@/cart/use-cart";
import { PosterThumbnail } from "@/components/poster";
import { onAdded, type AddedToCart } from "./added-to-cart";
import styles from "./cart-button.module.css";
import { MiniCart } from "./mini-cart";

/** How long the mini cart stays open after an addition, unless in use. */
const NOTICE_DURATION = 5000;
/** At most this many posters fly at once, a moment apart. */
const MAX_FLIGHTS = 3;
const FLIGHT_GAP = 90;

/** A poster flying from an "Add" button to the cart. */
interface Flight {
  key: number;
  film: CartFilm;
  /** Where it starts, and how far it goes, in pixels. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  delay: number;
  /** For the last poster of an addition, the films it added. */
  lands?: string[];
}

let nextFlightKey = 0;

/**
 * The header's cart: a button with the number of DVDs, which opens the mini
 * cart under it. The mini cart is a popover: a click elsewhere or Escape
 * closes it, and the button tells assistive technologies whether it is open.
 *
 * When a button elsewhere adds films, their posters fly to this one, its
 * count jumps, and the mini cart opens for a few seconds with the films just
 * added. Without motion, if the system asks for less, it only opens.
 */
export function CartButton() {
  const { items } = useCart();
  const count = items.reduce((total, item) => total + item.quantity, 0);
  const popoverId = useId();
  const titleId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const miniCart = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [added, setAdded] = useState<readonly string[]>([]);
  const pathname = usePathname();

  // A link of the mini cart, or the browser's Back button, led elsewhere.
  useEffect(() => {
    miniCart.current?.hidePopover();
  }, [pathname]);

  const closeLater = (delay: number) => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      const popover = miniCart.current;
      // Stays open while the customer points at it or works in it.
      if (popover?.matches(":hover, :focus-within")) {
        closeLater(1000);
      } else {
        popover?.hidePopover();
      }
    }, delay);
  };

  const show = (filmIds: string[], animate: boolean) => {
    if (animate) {
      badge.current?.animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], {
        duration: 400,
        easing: "cubic-bezier(0.3, 0, 0.3, 1.5)",
      });
      button.current?.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], {
        duration: 300,
        easing: "ease-out",
      });
    }
    setAdded(filmIds);
    if (!miniCart.current?.matches(":popover-open")) {
      miniCart.current?.showPopover();
    }
    closeLater(NOTICE_DURATION);
  };

  const fly = useEffectEvent(({ films, from }: AddedToCart) => {
    const filmIds = films.map((film) => film.filmId);
    if (
      button.current === null ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      show(filmIds, false);
      return;
    }
    const start = center(from);
    const end = center(button.current);
    const flying = films.slice(0, MAX_FLIGHTS);
    setFlights((current) => [
      ...current,
      ...flying.map((film, index) => ({
        key: nextFlightKey++,
        film,
        x: start.x,
        y: start.y,
        dx: end.x - start.x,
        dy: end.y - start.y,
        delay: index * FLIGHT_GAP,
        lands: index === flying.length - 1 ? filmIds : undefined,
      })),
    ]);
  });

  useEffect(() => onAdded((added) => fly(added)), []);

  const land = (flight: Flight) => {
    setFlights((current) => current.filter(({ key }) => key !== flight.key));
    if (flight.lands) {
      show(flight.lands, true);
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.button}
        popoverTarget={popoverId}
      >
        <svg
          className={styles.icon}
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 7h12l-1 13H7L6 7Z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </svg>
        <span className={styles.label}>Panier</span>
        <span ref={badge} className={styles.count} data-empty={count === 0}>
          {count}
          <span className="visually-hidden"> DVD</span>
        </span>
      </button>

      <div
        ref={miniCart}
        id={popoverId}
        popover="auto"
        role="dialog"
        aria-labelledby={titleId}
        className={styles.miniCart}
        onToggle={(event) => {
          if (event.newState === "closed") {
            clearTimeout(closeTimer.current);
            setAdded([]);
          }
        }}
        // A link leads away, even to the page already shown: close.
        onClick={(event) => {
          if ((event.target as Element).closest("a")) {
            miniCart.current?.hidePopover();
          }
        }}
      >
        <MiniCart popoverId={popoverId} titleId={titleId} added={added} />
      </div>

      {flights.length > 0 &&
        createPortal(
          <div className={styles.flights} aria-hidden="true">
            {flights.map((flight) => (
              <span
                key={flight.key}
                className={styles.flight}
                style={
                  {
                    "--x": `${flight.x}px`,
                    "--y": `${flight.y}px`,
                    "--dx": `${flight.dx}px`,
                    "--dy": `${flight.dy}px`,
                    "--delay": `${flight.delay}ms`,
                  } as CSSProperties
                }
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget) land(flight);
                }}
              >
                <span className={styles.flightRise}>
                  <PosterThumbnail
                    title={flight.film.title}
                    poster={flight.film.poster}
                    width={32}
                    className={styles.flightPoster}
                  />
                </span>
              </span>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

function center(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}
