import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Boutique DVD — promo Back to the Future",
  description:
    "Calculez le prix d'un panier de DVD avec la promotion Back to the Future.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
