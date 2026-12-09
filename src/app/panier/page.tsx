import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { Checkout } from "@/components/cart/checkout";
import { ListEntry } from "@/components/cart/list-entry";
import { PricingRules } from "@/components/pricing-rules";
import styles from "./cart.module.css";

export const metadata: Metadata = { title: "Panier" };

export default function CartPage() {
  return (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Votre panier</h1>
      <div className={styles.columns}>
        <section aria-label="Contenu et prix" className={styles.cart}>
          <CartView />
          <Checkout />
        </section>
        <div className={styles.aside}>
          <PricingRules />
        </div>
      </div>
      <ListEntry />
    </div>
  );
}
