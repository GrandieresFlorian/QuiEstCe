import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebase } from './authStore';
import { isFirebaseConfigured } from './firebase';
import type { Deck } from '../game/deckSchema';
import { pickActiveCharacterIds, type FinishReason } from '../game/engine';
import { charactersEliminatedForAnswer, type GeneratedQuestion, type QuestionAnswer } from '../game/questions';
import { addDoc, collection, limit, orderBy, query } from 'firebase/firestore';

export interface ChatMessage {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAt?: unknown;
}

export async function sendChatMessage(
  code: string,
  uid: string,
  name: string,
  textRaw: string,
): Promise<void> {
  const db = await getDb();
  const text = textRaw.trim().slice(0, 200);
  if (!db || !text) return;
  await addDoc(collection(db, 'rooms', code, 'messages'), {
    uid,
    name: name.trim().slice(0, 16) || 'Joueur',
    text,
    createdAt: serverTimestamp(),
  });
}

export function subscribeChat(
  code: string,
  onMessages: (messages: ChatMessage[]) => void,
): Unsubscribe {
  let unsub: Unsubscribe = () => {};
  void getDb().then((db) => {
    if (!db) return;
    const q = query(
      collection(db, 'rooms', code, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50),
    );
    unsub = onSnapshot(q, (snap) => {
      onMessages(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        })),
      );
    });
  });
  return () => unsub();
}
export type RoomStatus = 'lobby' | 'picking' | 'playing' | 'finished';

export interface RoomPublicPlayer {
  uid: string;
  name: string;
  ready: boolean;
  hasSecret: boolean;
}

export interface RoomLogEntry {
  id: string;
  text: string;
  answer: QuestionAnswer;
  askedByUid: string;
  eliminated: string[];
}

export interface PendingGuess {
  byUid: string;
  characterId: string;
  targetUid: string;
}

export interface OnlineRoom {
  code: string;
  deckId: string;
  status: RoomStatus;
  hostUid: string;
  guestUid: string | null;
  players: Record<string, RoomPublicPlayer>; // keyed by uid
  activeCharacterIds: string[];
  turnUid: string | null;
  pendingQuestion: (GeneratedQuestion & { askedByUid: string }) | null;
  pendingGuess: PendingGuess | null;
  log: RoomLogEntry[];
  winnerUid: string | null;
  finishReason: FinishReason | null;
  revealedSecrets?: Record<string, string>;
  rematchHost: boolean;
  rematchGuest: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateState {
  secret: string | null;
  eliminated: string[];
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans O/0/I/1

function makeCode(length = 5): string {
  let out = '';
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : undefined;
  for (let i = 0; i < length; i++) {
    const idx = cryptoObj?.getRandomValues
      ? cryptoObj.getRandomValues(new Uint32Array(1))[0] % CODE_ALPHABET.length
      : Math.floor(Math.random() * CODE_ALPHABET.length);
    out += CODE_ALPHABET[idx];
  }
  return out;
}

export function isOnlineAvailable(): boolean {
  return isFirebaseConfigured;
}

async function getDb() {
  const fb = await getFirebase();
  return fb?.db ?? null;
}

export async function ensureSignedIn(): Promise<string | null> {
  const fb = await getFirebase();
  if (!fb) return null;
  if (fb.auth.currentUser) return fb.auth.currentUser.uid;
  // Connexion anonyme pour jouer sans compte (Firebase Auth > Anonymous à activer).
  const { signInAnonymously } = await import('firebase/auth');
  try {
    const cred = await signInAnonymously(fb.auth);
    return cred.user.uid;
  } catch {
    // Si l'anonyme n'est pas activé, on ne peut pas jouer en ligne sans compte.
    return null;
  }
}

export function getCurrentUid(): string | null {
  // sync best-effort; real uid comes from ensureSignedIn / auth listener
  return null;
}

export async function createRoom(
  deck: Deck,
  playerName: string,
): Promise<{ ok: true; code: string; uid: string } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: "Le mode en ligne nécessite Firebase (non configuré)." };
  const uid = await ensureSignedIn();
  if (!uid)
    return {
      ok: false,
      error: "Connexion requise. Connecte-toi à un compte (ou active l'auth anonyme dans Firebase).",
    };

