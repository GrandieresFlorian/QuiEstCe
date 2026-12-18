import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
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
import {
  charactersEliminatedForAnswer,
  type GeneratedQuestion,
  type QuestionAnswer,
} from '../game/questions';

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
export type LoggedAnswer = QuestionAnswer | 'joker';

export interface RoomPublicPlayer {
  uid: string;
  name: string;
  ready: boolean;
  hasSecret: boolean;
  sniperTokens?: number;
  silenceTokens?: number;
}

export interface RoomLogEntry {
  id: string;
  text: string;
  askedByUid: string;
  answers: Record<string, LoggedAnswer>
  /** Rétrocompatibilité avec les anciennes parties 1v1 */
  answer?: LoggedAnswer;
  isPrivate?: boolean; // <-- ajouter
  targetUid?: string;
}

export type PendingQuestion = GeneratedQuestion & {
  askedByUid: string;
  expectedUids: string[];
  answers: Record<string, LoggedAnswer>
  isPrivate?: boolean; // <-- ajouter
  targetUid?: string;
};

export interface PendingGuess {
  byUid: string;
  characterId: string;
  targetUid: string;
}

export interface OnlineRoom {
  code: string;
  deckId: string;
  deckSnapshot?: Deck;
  status: RoomStatus;
  maxPlayers: 2 | 3 | 4;
  onlyCommonKnown?: boolean;
  hostUid: string;
  guestUid: string | null;
  turnOrder: string[];
  eliminatedUids: string[];
  players: Record<string, RoomPublicPlayer>;
  activeCharacterIds: string[];
  turnUid: string | null;
  pendingQuestion: PendingQuestion | null;
  pendingGuess: PendingGuess | null;
  log: RoomLogEntry[];
  winnerUid: string | null;
  finishReason: FinishReason | null;
  revealedSecrets?: Record<string, string>;
  rematchVotes: Record<string, boolean>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateState {
  secret: string | null;
  eliminatedByTarget: Record<string, string[]>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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

function getNextAliveUid(room: OnlineRoom, fromUid: string, newlyEliminated: string[] = []): string {
  const dead = new Set([...(room.eliminatedUids ?? []), ...newlyEliminated]);
  const order = room.turnOrder?.length ? room.turnOrder : Object.keys(room.players);
  const startIdx = order.indexOf(fromUid);
  for (let i = 1; i <= order.length; i++) {
    const candidate = order[(startIdx + i) % order.length];
    if (!dead.has(candidate)) return candidate;
  }
  return fromUid;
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

  // Attend que Firebase ait fini de restaurer la session existante
  await fb.auth.authStateReady();

  if (fb.auth.currentUser) return fb.auth.currentUser.uid;

  const { signInAnonymously } = await import('firebase/auth');
  try {
    const cred = await signInAnonymously(fb.auth);
    return cred.user.uid;
  } catch {
    return null;
  }
}

export async function createRoom(
  deck: Deck,
  playerName: string,
  maxPlayers: 2 | 3 | 4 = 2,
): Promise<{ ok: true; code: string; uid: string } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: 'Le mode en ligne nécessite Firebase (non configuré).' };
  const uid = await ensureSignedIn();
  if (!uid) {
    return {
      ok: false,
      error: "Connexion requise. Connecte-toi à un compte (ou active l'auth anonyme dans Firebase).",
    };
  }

  const activeCharacterIds = pickActiveCharacterIds(deck);

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeCode();
    const ref = doc(db, 'rooms', code);
    const snap = await getDoc(ref);
    if (snap.exists()) continue;

