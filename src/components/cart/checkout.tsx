"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/cart/use-cart";
import { priceCart } from "@/domain/pricing";
import { formatEuros } from "@/lib/format";
import styles from "./checkout.module.css";

/**
 * Confirms the order. The shop is a demonstration: there is no payment, and
 * confirming only empties the cart.
 */
export function Checkout() {
  const { items, clear } = useCart();
  const [confirmed, setConfirmed] = useState<{
    quantity: number;
    total: number;
  } | null>(null);

  if (confirmed) {
    return (
      <div className={styles.confirmation} role="status">
        <p className={styles.thanks}>Merci pour votre commande&nbsp;!</p>
        <p>
          {confirmed.quantity} DVD pour {formatEuros(confirmed.total)}. Ceci est
          une démonstration&nbsp;: rien ne vous sera facturé ni livré.
        </p>
        <Link href="/" className="button button-secondary">
          Retour à la boutique
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <button
      type="button"
      className={`button button-primary ${styles.order}`}
      onClick={() => {
        const { quantity, total } = priceCart(items);
        setConfirmed({ quantity, total });
        clear();
      }}
    >
      Valider la commande
    </button>
  );
}