  const activeCharacterIds = pickActiveCharacterIds(deck);

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeCode();
    const ref = doc(db, 'rooms', code);
    const snap = await getDoc(ref);
    if (snap.exists()) continue;

    const room: OnlineRoom = {
      code,
      deckId: deck.id,
      status: 'lobby',
      hostUid: uid,
      guestUid: null,
      players: {
        [uid]: { uid, name: playerName.trim().slice(0, 16) || 'Hôte', ready: false, hasSecret: false },
      },
      activeCharacterIds,
      turnUid: uid,
      pendingQuestion: null,
      pendingGuess: null,
      log: [],
      winnerUid: null,
      finishReason: null,
      rematchHost: false,
      rematchGuest: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, room);
    await setDoc(doc(db, 'rooms', code, 'boards', uid), { eliminated: [] });
    await setDoc(doc(db, 'rooms', code, 'secrets', uid), { secret: null });
    return { ok: true, code, uid };
  }
  return { ok: false, error: 'Impossible de générer un code de salon. Réessaie.' };
}

export async function joinRoom(
  codeRaw: string,
  playerName: string,
): Promise<{ ok: true; code: string; uid: string } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: "Le mode en ligne nécessite Firebase (non configuré)." };
  const uid = await ensureSignedIn();
  if (!uid)
    return {
      ok: false,
      error: "Connexion requise. Connecte-toi à un compte (ou active l'auth anonyme dans Firebase).",
    };

  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) return { ok: false, error: 'Code invalide.' };
  const ref = doc(db, 'rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('NOT_FOUND');
      const room = snap.data() as OnlineRoom;
      if (room.hostUid === uid) return; // hôte qui revient
      if (room.guestUid === uid) return; // invité qui revient
      if (room.guestUid) throw new Error('FULL');
      if (room.status !== 'lobby') throw new Error('STARTED');

      tx.update(ref, {
        guestUid: uid,
        [`players.${uid}`]: {
          uid,
          name: playerName.trim().slice(0, 16) || 'Invité',
          ready: false,
          hasSecret: false,
        },
        updatedAt: serverTimestamp(),
      });
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'NOT_FOUND') return { ok: false, error: 'Salon introuvable. Vérifie le code.' };
    if (msg === 'FULL') return { ok: false, error: 'Ce salon est déjà complet (2 joueurs max).' };
    if (msg === 'STARTED') return { ok: false, error: 'La partie a déjà commencé.' };
    return { ok: false, error: 'Impossible de rejoindre le salon.' };
  }

  await setDoc(doc(db, 'rooms', code, 'boards', uid), { eliminated: [] }, { merge: true });
  await setDoc(doc(db, 'rooms', code, 'secrets', uid), { secret: null }, { merge: true });
  return { ok: true, code, uid };
}

export function subscribeRoom(
  code: string,
  onRoom: (room: OnlineRoom | null) => void,
): Unsubscribe {
  let unsub: Unsubscribe = () => {};
  void getDb().then((db) => {
    if (!db) {
      onRoom(null);
      return;
    }
    unsub = onSnapshot(
      doc(db, 'rooms', code),
      (snap) => {
        onRoom(snap.exists() ? (snap.data() as OnlineRoom) : null);
      },
      () => {
        // Permission refusée / room inaccessible : on signale "introuvable".
        onRoom(null);
      },
    );
  });
  return () => unsub();
}

