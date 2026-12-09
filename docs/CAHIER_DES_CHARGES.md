# Cahier des charges — QuiEstCe

**Version** 0.1 · **Date** 09/12/2026 · **Statut** Validé pour développement

## 1. Contexte et objectifs

**QuiEstCe** est un jeu de « Qui est-ce ? » multijoueur jouable dans le navigateur, déployé sur GitHub Pages. Les joueurs s'affrontent en duel autour d'un plateau de personnages issus d'un **deck** thématique (Pokémon, mangas, animaux, etc.), en devinant le personnage secret de l'adversaire par des questions Oui/Non.

**Objectifs :**

- Offrir une expérience fluide en **2 joueurs en ligne** (salon privé par code) et en **local** (même écran).
- Permettre au créateur d'ajouter facilement de nouveaux decks **sans toucher au code applicatif**.
- Proposer une interface **soignée, immersive et responsive** (desktop + mobile).
- Rester **100 % gratuit** à héberger (GitHub Pages + Supabase free tier).

**Indicateurs de succès (MVP) :**

- Une partie complète en ligne peut être jouée de bout en bout sans bug bloquant.
- Un nouveau deck est ajoutable et jouable en < 15 min (déposer images + 1 fichier JSON + commit).
- Score Lighthouse ≥ 90 (Performance, Accessibilité, Best Practices, SEO).
- Aucun secret de joueur visible côté adversaire (vérifié par tests).

## 2. Périmètre

### 2.1 MVP (V1)

- Catalogue de decks sur la page d'accueil.
- Mode **local** 2 joueurs (passe-et-joue) sur un appareil.
- Mode **en ligne** : création de salon + code à 5 caractères, lobby, sélection du personnage secret, partie synchronisée temps réel, revanche.
- Questions via **puces prédéfinies** (générées depuis les attributs du deck) **+ chat libre**.
- Élimination des personnages sur le plateau, proposition de réponse finale, victoire/défaite.
- Gestion des decks par fichiers JSON versionnés dans le repo.
- Design néon sombre premium, responsive mobile-first, animations.
- Déploiement automatique sur GitHub Pages via GitHub Actions.

### 2.2 V2 (post-MVP)

- Comptes utilisateurs (email/mot de passe ou OAuth), historique et statistiques.
- Matchmaking public, spectateurs, tournois.
- Chronomètre par tour, mode « meilleur des 3 ».
- i18n FR/EN, sons/musique avancés, thèmes de plateau.
- PWA installable + mode hors-ligne (jeu local).

### 2.3 Hors périmètre

