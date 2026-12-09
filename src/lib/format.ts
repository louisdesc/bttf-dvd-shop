import type { Cents } from "@/domain/catalog";

const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

const percent = new Intl.NumberFormat("fr-FR", { style: "percent" });

const count = new Intl.NumberFormat("fr-FR");

/** Formats an amount the French way: 1234,50 € reads "1 234,50 €". */
export function formatEuros(amount: Cents): string {
  return euros.format(amount / 100);
}

/** Formats a whole percentage the French way: 20 reads "20 %". */
export function formatPercent(value: number): string {
  return percent.format(value / 100);
}

/** Formats a number of items the French way: 1000 reads "1 000". */
export function formatCount(value: number): string {
  return count.format(value);
}