export function subscribePrivate(
  code: string,
  uid: string,
  onPrivate: (p: PrivateState) => void,
): Unsubscribe {
  let unsubS: Unsubscribe = () => {};
  let unsubB: Unsubscribe = () => {};
  void getDb().then((db) => {
    if (!db) return;
    let secret: string | null = null;
    let eliminated: string[] = [];
    const emit = () => onPrivate({ secret, eliminated });
    unsubS = onSnapshot(
      doc(db, 'rooms', code, 'secrets', uid),
      (snap) => {
        secret = (snap.data()?.secret as string | null) ?? null;
        emit();
      },
      () => {
        /* ignore */
      },
    );
    unsubB = onSnapshot(
      doc(db, 'rooms', code, 'boards', uid),
      (snap) => {
        const data = snap.data();
        eliminated = Array.isArray(data?.eliminated) ? (data.eliminated as string[]) : [];
        emit();
      },
      () => {
        /* ignore */
      },
    );
  });
  return () => {
    unsubS();
    unsubB();
  };
}

export async function setReady(code: string, uid: string, ready: boolean): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), {
    [`players.${uid}.ready`]: ready,
    updatedAt: serverTimestamp(),
  });
}

export async function startGame(code: string, deck: Deck): Promise<void> {
  const db = await getDb();
  if (!db) return;
  // fresh random selection when starting
  const activeCharacterIds = pickActiveCharacterIds(deck);
  await updateDoc(doc(db, 'rooms', code), {
    status: 'picking',
    activeCharacterIds,
    updatedAt: serverTimestamp(),
  });
}

export async function pickSecret(code: string, uid: string, characterId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await setDoc(doc(db, 'rooms', code, 'secrets', uid), { secret: characterId }, { merge: true });
  await updateDoc(doc(db, 'rooms', code), {
    [`players.${uid}.hasSecret`]: true,
    updatedAt: serverTimestamp(),
  });

  // if both picked, move to playing
  const snap = await getDoc(doc(db, 'rooms', code));
  if (!snap.exists()) return;
  const room = snap.data() as OnlineRoom;
  const players = Object.values(room.players);
  if (room.status === 'picking' && players.length === 2 && players.every((p) => p.hasSecret)) {
    const starter = Math.random() < 0.5 ? room.hostUid : (room.guestUid ?? room.hostUid);
    await updateDoc(doc(db, 'rooms', code), {
      status: 'playing',
      turnUid: starter,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function toggleEliminate(
  code: string,
  uid: string,
  characterId: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const ref = doc(db, 'rooms', code, 'boards', uid);
  const snap = await getDoc(ref);
  const current = Array.isArray(snap.data()?.eliminated) ? (snap.data()!.eliminated as string[]) : [];
  const next = current.includes(characterId)
    ? current.filter((id) => id !== characterId)
    : [...current, characterId];
  await setDoc(ref, { eliminated: next }, { merge: true });
}

export async function askQuestion(code: string, uid: string, question: GeneratedQuestion): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), {
    pendingQuestion: { ...question, askedByUid: uid },
    updatedAt: serverTimestamp(),
  });
}

export async function cancelQuestion(code: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), { pendingQuestion: null, updatedAt: serverTimestamp() });
}

export async function answerQuestion(
  code: string,
  answeringUid: string,
  answer: QuestionAnswer,
  deck: Deck,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const ref = doc(db, 'rooms', code);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as OnlineRoom;
    const pending = room.pendingQuestion;
    if (!pending || pending.askedByUid === answeringUid) return;

    const askerUid = pending.askedByUid;
    const boardRefDoc = doc(db, 'rooms', code, 'boards', askerUid);
    const boardSnap = await tx.get(boardRefDoc);
    const current = Array.isArray(boardSnap.data()?.eliminated)
      ? (boardSnap.data()!.eliminated as string[])
      : [];
    const active = deck.characters.filter((c) => room.activeCharacterIds.includes(c.id));
    const newly = charactersEliminatedForAnswer(deck, pending, answer, active);
    const merged = Array.from(new Set([...current, ...newly]));

    const entry: RoomLogEntry = {
      id: `q-${room.log.length + 1}`,
      text: pending.text,
      answer,
      askedByUid: askerUid,
      eliminated: newly,
    };

    tx.set(boardRefDoc, { eliminated: merged }, { merge: true });
    tx.update(ref, {
      pendingQuestion: null,
      log: [...room.log, entry],
      turnUid: answeringUid, // tour passe à celui qui a répondu
      updatedAt: serverTimestamp(),
    });
  });
}