    const room: OnlineRoom = {
      code,
      deckId: deck.id,
      deckSnapshot: deck,
      status: 'lobby',
      maxPlayers,
      onlyCommonKnown: false,
      hostUid: uid,
      guestUid: null,
      turnOrder: [uid],
      eliminatedUids: [],
      players: {
        [uid]: {
          uid,
          name: playerName.trim().slice(0, 16) || 'Hôte',
          ready: false,
          hasSecret: false,
        },
      },
      activeCharacterIds,
      turnUid: uid,
      pendingQuestion: null,
      pendingGuess: null,
      log: [],
      winnerUid: null,
      finishReason: null,
      rematchVotes: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, room);
    await setDoc(doc(db, 'rooms', code, 'boards', uid), { eliminatedByTarget: {} });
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
  if (!db) return { ok: false, error: 'Le mode en ligne nécessite Firebase (non configuré).' };
  const uid = await ensureSignedIn();
  if (!uid) {
    return {
      ok: false,
      error: "Connexion requise. Connecte-toi à un compte (ou active l'auth anonyme dans Firebase).",
    };
  }

  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) return { ok: false, error: 'Code invalide.' };
  const ref = doc(db, 'rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('NOT_FOUND');
      const room = snap.data() as OnlineRoom;
      if (room.players[uid]) return; // joueur qui revient

      const currentCount = Object.keys(room.players).length;
      const max = room.maxPlayers ?? 2;
      if (currentCount >= max) throw new Error('FULL');
      if (room.status !== 'lobby') throw new Error('STARTED');

      const nextOrder = room.turnOrder?.includes(uid)
        ? room.turnOrder
        : [...(room.turnOrder ?? Object.keys(room.players)), uid];

      tx.update(ref, {
        guestUid: room.guestUid ?? uid,
        turnOrder: nextOrder,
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
    if (msg === 'FULL') return { ok: false, error: 'Ce salon est déjà complet.' };
    if (msg === 'STARTED') return { ok: false, error: 'La partie a déjà commencé.' };
    return { ok: false, error: 'Impossible de rejoindre le salon.' };
  }

  await setDoc(doc(db, 'rooms', code, 'boards', uid), { eliminatedByTarget: {} }, { merge: true });
  await setDoc(doc(db, 'rooms', code, 'secrets', uid), { secret: null }, { merge: true });
  return { ok: true, code, uid };
}

export async function changeRoomMaxPlayers(code: string, maxPlayers: 2 | 3 | 4): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const ref = doc(db, 'rooms', code);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const room = snap.data() as OnlineRoom;
  if (room.status !== 'lobby') return;
  if (Object.keys(room.players).length > maxPlayers) return;
  await updateDoc(ref, { maxPlayers, updatedAt: serverTimestamp() });
}