- Application mobile native.
- IA adversaire.
- Monétisation, publicité, boutique.
- Modération avancée du chat (au-delà d'un filtre de gros mots basique).
- Backend custom / serveur dédié.

## 3. Acteurs et rôles

| Acteur        | Description                   | Droits                                                          |
| ------------- | ----------------------------- | --------------------------------------------------------------- |
| **Créateur**  | Toi, propriétaire du repo     | Ajouter/modifier/supprimer des decks via commit dans le repo     |
| **Hôte**      | Joueur qui crée un salon      | Choisir le deck, inviter, lancer la partie                      |
| **Invité**    | Joueur qui rejoint par code   | Rejoindre, jouer                                                |
| **Visiteur**  | Non connecté en partie        | Parcourir le catalogue, consulter les règles                    |

> Aucun compte requis en V1 : identité = un **pseudo** (2–16 caractères) + un identifiant anonyme Supabase (`auth.uid()`).

## 4. Règles du jeu

1. Chaque joueur se voit attribuer **le même plateau** de personnages (issu du deck choisi).
2. Chaque joueur choisit **en secret** un personnage parmi le plateau.
3. À tour de rôle, le joueur actif pose une question Oui/Non à l'adversaire.
4. L'adversaire répond **Oui** ou **Non** (les puces prédéfinies peuvent proposer une élimination automatique des personnages incompatibles).
5. Le joueur actif peut éliminer manuellement des personnages de son plateau (les siens ; l'adversaire a son propre plateau).
6. **Deviner** : à tout moment, un joueur peut proposer le personnage secret adverse.
   - Bonne réponse → victoire immédiate.
   - Mauvaise réponse → défaite immédiate (règle classique).
7. Le tour passe à l'adversaire après une réponse ou une élimination validée.
8. **Revanche** : en fin de partie, les deux joueurs peuvent relancer avec le même deck ou en changer.

> Règles configurables par deck uniquement pour la **taille de grille** en V1. Le reste est fixe.

## 5. Exigences fonctionnelles

### 5.1 Catalogue de decks (EF-01)

- Page d'accueil listant les decks : couverture, nom, thème, nombre de personnages, description.
- Filtres simples par thème et recherche par nom.
- Boutons : *Jouer en local*, *Créer un salon*, *Rejoindre*.
- Les decks sont chargés depuis un **manifeste** généré au build (`decks/index.json`).

### 5.2 Création et lobby de salon (EF-02)

- Saisie du pseudo, choix du deck, bouton « Créer le salon ».
- Génération d'un **code de salon** à 5 caractères (alphabet sans `O/0/I/1`), unicité garantie.
- Lobby : affichage du code (bouton copier + lien de partage `…/#/room/ABC12`), joueurs présents, statut prêt, sélection du deck (hôte), bouton « Lancer ».
- Rejoindre via code ou lien direct ; messages d'erreur clairs (salon plein, introuvable, expiré).
- Salon à **2 joueurs** en V1 (structure extensible à N).
- Expiration automatique d'un salon inactif après **24 h**.

### 5.3 Déroulement d'une partie en ligne (EF-03)

- **Sélection secrète** : chaque joueur choisit son personnage, avec écran de confidentialité (masquage).
- **Synchronisation temps réel** : plateau, tours, éliminations, réponses, statut de connexion (présence).
- **Autorité serveur** : toutes les actions passent par des fonctions Postgres (RPC) qui vérifient l'identité, le tour et la confidentialité. Le client ne calcule jamais l'état autoritaire.
- **Reconnexion** : recharger la page restaure la partie en cours (état stocké côté serveur).
- Indicateur « adversaire déconnecté / revenu ».

### 5.4 Mode local (EF-04)

- 2 joueurs sur le même appareil.
- Écran « Passe le téléphone à {pseudo} » entre la sélection des secrets et après chaque action sensible.
- Même moteur de jeu que le mode en ligne, sans Supabase (state machine locale).
- Aucune donnée envoyée.

### 5.5 Questions et réponses (EF-05)

- **Puces prédéfinies** générées depuis les attributs du deck (ex. « Est-ce de type Électrik ? », « Porte-t-il un chapeau ? »).
- Chaque puce peut porter une règle d'auto-élimination (`attribute/opérateur/valeur`).
- **Chat libre** par salon (messages texte, 200 caractères max), affiché en panneau latéral, historique de la partie.
- Réponse via boutons **Oui / Non** (pas de saisie libre pour la réponse).
- Journal des questions/réponses consultable.

### 5.6 Fin de partie (EF-06)

- Écran de résultat animé (victoire/défaite, révélation des deux personnages secrets).
- Boutons « Revanche » (relance dans le même salon) et « Retour à l'accueil ».
- En mode local : révélation et relance immédiate.

### 5.7 Gestion des decks par le créateur (EF-07)

- Un deck = un dossier `src/decks/<id>/` contenant `deck.json` + images.
- Ajout = dépôt du dossier + commit sur `main` → build & déploiement automatiques.
- Un script de validation (`npm run validate:decks`) vérifie : schéma JSON, ids uniques, images présentes, dimensions/poids.
- Un deck de démonstration **original** (sans droits tiers) est fourni.
- Documentation « Créer un deck » dans `docs/DECKS.md`.

### 5.8 Pseudo et préférences (EF-08)

- Pseudo mémorisé en `localStorage`.
- Préférence son on/off, réduction des animations (respect de `prefers-reduced-motion`).
- Aucune donnée personnelle collectée en V1.

## 6. Modèle de données

### 6.1 Schéma d'un deck (`deck.json`)

```json
{
  "id": "pokemon-gen1",
  "name": "Pokémon — Génération 1",
  "description": "24 Pokémon emblématiques de la première génération.",
  "theme": "pokemon",
  "cover": "cover.webp",
  "grid": { "cols": 6, "rows": 4 },
  "attributes": {
    "type": {
      "label": "Type",
      "kind": "enum",
      "values": ["Feu", "Eau", "Plante", "Électrik", "Psy", "Normal"],
      "questionPrefix": "Est-ce que ton personnage est de type"
    },
    "chapeau": {
      "label": "Chapeau",
      "kind": "boolean",
      "question": "Est-ce que ton personnage porte un chapeau ?"
    },
    "evolue": {
      "label": "Évolution",
      "kind": "boolean",
      "question": "Est-ce que ton personnage est une évolution ?"
    }
  },
  "characters": [
    {
      "id": "pikachu",
      "name": "Pikachu",
      "image": "pikachu.webp",
      "attributes": { "type": "Électrik", "chapeau": false, "evolue": false }
    }
  ],
  "questions": [
    {
      "attribute": "type",
      "operator": "eq",
      "value": "Électrik",
      "autoEliminate": true
    }
  ]
}
```

- `id` : `[a-z0-9-]`, unique.
- Images : **WebP carré 512×512**, ≤ 120 Ko, nommées par `character.id` (le deck de démo utilise des SVG générés, également acceptés).
- `grid` : `cols × rows` doit correspondre au nombre de personnages (MVP : 12 à 30).
- Validation stricte (Zod) au build : le déploiement échoue si un deck est invalide.

### 6.2 Tables Supabase

| Table          | Colonnes principales                                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `rooms`        | `code` (PK, text), `deck_id`, `status` (`lobby`/`choosing`/`playing`/`finished`), `host_id`, `turn_uid`, `winner_uid`, `state jsonb`, `created_at`, `updated_at` |
| `room_players` | `room_code`, `user_id`, `pseudo`, `slot` (1/2), `secret_character_id`, `board jsonb`, `ready bool`, `last_seen_at`                |
| `messages`     | `id`, `room_code`, `user_id`, `body`, `created_at`                                                                                |

**Sécurité (RLS) :**

- `room_players` : un joueur ne lit sa **propre** ligne complète que pour lui-même ; la ligne adverse est exposée **sans** `secret_character_id`.
- Toutes les mutations passent par des **RPC `SECURITY DEFINER`** : `create_room`, `join_room`, `pick_secret`, `ask_question`, `answer_question`, `eliminate`, `guess`, `rematch`. Chaque fonction vérifie `auth.uid()`, le tour, le statut et la propriété.
- `auth` : connexion **anonyme** Supabase (`signInAnonymously`), pas d'email.
- Nettoyage : fonction planifiée supprimant les salons > 24 h.

### 6.3 Protocole temps réel

- `Realtime Presence` : présence des joueurs dans le salon.
- `Realtime Postgres Changes` sur `rooms` : toute mise à jour d'état (tour, éliminations, réponses, fin) est poussée aux deux clients.
- Les **questions/réponses** sont stockées dans `state.questions[]` (id, auteur, texte, réponse, horodatage).
- Les éliminations sont stockées par joueur dans `room_players.board` (source de vérité, survit au refresh).

## 7. Architecture technique

### 7.1 Front-end

| Élément            | Choix                                                          |
| ------------------ | -------------------------------------------------------------- |
| Framework          | **React 18 + Vite + TypeScript strict**                        |
| Routage            | **HashRouter** (`/#/`, `/#/room/:code`) pour compatibilité GitHub Pages |
| État global        | **Zustand** (léger, adapté à une state machine de jeu)         |
| Moteur de jeu      | State machine pure TypeScript, testable, partagée local/en ligne |
| Styles             | **Tailwind CSS** + variables CSS pour le thème (tokens)        |
| Animations         | **Framer Motion** (flip des cartes, transitions, confettis)    |
| Formulaires        | Validation Zod                                                 |
| Tests              | Vitest + React Testing Library + Playwright (E2E mode local)   |
| Qualité            | ESLint + Prettier + `tsc --noEmit` en CI                       |

### 7.2 Backend

- **Supabase** : Auth anonyme, PostgreSQL + RLS + RPC, Realtime.
- Aucune clé secrète dans le front : seules `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (publiques par conception, protégées par RLS).
- Free tier : 2 projets, 500 Mo DB, 5 Go bande passante, 200 connexions Realtime simultanées.
- ⚠️ Un projet Supabase gratuit est **mis en pause après ~7 jours d'inactivité** : prévoir un ping planifié (GitHub Actions cron) ou documenter la réactivation.

### 7.3 Déploiement

- Repo GitHub `QuiEstCe`, branche `main`.
- `vite.config.ts` : `base: '/QuiEstCe/'`.
- Workflow `.github/workflows/deploy.yml` : install → typecheck → tests → build → `actions/deploy-pages`.
- Fallback SPA assuré par HashRouter (pas de 404.html nécessaire).
- Variables Supabase injectées au build via `vars`/`secrets` GitHub.

### 7.4 Arborescence cible

```text
QuiEstCe/
├─ .github/workflows/deploy.yml
├─ docs/            (CAHIER_DES_CHARGES.md, DECKS.md, GAME_RULES.md)
├─ public/
├─ src/
│  ├─ app/          (routes, providers, layout)
│  ├─ components/   (ui/, board/, lobby/, chat/)
│  ├─ features/     (deck-catalog, local-game, online-game)
│  ├─ game/         (state machine, règles, types)
│  ├─ lib/          (supabase, router, storage, utils)
│  ├─ decks/        (index.json + <deck>/deck.json + images)
│  └─ styles/       (tokens.css, tailwind)
├─ scripts/         (validate-decks.ts, build-manifest.ts)
├─ tests/           (unit, e2e)
└─ supabase/        (migrations SQL, RPC)
```

## 8. Design et expérience utilisateur

### 8.1 Direction artistique — « néon sombre premium »

- **Ambiance** : nuit profonde, verre dépoli, halos néon, micro-animations. Sobre mais vivant, jamais surchargé.
- **Palette** (tokens CSS) :
  - Fond : `#0B0F1A` / `#0A0A0F`, surfaces glass `rgba(255,255,255,.06)`
  - Accents : cyan `#22D3EE`, magenta `#F472B6`, violet `#8B5CF6`, lime `#A3E635`
  - Texte : `#F8FAFC` / secondaire `#94A3B8`
  - Sémantique : succès `#34D399`, erreur `#FB7185`
- **Typographie** : *Space Grotesk* (titres), *Inter* (texte).
- **Composants** : cartes arrondies (`radius 16–24px`), bordures lumineuses au survol, boutons à dégradé néon, badges de type colorés (par attribut enum).
- **Animations** : flip 3D à l'élimination (opacité + désaturation), pulse sur le tour actif, confettis de victoire, transitions de pages. Durées 150–400 ms. Respect de `prefers-reduced-motion`.

### 8.2 Écrans

1. **Accueil / catalogue** — hero avec logo, CTA, grille de decks.
2. **Création de salon** — pseudo, deck, options.
3. **Rejoindre** — saisie du code.
4. **Lobby** — code partageable, joueurs, prêt, lancer.
5. **Sélection du secret** — grille, écran de confidentialité.
6. **Plateau de jeu** — grille centrale, panneau questions/chat, indicateur de tour, bouton « Deviner ».
7. **Résultat** — révélation, revanche.
8. **Règles / À propos** — page statique.

Wireframes détaillés à produire en phase de design (Figma ou équivalent) avant intégration.

### 8.3 Responsive et accessibilité

- Mobile-first, breakpoints 360 / 768 / 1024 / 1440 px.
- Plateau : défilement horizontal maîtrisé sur petit écran, taille de carte ≥ 72 px.
- Contraste WCAG AA, navigation clavier complète, `aria-label` sur les cartes, focus visibles, alternatives textuelles aux images, information jamais portée par la couleur seule.

## 9. Exigences non fonctionnelles

| Domaine          | Exigence                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------ |
| **Performance**  | Lighthouse ≥ 90 ; JS initial ≤ 200 Ko gzip ; première interaction < 2 s en 4G ; images lazy-loadées |
| **Compatibilité**| Chrome, Firefox, Safari, Edge (2 dernières versions) ; iOS 15+ / Android 10+                |
| **Sécurité**     | RLS + RPC serveur, secrets jamais transmis à l'adversaire, validation Zod côté client, pas de secrets dans le repo |
| **Vie privée**   | Aucune donnée personnelle en V1 ; pseudo + identifiant anonyme ; pas d'analytics invasif    |
| **Qualité**      | Couverture tests moteur de jeu ≥ 80 % ; build bloquant si typecheck/tests échouent           |
| **Disponibilité**| Dépend de GitHub Pages + Supabase ; message clair si backend injoignable                    |
| **SEO**          | Métadonnées, Open Graph, titres par page (le jeu reste une SPA)                             |

## 10. Planning et jalons

| Jalon               | Contenu                                                                                   | Durée estimée |
| ------------------- | ----------------------------------------------------------------------------------------- | ------------- |
| **J1 — Socle**      | Scaffold Vite/TS/Tailwind, tokens de design, CI/CD Pages, deck de démo original, catalogue | 2 j           |
| **J2 — Moteur local** | State machine, plateau, questions, élimination, victoire, écran de résultat               | 3 j           |
| **J3 — Backend**    | Schéma Supabase, RLS, RPC, auth anonyme, tests SQL                                         | 3 j           |
| **J4 — En ligne**   | Création/rejoindre salon, lobby, présence, sync temps réel, reconnexion                    | 3 j           |
| **J5 — Polish**     | Animations, sons, responsive, accessibilité, 2ᵉ deck, chat                                 | 2 j           |
| **J6 — Livraison**  | E2E, perf, docs, mise en production                                                        | 2 j           |

**Total : ~15 jours-homme** (3 semaines à temps partiel).

## 11. Critères d'acceptation (Definition of Done)

- [ ] Un visiteur crée un salon, partage le code, un second joueur rejoint, la partie se joue jusqu'à la victoire.
- [ ] Rafraîchir la page en cours de partie restaure l'état exact.
- [ ] Le personnage secret d'un joueur n'apparaît **jamais** dans les données lisibles par l'autre (test automatisé).
- [ ] Le mode local fonctionne de bout en bout hors ligne (une fois le site chargé).
- [ ] Ajouter un deck valide déclenche un déploiement réussi ; un deck invalide fait échouer la CI avec un message clair.
- [ ] Le site est utilisable au clavier et lisible sur mobile 360 px.
- [ ] Lighthouse ≥ 90 sur les 4 catégories.
- [ ] Aucune erreur console en parcours nominal.

## 12. Risques et points d'attention

| Risque                                         | Impact          | Mitigation                                                                                     |
| ---------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------- |
| **Droits d'auteur** (ex. Pokémon)              | Élevé : site public | N'utiliser des images sous licence que si autorisé ; fournir un deck de démo **original** ; documenter la responsabilité de l'utilisateur pour ses decks |
| **Triche** (inspection réseau)                 | Moyen           | Secrets stockés serveur, jamais envoyés à l'adversaire ; règles dans les RPC                     |
| **Supabase en pause** (7 j d'inactivité)       | Moyen           | Cron GitHub Actions de keep-alive ; doc de réactivation                                         |
| **Limites free tier**                          | Faible (MVP)    | 200 connexions simultanées suffisantes ; surveiller l'usage                                     |
| **Fuite du chat / contenu**                    | Faible          | Chat privé par salon, filtre basique, limite de longueur                                        |
| **Complexité SPA sur Pages**                   | Faible          | HashRouter + `base` Vite                                                                        |
| **Images lourdes**                             | Moyen           | Validation poids/format au build, WebP, lazy-load                                                |

## 13. Livrables

1. Ce cahier des charges (versionné dans `docs/`).
2. Code source React/Vite/TS complet + migrations Supabase.
3. Deck de démonstration original + guide `docs/DECKS.md`.
4. Documentation de déploiement et de configuration.
5. CI/CD opérationnelle et site en ligne sur GitHub Pages.
6. Rapport de tests (unitaires + E2E) et résultats Lighthouse.

## 14. Décisions ouvertes (à confirmer avant dev)

1. **Univers du deck de démo** : personnages originaux, animaux, ou autre thème libre de droits ? *(proposé : personnages originaux)*
2. **Règle de la mauvaise réponse** : défaite immédiate (classique) ou simple perte de tour ? *(proposé : défaite immédiate)*
3. **Chat** : conserver les messages après la partie (24 h) ou les supprimer à la fin ?
4. **Sons** : effets sonores inclus par défaut (avec toggle) ou totalement absents ?
5. **Nom de domaine** : rester en `…github.io/QuiEstCe/` ou prévoir un domaine personnalisé plus tard ?
6. **PWA** : prévue en V2 ou dès le MVP pour le mode local ?
