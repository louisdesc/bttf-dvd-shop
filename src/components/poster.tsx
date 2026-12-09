import Image from "next/image";
import type { CSSProperties } from "react";
import styles from "./poster.module.css";

interface PosterProps {
  title: string;
  year: number | null;
  poster: { url: string; width: number; height: number } | null;
  /** Width the poster is shown at, used to pick the image size. */
  sizes: string;
  /** Load the image at once, for a poster visible without scrolling. */
  priority?: boolean;
}

/**
 * A film's poster, or for a film without one, a typographic stand-in of the
 * same proportions. Decorative: the title is always written next to it.
 */
export function Poster({ title, year, poster, sizes, priority }: PosterProps) {
  if (poster === null) {
    return (
      <div className={styles.poster} aria-hidden="true">
        <div
          className={styles.placeholder}
          style={{ "--hue": posterHue(title) } as CSSProperties}
        >
          <span className={styles.placeholderTitle}>{title}</span>
          {year !== null && (
            <span className={styles.placeholderYear}>{year}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.poster}>
      <Image
        className={styles.image}
        src={poster.url}
        width={poster.width}
        height={poster.height}
        sizes={sizes}
        alt=""
        priority={priority}
        // Wikipedia serves posters at a small, fixed size already.
        unoptimized
      />
    </div>
  );
}

interface PosterThumbnailProps {
  title: string;
  poster: string | null;
  /** The width the thumbnail is shown at, in pixels. */
  width: number;
  /** Sets its width and corners. */
  className?: string;
}

/**
 * A film's poster, small, for a list: the poster, or the colors of the film's
 * stand-in. Decorative: the title is always written next to it.
 */
export function PosterThumbnail({
  title,
  poster,
  width,
  className,
}: PosterThumbnailProps) {
  return (
    <span
      className={[styles.thumbnail, className].filter(Boolean).join(" ")}
      style={{ "--hue": posterHue(title) } as CSSProperties}
      aria-hidden="true"
    >
      {poster !== null && (
        <Image
          src={poster}
          alt=""
          width={width}
          height={width * 1.5}
          unoptimized
        />
      )}
    </span>
  );
}

/** A color for a film without a poster, always the same for a given title. */
function posterHue(title: string): number {
  let hash = 0;
  for (const character of title) {
    hash = (hash * 31 + character.codePointAt(0)!) % 360;
  }
  return hash;
}
