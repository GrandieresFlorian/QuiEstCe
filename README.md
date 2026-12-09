# QuiEstCe

Jeu de « Qui est-ce ? » multijoueur, jouable dans le navigateur. Le **mode local** (2 joueurs sur un même écran) est disponible ; le **mode en ligne** (salons privés par code) est la prochaine étape.

Le site est prévu pour être déployé sur **GitHub Pages** (hébergement statique).

## Stack

- **React 19 + Vite + TypeScript** (strict)
- **Tailwind CSS 4** + tokens CSS pour le thème « néon sombre »
- **Framer Motion** pour les transitions
- **Zustand** pour les préférences locales (pseudos)
- **Zod** pour valider les decks
- **Vitest** pour les tests du moteur et des decks

## Démarrage

```bash
npm install
npm run dev
```

Le site est servi sur `http://localhost:5173/QuiEstCe/` (le `base` Vite est réglé sur `/QuiEstCe/`).

### Scripts

| Commande                | Description                                      |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | Serveur de développement                         |
| `npm run build`         | Typecheck + build de production dans `dist/`     |
| `npm run preview`       | Prévisualisation du build                        |
| `npm run typecheck`     | Vérification TypeScript                          |
| `npm run test`          | Tests unitaires (moteur, questions, decks)       |
| `npm run validate:decks`| Valide uniquement les decks et leurs images      |

## Structure

```text
src/
├─ app/            # App et routes
├─ components/     # UI réutilisable (cartes, boutons, modal…)
├─ decks/          # Manifeste + decks (deck.json)
├─ features/       # Pages (accueil, règles, jeu local)
├─ game/           # Schéma Zod, questions, state machine
├─ lib/            # Assets, store de préférences
└─ styles/         # Thème Tailwind + styles globaux
public/decks/      # Images des decks (une image par personnage + cover)
scripts/           # Générateur des visuels de démo
docs/              # Cahier des charges et guide des decks
```

## Le jeu local

1. Choisir un deck sur l'accueil.
2. Saisir les prénoms des deux joueurs.
3. Chaque joueur choisit son personnage secret (écran de confidentialité).
4. À tour de rôle : poser une question (réponse Oui/Non), éliminer des personnages, ou tenter de deviner le secret.
5. Bonne réponse = victoire ; mauvaise réponse = défaite.

Le moteur est une **state machine pure** (`src/game/engine.ts`), testée unitairement et réutilisable pour le futur mode en ligne.

## Ajouter un deck

Voir [`docs/DECKS.md`](./docs/DECKS.md). En résumé : déposer les images dans `public/decks/<id>/`, créer `src/decks/<id>/deck.json`, l'ajouter au manifeste `src/decks/index.ts`, puis lancer `npm run validate:decks`.

## Déploiement sur GitHub Pages

1. Pousser le dépôt sur GitHub (branche `main`).
2. Dans **Settings → Pages**, choisir **Source : GitHub Actions**.
3. Le workflow `.github/workflows/deploy.yml` exécute typecheck, tests et build, puis publie `dist/`.

> Le `base` de `vite.config.ts` doit correspondre au nom du dépôt (`/QuiEstCe/`). Pour un domaine personnalisé ou un dépôt utilisateur, le remplacer par `/`.

## Décisions produit

Les choix validés (en ligne + local, React, decks JSON, images fournies, questions par puces, style néon sombre) et le périmètre détaillé sont dans [`docs/CAHIER_DES_CHARGES.md`](./docs/CAHIER_DES_CHARGES.md).

## Droits d'auteur

Le deck de démonstration « Créatures de la Nuit Claire » est **original** et généré par le projet. Les decks ajoutés ensuite (Pokémon, mangas, etc.) relèvent de la responsabilité de leur auteur : n'utilise des images que si tu détiens les droits ou une autorisation.