export async function changeRoomOnlyCommonKnown(
  code: string,
  onlyCommonKnown: boolean,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), {
    onlyCommonKnown,
    updatedAt: serverTimestamp(),
  });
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
        if (!snap.exists()) {
          onRoom(null);
          return;
        }
        const raw = snap.data() as Partial<OnlineRoom>;
        onRoom({
          ...(raw as OnlineRoom),
          maxPlayers: raw.maxPlayers ?? 2,
          turnOrder: raw.turnOrder ?? Object.keys(raw.players ?? {}),
          eliminatedUids: raw.eliminatedUids ?? [],
          rematchVotes: raw.rematchVotes ?? {},
          log: raw.log ?? [],
        });
      },
      () => onRoom(null),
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
    let eliminatedByTarget: Record<string, string[]> = {};
    const emit = () => onPrivate({ secret, eliminatedByTarget });
    unsubS = onSnapshot(
      doc(db, 'rooms', code, 'secrets', uid),
      (snap) => {
        secret = (snap.data()?.secret as string | null) ?? null;
        emit();
      },
      () => {},
    );
    unsubB = onSnapshot(
      doc(db, 'rooms', code, 'boards', uid),
      (snap) => {
        const data = snap.data();
        eliminatedByTarget =
          data?.eliminatedByTarget && typeof data.eliminatedByTarget === 'object'
            ? (data.eliminatedByTarget as Record<string, string[]>)
            : {};
        emit();
      },
      () => {},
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

export async function startGame(
  code: string,
  deck: Deck,
  allowedCharacterIds?: string[],
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  let activeCharacterIds: string[];
  if (allowedCharacterIds && allowedCharacterIds.length > 0) {
    const pool = [...allowedCharacterIds];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const maxCards = deck.grid.cols * deck.grid.rows;
    activeCharacterIds = pool.slice(0, maxCards);
  } else {
    activeCharacterIds = pickActiveCharacterIds(deck);
  }

  const snap = await getDoc(doc(db, 'rooms', code));
  const room = snap.data() as OnlineRoom | undefined;
  const updates: Record<string, unknown> = {
    status: 'picking',
    activeCharacterIds,
    eliminatedUids: [],
    updatedAt: serverTimestamp(),
  };

  if (room) {
    for (const pid of Object.keys(room.players)) {
      updates[`players.${pid}.sniperTokens`] = 1;
      updates[`players.${pid}.silenceTokens`] = 1;
    }
  }

  await updateDoc(doc(db, 'rooms', code), updates);
}

export async function pickSecret(code: string, uid: string, characterId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await setDoc(doc(db, 'rooms', code, 'secrets', uid), { secret: characterId }, { merge: true });
  await updateDoc(doc(db, 'rooms', code), {
    [`players.${uid}.hasSecret`]: true,
    updatedAt: serverTimestamp(),
  });

  const ref = doc(db, 'rooms', code);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as OnlineRoom;
    const players = Object.values(room.players);
    if (room.status === 'picking' && players.length >= 2 && players.every((p) => p.hasSecret)) {
      const order = room.turnOrder?.length ? room.turnOrder : players.map((p) => p.uid);
      const starter = order[Math.floor(Math.random() * order.length)];
      tx.update(ref, {
        status: 'playing',
        turnOrder: order,
        turnUid: starter,
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function toggleEliminate(
  code: string,
  uid: string,
  targetUid: string,
  characterId: string,
): Promise<void> {
  const db = await getDb();
  if (!db || !targetUid) return;
  const ref = doc(db, 'rooms', code, 'boards', uid);
  const snap = await getDoc(ref);
  const existing = (snap.data()?.eliminatedByTarget as Record<string, string[]> | undefined) ?? {};
  const current = Array.isArray(existing[targetUid]) ? existing[targetUid] : [];
  const next = current.includes(characterId)
    ? current.filter((id) => id !== characterId)
    : [...current, characterId];
  await setDoc(ref, { eliminatedByTarget: { ...existing, [targetUid]: next } }, { merge: true });
}

export async function toggleEliminateMany(
  code: string,
  uid: string,
  targetUids: string[],
  characterId: string,
  eliminate: boolean,
): Promise<void> {
  const db = await getDb();
  if (!db || targetUids.length === 0) return;

  const ref = doc(db, 'rooms', code, 'boards', uid);
  const snap = await getDoc(ref);
  const existing = (snap.data()?.eliminatedByTarget as Record<string, string[]> | undefined) ?? {};
  const nextMap: Record<string, string[]> = { ...existing };

  for (const targetUid of targetUids) {
    const current = new Set(Array.isArray(nextMap[targetUid]) ? nextMap[targetUid] : []);
    if (eliminate) current.add(characterId);
    else current.delete(characterId);
    nextMap[targetUid] = Array.from(current);
  }

  await setDoc(ref, { eliminatedByTarget: nextMap }, { merge: true });
}

export async function askQuestion(
  code: string,
  uid: string,
  question: GeneratedQuestion,
  targetUid?: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const ref = doc(db, 'rooms', code);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const room = snap.data() as OnlineRoom;
  const dead = new Set(room.eliminatedUids ?? []);

  const currentTokens = room.players[uid]?.sniperTokens ?? 0;
  const isTargeted = Boolean(
    targetUid && targetUid !== uid && !dead.has(targetUid) && currentTokens > 0,
  );
  const expectedUids = isTargeted
    ? [targetUid!]
    : Object.keys(room.players).filter((pid) => pid !== uid && !dead.has(pid));

  if (expectedUids.length === 0) return;

  const updates: Record<string, unknown> = {
    pendingQuestion: {
      ...question,
      askedByUid: uid,
      expectedUids,
      answers: {},
      ...(isTargeted ? { isPrivate: true, targetUid } : {}),
    },
    updatedAt: serverTimestamp(),
  };

  if (isTargeted) {
    updates[`players.${uid}.sniperTokens`] = Math.max(0, currentTokens - 1);
  }

  await updateDoc(ref, updates);
}

export async function cancelQuestion(code: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await updateDoc(doc(db, 'rooms', code), {
    pendingQuestion: null,
    updatedAt: serverTimestamp(),
  });
}

export async function answerQuestion(
  code: string,
  answeringUid: string,
  answer: QuestionAnswer | 'joker',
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
    if (!pending.expectedUids.includes(answeringUid)) return;
    if (pending.answers?.[answeringUid]) return;

    const isJoker = answer === 'joker';
    const currentSilence = room.players[answeringUid]?.silenceTokens ?? 0;
    if (isJoker && currentSilence <= 0) return;

    const updatedAnswers: Record<string, LoggedAnswer> = {
      ...(pending.answers ?? {}),
      [answeringUid]: answer,
    };

    const askerUid = pending.askedByUid;

    // On ne fait l'auto-élimination que si ce n'est pas un joker
    if (!isJoker) {
      const boardRef = doc(db, 'rooms', code, 'boards', askerUid);
      const boardSnap = await tx.get(boardRef);
      const existingMap =
        (boardSnap.data()?.eliminatedByTarget as Record<string, string[]> | undefined) ?? {};
      const currentForTarget = Array.isArray(existingMap[answeringUid])
        ? existingMap[answeringUid]
        : [];
      const active = deck.characters.filter((c) => room.activeCharacterIds.includes(c.id));
      const newly = charactersEliminatedForAnswer(deck, pending, answer, active);
      const mergedForTarget = Array.from(new Set([...currentForTarget, ...newly]));

      tx.set(
        boardRef,
        { eliminatedByTarget: { ...existingMap, [answeringUid]: mergedForTarget } },
        { merge: true },
      );
    }

    const tokenUpdate = isJoker
      ? { [`players.${answeringUid}.silenceTokens`]: Math.max(0, currentSilence - 1) }
      : {};

    const allAnswered = pending.expectedUids.every((id) => Boolean(updatedAnswers[id]));
    if (!allAnswered) {
      tx.update(ref, {
        pendingQuestion: { ...pending, answers: updatedAnswers },
        ...tokenUpdate,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const entry: RoomLogEntry = {
      id: `q-${(room.log?.length ?? 0) + 1}`,
      text: pending.text,
      askedByUid: askerUid,
      answers: updatedAnswers,
      answer,
      ...(pending.isPrivate ? { isPrivate: true, targetUid: pending.targetUid } : {}),
    };

    const nextTurnUid = getNextAliveUid(room, askerUid);
    tx.update(ref, {
      pendingQuestion: null,
      log: [...(room.log ?? []), entry],
      turnUid: nextTurnUid,
      ...tokenUpdate,
      updatedAt: serverTimestamp(),
    });
  });
}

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
    const eliminatedPlayerUid = correct ? myUid : guess.byUid;
    const nextEliminated = Array.from(
      new Set([...(room.eliminatedUids ?? []), eliminatedPlayerUid]),
    );
    const alive = Object.keys(room.players).filter((pid) => !nextEliminated.includes(pid));

    const updates: Record<string, unknown> = {
      eliminatedUids: nextEliminated,
      pendingGuess: null,
      pendingQuestion: null,
      updatedAt: serverTimestamp(),
    };

    if (correct) {
      updates[`revealedSecrets.${myUid}`] = mySecret;
    }

    if (alive.length <= 1) {
      updates.status = 'finished';
      updates.winnerUid = alive[0] ?? guess.byUid;
      updates.finishReason = correct ? 'correct-guess' : 'wrong-guess';
      updates[`revealedSecrets.${myUid}`] = mySecret;
    } else {
      updates.turnUid = getNextAliveUid(room, guess.byUid, nextEliminated);
    }

    tx.update(ref, updates);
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
    const playerIds = Object.keys(room.players);
    const nextVotes = { ...(room.rematchVotes ?? {}), [uid]: true };
    const allReady = playerIds.every((pid) => Boolean(nextVotes[pid]));

    if (allReady) {
      const activeCharacterIds = pickActiveCharacterIds(deck);
      const players: Record<string, RoomPublicPlayer> = {};
      for (const [pid, p] of Object.entries(room.players)) {
        players[pid] = {
          ...p,
          ready: false,
          hasSecret: false,
          sniperTokens: 1,
          silenceTokens: 1,
        };
      }
      tx.update(ref, {
        status: 'picking',
        activeCharacterIds,
        turnUid: room.hostUid,
        eliminatedUids: [],
        pendingQuestion: null,
        pendingGuess: null,
        log: [],
        winnerUid: null,
        finishReason: null,
        revealedSecrets: {},
        rematchVotes: {},
        players,
        updatedAt: serverTimestamp(),
      });
      for (const pid of playerIds) {
        tx.set(doc(db, 'rooms', code, 'boards', pid), { eliminatedByTarget: {} });
        tx.set(doc(db, 'rooms', code, 'secrets', pid), { secret: null });
      }
    } else {
      tx.update(ref, { rematchVotes: nextVotes, updatedAt: serverTimestamp() });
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
    deckSnapshot: deck,
    activeCharacterIds,
    updatedAt: serverTimestamp(),
  };

  for (const pid of Object.keys(room.players)) {
    updates[`players.${pid}.ready`] = false;
  }

  await updateDoc(doc(db, 'rooms', code), updates);
}