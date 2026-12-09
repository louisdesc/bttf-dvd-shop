import styles from "./site-footer.module.css";

/** Credits the sources of the catalogue, as their licenses require. */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p>
          Boutique de démonstration&nbsp;: aucune commande n’est réellement
          passée.
        </p>
        <p>
          Fiches des films&nbsp;:{" "}
          <a href="https://www.wikidata.org/">Wikidata</a> (CC0). Résumés&nbsp;:{" "}
          <a href="https://fr.wikipedia.org/">Wikipédia</a>, sous licence{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">
            CC BY-SA 4.0
          </a>
          . Affiches&nbsp;: Wikipédia en anglais, propriété de leurs ayants
          droit.
        </p>
      </div>
    </footer>
  );
}
