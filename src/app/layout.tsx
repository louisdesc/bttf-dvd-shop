import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { sans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Boutique DVD — la trilogie Retour vers le futur en promotion",
    template: "%s · Boutique DVD",
  },
  description:
    "1000 films en DVD, et jusqu’à 20 % de remise sur la trilogie Retour vers le futur.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={sans.variable}>
      <body>
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
