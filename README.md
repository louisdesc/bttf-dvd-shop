# Boutique DVD : promo Retour vers le futur

Boutique de DVD en ligne, avec Next.js : un catalogue de 1 000 films, un
panier, et une promotion sur la saga _Retour vers le futur_.

## Lancer le projet

Prérequis : Node.js 26 (version dans [`.nvmrc`](.nvmrc)).

```bash
npm ci
npm run dev
```

La boutique est sur <http://localhost:3000>. En production :
`npm run build`, puis `npm start`. Aucune clé d'API ni variable
d'environnement n'est nécessaire.

Avec Docker :

```bash
docker build -t bttf-dvd-shop .
docker run -p 3000:3000 bttf-dvd-shop
```

## Fonctionnalités

- **Accueil** : la trilogie en promotion, puis les films les plus connus.
- **Catalogue** (`/films`) : recherche par titre, réalisateur ou acteur, avec
  suggestions pendant la frappe ; filtre par genre, tri et pagination.
- **Fiche film** (`/films/[id]`) : détails, prix et films du même genre.
- **Panier** : un mini panier dans l'en-tête, et la page `/panier` pour changer
  les quantités et valider la commande (simulée). Le panier est conservé dans
  le navigateur.
- **Ajout par texte** : sur la page panier, ou depuis le mini panier, une liste
  de films, un par ligne. Chaque ligne est reconnue pendant la frappe, et le
  prix s'affiche avant l'ajout.

## Règles de prix

- Un DVD de la saga coûte 15 €, tout autre film 20 €.
- Avec 2 volets différents de la saga, tous les DVD de la saga ont 10 % de
  réduction ; avec 3 volets différents, 20 %.

| Panier                                 | Total |
| -------------------------------------- | ----: |
| Back to the Future 1                   |  15 € |
| Back to the Future 1 et 3              |  27 € |
| Back to the Future 1, 2 et 3           |  36 € |
| Back to the Future 1, 2, 3 et 2        |  48 € |
| Back to the Future 1, 2, 3 + La chèvre |  56 € |

Ces paniers sont vérifiés par
[`acceptance.test.ts`](src/domain/acceptance.test.ts).

## Précisions sur les règles

- La remise porte aussi sur les exemplaires en double d'un volet : 1, 2, 3 et
  2 font 48 €. Elle ne touche jamais les autres films, et les paliers ne se
  cumulent pas.
- Un titre absent du catalogue est quand même commandé, à 20 €, et signalé
  « hors catalogue » : c'est le cas de _La chèvre_.
- Une ligne peut porter une quantité (`2 x Titanic`, `Titanic x2`) et une puce
  ou un numéro de liste. Un titre qui commence par un nombre (_1917_) reste un
  titre.
- Les titres sont reconnus sans tenir compte de la casse, des accents ni de la
  ponctuation, en français, en anglais ou en version originale. Les volets de
  la saga le sont aussi en chiffres romains (`Back to the Future Part II`).
- Une faute de frappe donne une suggestion, jamais un remplacement
  automatique : « Vouliez-vous dire _Inception_ ? ». Entre deux films du même
  titre, l'année tranche : `King Kong (1933)`.
- Les montants sont calculés en centimes entiers, sans TVA.

## Architecture

```text
src/
├── domain/      Règles de prix et lecture du texte, en TypeScript pur
├── catalog/     Catalogue (films.json), recherche et suggestions, côté serveur
├── cart/        Panier : opérations, stockage local, hook React
├── components/  Composants d'interface
└── app/         Pages et routes (App Router)
scripts/         Construction du catalogue depuis Wikidata
e2e/             Tests de bout en bout
```

Les pages sont rendues sur le serveur. Le panier vit dans le navigateur
(`localStorage`). Le texte saisi est reconnu sur le serveur (Server Action), là
où se trouve le catalogue.

## Tests

```bash
npm test                         # tests unitaires et de composants (Vitest)
npx playwright install chromium  # une seule fois
npm run test:e2e                 # bout en bout sur un build de production
```

Les tests de bout en bout (Playwright) incluent un audit d'accessibilité WCAG
2.1 AA avec axe. `npm run lint`, `npm run typecheck` et `npm run format:check`
complètent les vérifications ; la CI GitHub Actions les lance toutes à chaque
push sur `main` et sur chaque pull request.

## Catalogue

[`films.json`](src/catalog/films.json) est un instantané des 1 000 films les
plus connus selon Wikidata (nombre de langues dans lesquelles Wikipédia leur
consacre un article), plus la trilogie. `npm run catalog:update` le reconstruit
(dix à trente minutes).

Sources : données de Wikidata (CC0), résumés de Wikipédia en français (CC BY-SA
4.0), affiches de Wikipédia en anglais, qui restent la propriété de leurs
ayants droit.