// Le devineur pose une demande ; le propriétaire du secret la résout (pour ne pas exposer le secret).
export async function submitGuess(
  code: string,
  guessingUid: string,
  characterId: string,
  targetUid: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), {
    pendingGuess: { byUid: guessingUid, characterId, targetUid },
    updatedAt: serverTimestamp(),
  });
}

// Appelé par le client du joueur ciblé (qui connaît son propre secret) pour résoudre la devinette.
export async function resolvePendingGuessIfNeeded(
  code: string,
  myUid: string,
  mySecret: string | null,
): Promise<void> {
  const db = await getDb();
  if (!db || !mySecret) return;
  const ref = doc(db, 'rooms', code);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as OnlineRoom;
    const guess = room.pendingGuess;
    if (!guess || guess.targetUid !== myUid || room.status !== 'playing') return;
    const correct = guess.characterId === mySecret;
    tx.update(ref, {
      status: 'finished',
      winnerUid: correct ? guess.byUid : myUid,
      finishReason: correct ? 'correct-guess' : 'wrong-guess',
      [`revealedSecrets.${myUid}`]: mySecret,
      pendingGuess: null,
      pendingQuestion: null,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function requestRematch(code: string, uid: string, deck: Deck): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const ref = doc(db, 'rooms', code);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as OnlineRoom;
    const isHost = uid === room.hostUid;
    const rematchHost = isHost ? true : room.rematchHost;
    const rematchGuest = !isHost ? true : room.rematchGuest;

    if (rematchHost && rematchGuest) {
      const activeCharacterIds = pickActiveCharacterIds(deck);
      const players: Record<string, RoomPublicPlayer> = {};
      for (const [pid, p] of Object.entries(room.players)) {
        players[pid] = { ...p, ready: false, hasSecret: false };
      }
      tx.update(ref, {
        status: 'picking',
        activeCharacterIds,
        turnUid: room.hostUid,
        pendingQuestion: null,
        pendingGuess: null,
        log: [],
        winnerUid: null,
        finishReason: null,
        revealedSecrets: {},
        rematchHost: false,
        rematchGuest: false,
        players,
        updatedAt: serverTimestamp(),
      });
      for (const pid of Object.keys(room.players)) {
        tx.set(doc(db, 'rooms', code, 'boards', pid), { eliminated: [] });
        tx.set(doc(db, 'rooms', code, 'secrets', pid), { secret: null });
      }
    } else {
      tx.update(ref, { rematchHost, rematchGuest, updatedAt: serverTimestamp() });
    }
  });
}
export async function revealMySecretOnFinish(
  code: string,
  uid: string,
  secret: string | null,
): Promise<void> {
  const db = await getDb();
  if (!db || !secret) return;
  await updateDoc(doc(db, 'rooms', code), {
    [`revealedSecrets.${uid}`]: secret,
  });
}

export async function changeRoomDeck(code: string, deck: Deck): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const snap = await getDoc(doc(db, 'rooms', code));
  if (!snap.exists()) return;
  const room = snap.data() as OnlineRoom;
  if (room.status !== 'lobby') return;

  const activeCharacterIds = pickActiveCharacterIds(deck);
  const updates: Record<string, unknown> = {
    deckId: deck.id,
    activeCharacterIds,
    updatedAt: serverTimestamp(),
  };

  for (const pid of Object.keys(room.players)) {
    updates[`players.${pid}.ready`] = false;
  }

  await updateDoc(doc(db, 'rooms', code), updates);
}