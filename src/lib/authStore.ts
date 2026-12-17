import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from './firebase';

export interface UserStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
}

export interface UserProfile {
  id: string;
  email: string;
  pseudo: string;
  createdAt: string;
  stats: UserStats;
}

type AuthResult = { ok: true } | { ok: false; error: string };

interface AuthState {
  profile: UserProfile | null;
  ready: boolean;
  mode: 'firebase' | 'local';
  // fallback local (utilisé uniquement si Firebase n'est pas configuré)
  localUsers: LocalUser[];
  localCurrentUserId: string | null;
  register: (input: { email: string; pseudo: string; password: string }) => Promise<AuthResult>;
  login: (input: { email: string; password: string }) => Promise<AuthResult>;
  loginWithGoogle: () => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfile: (input: { pseudo: string }) => Promise<AuthResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  recordGameResult: (result: 'win' | 'loss') => Promise<void>;
}

interface LocalUser {
  id: string;
  email: string;
  pseudo: string;
  passwordHash: string;
  createdAt: string;
  stats: UserStats;
}

const memoryStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function getStorage(): StateStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // ignore
  }
  return memoryStorage;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `u_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

async function hashPassword(password: string): Promise<string> {
  // Fallback local uniquement (quand Firebase n'est pas configuré).
  // En mode Firebase, le mot de passe est géré par Firebase Auth (jamais stocké par nous).
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const data = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 0;
  for (let i = 0; i < password.length; i++) hash = (hash * 31 + password.charCodeAt(i)) | 0;
  return `fallback_${Math.abs(hash)}`;
}

function defaultStats(): UserStats {
  return { gamesPlayed: 0, wins: 0, losses: 0 };
}

function mapFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cet e-mail.';
    case 'auth/invalid-email':
      return 'Adresse e-mail invalide.';
    case 'auth/weak-password':
      return 'Le mot de passe doit faire au moins 6 caractères.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'E-mail ou mot de passe incorrect.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Réessaie dans quelques instants.';
    case 'auth/network-request-failed':
      return 'Erreur réseau. Vérifie ta connexion.';
    case 'permission-denied':
      return "Permissions Firestore insuffisantes. Vérifie les règles Firebase.";
    case 'auth/popup-closed-by-user':
      return 'Connexion Google annulée.';
    case 'auth/popup-blocked':
      return 'La fenêtre Google a été bloquée par ton navigateur. Autorise les pop-ups et réessaie.';
    case 'auth/account-exists-with-different-credential':
      return 'Un compte existe déjà avec cet e-mail via un autre mode de connexion.';
    default:
      return 'Une erreur est survenue. Réessaie.';
  }
}

let _auth: import('firebase/auth').Auth | null = null;
let _db: import('firebase/firestore').Firestore | null = null;

export async function getFirebase() {
  if (!isFirebaseConfigured) return null;
  if (_auth && _db) return { auth: _auth, db: _db };
  const [{ initializeApp, getApps }, { getAuth }, { getFirestore }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const app = getApps().length
    ? getApps()[0]
    : initializeApp(firebaseConfig as Record<string, string>);
  _auth = getAuth(app);
  _db = getFirestore(app);
  return { auth: _auth, db: _db };
}

async function fetchProfile(uid: string, fallbackEmail: string): Promise<UserProfile | null> {
  const fb = await getFirebase();
  if (!fb) return null;
  const ref = doc(fb.db, 'users', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    // Profil manquant (ex. compte créé avant l'ajout de Firestore) : on le crée.
    const profile: UserProfile = {
      id: uid,
      email: fallbackEmail,
      pseudo: fallbackEmail.split('@')[0]?.slice(0, 16) || 'Joueur',
      createdAt: new Date().toISOString(),
      stats: defaultStats(),
    };
    await setDoc(
      ref,
      {
        email: profile.email,
        pseudo: profile.pseudo,
        createdAt: serverTimestamp(),
        stats: profile.stats,
      },
      { merge: true },
    );
    return profile;
  }
  const data = snap.data() as Partial<UserProfile> & {
    createdAt?: unknown;
    stats?: Partial<UserStats>;
  };
  const createdAt =
    typeof data.createdAt === 'string'
      ? data.createdAt
      : data.createdAt && typeof (data.createdAt as { toDate?: () => Date }).toDate === 'function'
        ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
        : new Date().toISOString();
  return {
    id: uid,
    email: (data.email as string) || fallbackEmail,
    pseudo: (data.pseudo as string) || 'Joueur',
    createdAt,
    stats: {
      gamesPlayed: Number(data.stats?.gamesPlayed ?? 0),
      wins: Number(data.stats?.wins ?? 0),
      losses: Number(data.stats?.losses ?? 0),
    },
  };
}

function localProfileFromUser(user: LocalUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    pseudo: user.pseudo,
    createdAt: user.createdAt,
    stats: user.stats,
  };
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      profile: null,
      ready: !isFirebaseConfigured, // mode local prêt immédiatement
      mode: isFirebaseConfigured ? 'firebase' : 'local',
      localUsers: [],
      localCurrentUserId: null,

      register: async ({ email, pseudo, password }) => {
        const normalizedEmail = normalizeEmail(email);
        const cleanPseudo = pseudo.trim().slice(0, 16);

        if (!isValidEmail(normalizedEmail)) return { ok: false, error: 'Adresse e-mail invalide.' };
        if (cleanPseudo.length < 2)
          return { ok: false, error: 'Le pseudo doit faire au moins 2 caractères.' };
        if (password.length < 6)
          return { ok: false, error: 'Le mot de passe doit faire au moins 6 caractères.' };

        const fb = await getFirebase();
        if (!fb) {
          // Fallback local (pas de Firebase configuré)
          if (get().localUsers.some((u) => u.email === normalizedEmail)) {
            return { ok: false, error: 'Un compte existe déjà avec cet e-mail.' };
          }
          const passwordHash = await hashPassword(password);
          const user: LocalUser = {
            id: makeId(),
            email: normalizedEmail,
            pseudo: cleanPseudo,
            passwordHash,
            createdAt: new Date().toISOString(),
            stats: defaultStats(),
          };
          set((state) => ({
            localUsers: [...state.localUsers, user],
            localCurrentUserId: user.id,
            profile: localProfileFromUser(user),
          }));
          return { ok: true };
        }

        try {
          // Le mot de passe est traité par Firebase Auth (hash sécurisé côté serveur) :
          // il n'est jamais stocké en clair ni dans Firestore.
          const cred = await createUserWithEmailAndPassword(fb.auth, normalizedEmail, password);
          const profile: UserProfile = {
            id: cred.user.uid,
            email: normalizedEmail,
            pseudo: cleanPseudo,
            createdAt: new Date().toISOString(),
            stats: defaultStats(),
          };
          try {
            await setDoc(doc(fb.db, 'users', cred.user.uid), {
              email: normalizedEmail,
              pseudo: cleanPseudo,
              createdAt: serverTimestamp(),
              stats: defaultStats(),
            });
          } catch {
            // Le compte Auth est créé ; le profil Firestore sera recréé au prochain chargement.
          }
          set({ profile });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: mapFirebaseError(err) };
        }
      },

      login: async ({ email, password }) => {
        const normalizedEmail = normalizeEmail(email);
        const fb = await getFirebase();
        if (!fb) {
          const user = get().localUsers.find((u) => u.email === normalizedEmail);
          if (!user) return { ok: false, error: 'E-mail ou mot de passe incorrect.' };
          const passwordHash = await hashPassword(password);
          if (user.passwordHash !== passwordHash)
            return { ok: false, error: 'E-mail ou mot de passe incorrect.' };
          set({ localCurrentUserId: user.id, profile: localProfileFromUser(user) });
          return { ok: true };
        }
        try {
          const cred = await signInWithEmailAndPassword(fb.auth, normalizedEmail, password);
          const profile = await fetchProfile(cred.user.uid, normalizedEmail);
          set({ profile });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: mapFirebaseError(err) };
        }
      },

      loginWithGoogle: async () => {
        const fb = await getFirebase();
        if (!fb) {
          return {
            ok: false,
            error: "La connexion Google nécessite Firebase (non configuré en mode local).",
          };
        }
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          const cred = await signInWithPopup(fb.auth, provider);
          const fallbackEmail = cred.user.email ?? '';
          const profile = await fetchProfile(cred.user.uid, fallbackEmail);
          // Si c'est un tout nouveau compte et que Google fournit un nom, on l'utilise comme pseudo initial
          if (profile && cred.user.displayName && profile.pseudo === fallbackEmail.split('@')[0]?.slice(0, 16)) {
            const googlePseudo = cred.user.displayName.trim().slice(0, 16);
            if (googlePseudo.length >= 2) {
              await setDoc(doc(fb.db, 'users', cred.user.uid), { pseudo: googlePseudo }, { merge: true });
              set({ profile: { ...profile, pseudo: googlePseudo } });
              return { ok: true };
            }
          }
          set({ profile });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: mapFirebaseError(err) };
        }
      },

      logout: async () => {
        const fb = await getFirebase();
        if (!fb) {
          set({ localCurrentUserId: null, profile: null });
          return;
        }
        await signOut(fb.auth);
        set({ profile: null });
      },

      updateProfile: async ({ pseudo }) => {
        const cleanPseudo = pseudo.trim().slice(0, 16);
        if (cleanPseudo.length < 2)
          return { ok: false, error: 'Le pseudo doit faire au moins 2 caractères.' };
        const { profile } = get();
        if (!profile) return { ok: false, error: 'Aucun compte connecté.' };

        const fb = await getFirebase();
        if (!fb) {
          set((state) => ({
            localUsers: state.localUsers.map((u) =>
              u.id === profile.id ? { ...u, pseudo: cleanPseudo } : u,
            ),
            profile: { ...profile, pseudo: cleanPseudo },
          }));
          return { ok: true };
        }

        try {
          await setDoc(doc(fb.db, 'users', profile.id), { pseudo: cleanPseudo }, { merge: true });
          set({ profile: { ...profile, pseudo: cleanPseudo } });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: mapFirebaseError(err) };
        }
      },

      sendPasswordReset: async (email) => {
        const normalizedEmail = normalizeEmail(email);
        if (!isValidEmail(normalizedEmail)) {
          return { ok: false, error: 'Adresse e-mail invalide.' };
        }
        const fb = await getFirebase();
        if (!fb) {
          return {
            ok: false,
            error: "L'envoi d'e-mail nécessite Firebase (non disponible en mode local).",
          };
        }
        try {
          await sendPasswordResetEmail(fb.auth, normalizedEmail);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: mapFirebaseError(err) };
        }
      },

      recordGameResult: async (result) => {
        const { profile } = get();
        if (!profile) return;

        const nextStats: UserStats = {
          gamesPlayed: profile.stats.gamesPlayed + 1,
          wins: profile.stats.wins + (result === 'win' ? 1 : 0),
          losses: profile.stats.losses + (result === 'loss' ? 1 : 0),
        };

        const fb = await getFirebase();
        if (!fb) {
          set((state) => {
            const localUsers = state.localUsers.map((u) =>
              u.id === profile.id ? { ...u, stats: nextStats } : u,
            );
            const me = localUsers.find((u) => u.id === profile.id);
            return { localUsers, profile: me ? localProfileFromUser(me) : state.profile };
          });
          return;
        }

        try {
          const ref = doc(fb.db, 'users', profile.id);
          await updateDoc(ref, {
            'stats.gamesPlayed': increment(1),
            'stats.wins': increment(result === 'win' ? 1 : 0),
            'stats.losses': increment(result === 'loss' ? 1 : 0),
          });
          set({ profile: { ...profile, stats: nextStats } });
        } catch {
          // Document manquant : on le (re)crée avec les stats calculées.
          try {
            await setDoc(
              doc(fb.db, 'users', profile.id),
              {
                email: profile.email,
                pseudo: profile.pseudo,
                createdAt: profile.createdAt,
                stats: nextStats,
              },
              { merge: true },
            );
            set({ profile: { ...profile, stats: nextStats } });
          } catch {
            // Silencieux : ne pas bloquer la fin de partie.
          }
        }
      },
    }),
    {
      name: 'quiestce-auth',
      storage: createJSONStorage(getStorage),
      partialize: (state) => ({
        // En mode Firebase, la session est gérée par Firebase Auth.
        // On persiste uniquement le fallback local.
        localUsers: state.localUsers,
        localCurrentUserId: state.localCurrentUserId,
      }),
    },
  ),
);

export function useCurrentUser(): UserProfile | null {
  return useAuth((state) => state.profile);
}

// À appeler une fois au démarrage (main.tsx) pour synchroniser la session Firebase.
export async function initAuth(): Promise<void> {
  const fb = await getFirebase();
  if (!fb) {
    const { localUsers, localCurrentUserId } = useAuth.getState();
    const me = localUsers.find((u) => u.id === localCurrentUserId) ?? null;
    useAuth.setState({ profile: me ? localProfileFromUser(me) : null, ready: true, mode: 'local' });
    return;
  }

  onAuthStateChanged(fb.auth, async (user: FirebaseUser | null) => {
    if (!user) {
      useAuth.setState({ profile: null, ready: true, mode: 'firebase' });
      return;
    }
    try {
      const profile = await fetchProfile(user.uid, user.email ?? '');
      useAuth.setState({ profile, ready: true, mode: 'firebase' });
    } catch {
      // On garde une session minimale si Firestore est momentanément indisponible.
      useAuth.setState({
        profile: {
          id: user.uid,
          email: user.email ?? '',
          pseudo: user.email?.split('@')[0]?.slice(0, 16) || 'Joueur',
          createdAt: new Date().toISOString(),
          stats: defaultStats(),
        },
        ready: true,
        mode: 'firebase',
      });
    }
  });
}

