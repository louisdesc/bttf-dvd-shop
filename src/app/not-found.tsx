import Link from "next/link";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Cette page n’existe pas</h1>
      <p>Le film ou la page demandée n’est pas dans la boutique.</p>
      <Link href="/films" className="button button-primary">
        Parcourir le catalogue
      </Link>
    </div>
  );
}
