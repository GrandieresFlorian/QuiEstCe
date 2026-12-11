# Comptes & Firebase (sauvegarde en ligne)

Le jeu supporte deux modes d'authentification :

- **Firebase (en ligne, recommandé)** : comptes sauvegardés en ligne (Firestore) + session persistante.
- **Local (fallback automatique)** : si Firebase n'est pas configuré, le compte est stocké dans le navigateur (comme avant).

Le mode est choisi automatiquement : si les variables `VITE_FIREBASE_*` sont présentes, Firebase est utilisé.

Le mode **en ligne** (salons par code) repose aussi sur Firebase (Firestore + Auth). Sans configuration Firebase, les boutons en ligne affichent un message d'indisponibilité.

## Sécurité des mots de passe

- En mode **Firebase** : le mot de passe est géré par **Firebase Authentication** (hash/salage sécurisés côté serveur). Il n'est **jamais stocké en clair** et n'est **jamais écrit dans Firestore**.
- En mode **local** (fallback) : le mot de passe est hashé côté client (SHA-256) avant stockage local — ce n'est qu'un fallback hors-ligne, pas un substitut à une vraie auth serveur.

## Mise en place Firebase

1. Crée un projet sur https://console.firebase.google.com
2. Ajoute une application Web et récupère la config.
3. Active **Authentication > Sign-in method > Email/Password**.
4. (Recommandé pour le mode en ligne sans compte) Active **Authentication > Sign-in method > Anonymous**.
5. Crée une base **Cloud Firestore**.
6. Copie `.env.example` en `.env` et renseigne les valeurs :

```bash
cp .env.example .env
```

6. Installe les dépendances et lance le projet :

```bash
npm install
npm run dev
```

## Règles Firestore (à appliquer)

Dans Firestore > Règles. Les règles ci-dessous couvrent les comptes, les amis/invitations et le mode en ligne (salons).
Elles limitent l'accès aux joueurs du salon et gardent le **personnage secret** privé (lisible uniquement par son propriétaire).

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    function isUser(userId) {
      return signedIn() && request.auth.uid == userId;
    }

    // Comptes (profil + stats)
    match /users/{userId} {
      allow read, write: if isUser(userId);

      // Liste d'amis (privée)
      match /friends/{friendUid} {
        allow read, write: if isUser(userId);
      }

      // Invitations de partie reçues
      match /invites/{inviteId} {
        allow read, update, delete: if isUser(userId);
        // Un utilisateur connecté peut envoyer une invitation à un autre joueur.
        allow create: if signedIn()
          && request.resource.data.fromUid == request.auth.uid
          && request.resource.data.status == 'pending'
          && request.resource.data.roomCode is string;
      }
    }

    // Profil public (pseudo + code ami) : lisible par les utilisateurs connectés
    match /publicProfiles/{userId} {
      allow read: if signedIn();
      allow create, update: if isUser(userId);
    }

    // Résolution code ami -> uid (pas d'email exposé)
    match /friendCodes/{code} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.uid == request.auth.uid;
    }

    // Salons en ligne
    match /rooms/{code} {
      function isPlayer() {
        return signedIn() && request.auth.uid in resource.data.players.keys();
      }
      function isJoiningLobby() {
        return signedIn()
          && resource.data.status == 'lobby'
          && resource.data.guestUid == null
          && request.resource.data.guestUid == request.auth.uid
          && request.resource.data.hostUid == resource.data.hostUid
          && request.resource.data.code == resource.data.code;
      }

      // Création : utilisateur connecté, hôte = lui-même.
      allow create: if signedIn()
        && request.resource.data.hostUid == request.auth.uid
        && request.auth.uid in request.resource.data.players.keys();

      // Lecture : joueurs du salon, ou salon en lobby (pour permettre le join via code).
      // Le code de salon fait office de "capacité" partagée entre amis.
      allow read: if signedIn() && (isPlayer() || resource.data.status == 'lobby');

      // Mise à jour : joueurs du salon, ou un nouvel invité qui rejoint un lobby ouvert.
      allow update: if signedIn() && (isPlayer() || isJoiningLobby());

      // Secret : uniquement son propriétaire (jamais l'adversaire).
      match /secrets/{userId} {
        allow read, create, update: if isUser(userId);
      }

      // Plateau (éliminations) : uniquement son propriétaire.
      match /boards/{userId} {
        allow read, create, update: if isUser(userId);
      }
    }
  }
}
```

> Note : ces règles sont une base adaptée à un jeu entre amis (client de confiance). Pour une sécurité "compétitive",
> les actions critiques (résolution de devinette, validation des tours) devraient être vérifiées côté serveur (Cloud Functions).

## Données stockées (Firestore)

Collection `users/{uid}` :

- `email` (string)
- `pseudo` (string)
- `createdAt` (timestamp serveur)
- `stats.gamesPlayed` / `stats.wins` / `stats.losses` (numbers)
- `friendCode` (string, pratique pour retrouver son code)

Amis / invitations :

- `users/{uid}/friends/{friendUid}` : liste d'amis du joueur (uid, pseudo, code ami).
- `users/{uid}/invites/{inviteId}` : invitations de partie reçues (code salon, deck, expéditeur, statut).
- `publicProfiles/{uid}` : profil public minimal (pseudo + code ami), utilisé pour l'affichage.
- `friendCodes/{code}` : correspondance code ami -> uid/pseudo (permet l'ajout par code sans exposer l'email).

Salons en ligne :

- `rooms/{code}` : état public du salon (deck, statut, joueurs, tour, journal Q/R, devinette en cours, gagnant). **Pas de personnage secret ici.**
- `rooms/{code}/secrets/{uid}` : personnage secret du joueur (privé, lecture/écriture seulement par ce joueur).
- `rooms/{code}/boards/{uid}` : éliminations locales du joueur (privé).

> Aucune donnée de mot de passe n'est stockée dans Firestore. Les secrets de partie sont isolés par joueur via les règles.
