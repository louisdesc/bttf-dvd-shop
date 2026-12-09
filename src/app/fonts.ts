import localFont from "next/font/local";

// The font ships with its npm package: the build downloads nothing. Only its
// Latin subset is loaded; the rare other letters, in some cast names, fall
// back to the system's fonts. Font loaders take literal paths only.

/** The shop's only typeface, for titles, interface, prices and lists. */
export const sans = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-italic.woff2",
      style: "italic",
    },
  ],
  weight: "100 900",
  variable: "--font-hanken-grotesk",
  display: "swap",
});
