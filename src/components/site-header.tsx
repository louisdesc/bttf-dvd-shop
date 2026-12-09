import Link from "next/link";
import { CartButton } from "./cart/cart-button";
import { HeaderSearch } from "./header-search";
import styles from "./site-header.module.css";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.brand}>
          Boutique DVD
        </Link>
        <nav aria-label="Principale" className={styles.nav}>
          <Link href="/films">Catalogue</Link>
        </nav>
        <HeaderSearch />
        <CartButton />
      </div>
    </header>
  );
}
