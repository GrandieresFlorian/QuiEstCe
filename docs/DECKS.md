# Créer un deck

Un deck est un univers de personnages jouable : un fichier `deck.json` + une couverture + une image par personnage. Les questions sont générées automatiquement à partir des attributs, ce qui garantit qu'elles correspondent toujours aux personnages.

## 1. Déposer les images

Créer le dossier `public/decks/<deck-id>/` et y placer :

- `cover.svg` (ou `.webp` / `.png`) : couverture 16:9 ;
- une image carrée par personnage, nommée selon son `id` (ex. `flamillon.svg`).

Formats recommandés : **WebP 512×512**, ≤ 120 Ko par image. Les SVG sont acceptés (utilisés par le deck de démo).

Il est aussi possible de référencer une image distante via une URL `https://...` dans le champ `image` (ou `cover`) : utile pour s'appuyer sur une API publique d'images (ex. PokéAPI pour les Pokémon). Dans ce cas, l'image n'est pas vérifiée sur disque par `npm run validate:decks`, mais sa présence/format est validé par le schéma.

## 2. Créer `src/decks/<deck-id>/deck.json`

```json
{
  "id": "mon-deck",
  "name": "Mon super deck",
  "description": "Une phrase qui donne envie de jouer.",
  "theme": "mon-theme",
  "cover": "cover.svg",
  "grid": { "cols": 4, "rows": 3 },
  "attributes": {
    "element": {
      "label": "Élément",
      "kind": "enum",
      "values": ["Feu", "Eau", "Plante"],
      "questionPrefix": "Est-ce que ton personnage est de type"
    },
    "chapeau": {
      "label": "Chapeau",
      "kind": "boolean",
      "question": "Est-ce que ton personnage porte un chapeau ?"
    }
  },
  "characters": [
    {
      "id": "mon-personnage",
      "name": "Mon personnage",
      "image": "mon-personnage.svg",
      "attributes": { "element": "Feu", "chapeau": false }
    }
  ]
}
```

### Contraintes validées automatiquement

- `grid.cols × grid.rows` doit être **égal au nombre de personnages** (entre 2×2 et 8×8).
- `id` en kebab-case (`a-z`, `0-9`, `-`), unique dans le deck.
- Chaque personnage doit posséder **tous** les attributs déclarés, avec une valeur valide :
  - `boolean` → `true` / `false` ;
  - `enum` → une des valeurs de `values`.
- Les questions générées : une par valeur d'`enum` (`questionPrefix + " " + valeur + " ?"`) et une par attribut booléen (champ `question`).

### Questions personnalisées (optionnel)

Pour remplacer les questions générées, ajouter un tableau `questions` :

```json
"questions": [
  {
    "text": "Est-ce que ton personnage est de type Feu ?",
    "attribute": "element",
    "value": "Feu",
    "autoEliminate": true
  }
]
```

Si `questions` est présent et non vide, il est utilisé tel quel (l'auto-génération est désactivée).

## 3. Référencer le deck

Dans `src/decks/index.ts`, importer le JSON et l'ajouter au manifeste :

```ts
import monDeckJson from './mon-deck/deck.json';
import demoDeckJson from './demo/deck.json';
import { parseDeck, type Deck } from '../game/deckSchema';

export const decks: Deck[] = [parseDeck(demoDeckJson), parseDeck(monDeckJson)];
```

## 4. Valider

```bash
npm run validate:decks
npm run test
```

La validation vérifie le schéma **et** la présence de chaque image dans `public/decks/<deck-id>/`. Un deck invalide fait échouer la CI, donc le déploiement.

## 5. Générer les visuels de démo (optionnel)

Le deck de démonstration est régénérable :

```bash
node scripts/generate-demo-assets.mjs
```

## Droits et licences

Le deck de démo est original. Pour tout autre univers (Pokémon, manga, etc.), assure-toi de disposer des droits sur les images avant de publier le site. En cas de doute, garde les decks concernés hors du dépôt public.
