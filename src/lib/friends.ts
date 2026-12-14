import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebase, useAuth } from './authStore';
import { isFirebaseConfigured } from './firebase';

export interface Friend {
  uid: string;
  pseudo: string;
  friendCode: string;
  since?: unknown;
}

export interface GameInvite {
  id: string;
  roomCode: string;
  deckId: string;
  deckName: string;
  fromUid: string;
  fromPseudo: string;
  createdAt?: unknown;
  status: 'pending' | 'accepted' | 'declined';
}

export interface PublicProfile {
  uid: string;
  pseudo: string;
  friendCode: string;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeFriendCode(length = 6): string {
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

export function isFriendsAvailable(): boolean {
  return isFirebaseConfigured;
}

async function getDb() {
  const fb = await getFirebase();
  return fb?.db ?? null;
}

function currentProfile() {
  return useAuth.getState().profile;
}

export async function ensurePublicProfile(): Promise<PublicProfile | null> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return null;

  const profileRef = doc(db, 'publicProfiles', me.id);
  const existing = await getDoc(profileRef);
  if (existing.exists()) {
    const data = existing.data() as Partial<PublicProfile>;
    const code = typeof data.friendCode === 'string' && data.friendCode ? data.friendCode : null;
    if (code) {
      if (data.pseudo !== me.pseudo) {
        await setDoc(profileRef, { uid: me.id, pseudo: me.pseudo, friendCode: code }, { merge: true });
        await setDoc(doc(db, 'friendCodes', code), { uid: me.id, pseudo: me.pseudo, friendCode: code }, { merge: true });
      }
      return { uid: me.id, pseudo: me.pseudo, friendCode: code };
    }
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const friendCode = makeFriendCode();
    const codeRef = doc(db, 'friendCodes', friendCode);
    const codeSnap = await getDoc(codeRef);
    if (codeSnap.exists()) {
      const owner = (codeSnap.data() as { uid?: string }).uid;
      if (owner && owner !== me.id) continue;
    }
    const profile: PublicProfile = { uid: me.id, pseudo: me.pseudo, friendCode };
    await setDoc(profileRef, profile, { merge: true });
    await setDoc(codeRef, { uid: me.id, pseudo: me.pseudo, friendCode }, { merge: true });
    await setDoc(doc(db, 'users', me.id), { friendCode }, { merge: true });
    return profile;
  }

  const fallback = me.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase() || makeFriendCode();
  const profile: PublicProfile = { uid: me.id, pseudo: me.pseudo, friendCode: fallback };
  await setDoc(profileRef, profile, { merge: true });
  await setDoc(doc(db, 'friendCodes', fallback), { uid: me.id, pseudo: me.pseudo, friendCode: fallback }, { merge: true });
  await setDoc(doc(db, 'users', me.id), { friendCode: fallback }, { merge: true });
  return profile;
}

export async function findProfileByFriendCode(codeRaw: string): Promise<PublicProfile | null> {
  const db = await getDb();
  if (!db) return null;
  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) return null;
  const snap = await getDoc(doc(db, 'friendCodes', code));
  if (!snap.exists()) return null;
  const data = snap.data() as Partial<PublicProfile>;
  if (!data.uid || !data.friendCode) return null;
  return {
    uid: data.uid,
    pseudo: typeof data.pseudo === 'string' ? data.pseudo : 'Joueur',
    friendCode: data.friendCode,
  };
}

export async function addFriendByCode(
  codeRaw: string,
): Promise<{ ok: true; friend: Friend } | { ok: false; error: string }> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return { ok: false, error: "Connecte-toi à un compte en ligne pour ajouter des amis." };

  const target = await findProfileByFriendCode(codeRaw);
  if (!target) return { ok: false, error: 'Aucun joueur trouvé pour ce code.' };
  if (target.uid === me.id) return { ok: false, error: "Tu ne peux pas t'ajouter toi-même." };

  const myPublic = await ensurePublicProfile();
  const myFriendCode = myPublic?.friendCode ?? '';

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', me.id, 'friends', target.uid),
    {
      uid: target.uid,
      pseudo: target.pseudo,
      friendCode: target.friendCode,
      since: serverTimestamp(),
    },
    { merge: true },
  );
  batch.set(
    doc(db, 'users', target.uid, 'friends', me.id),
    {
      uid: me.id,
      pseudo: me.pseudo,
      friendCode: myFriendCode,
      since: serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();

  return { ok: true, friend: { uid: target.uid, pseudo: target.pseudo, friendCode: target.friendCode } };
}

export async function removeFriend(friendUid: string): Promise<void> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return;

  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', me.id, 'friends', friendUid));
  batch.delete(doc(db, 'users', friendUid, 'friends', me.id));
  await batch.commit();
}

export function subscribeFriends(onFriends: (friends: Friend[]) => void): Unsubscribe {
  let unsub: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    const me = currentProfile();
    if (!db || !me) {
      onFriends([]);
      return;
    }
    const col = collection(db, 'users', me.id, 'friends');
    unsub = onSnapshot(
      col,
      (snap) => {
        const list: Friend[] = snap.docs.map((d) => {
          const data = d.data() as Partial<Friend>;
          return {
            uid: (data.uid as string) || d.id,
            pseudo: typeof data.pseudo === 'string' ? data.pseudo : 'Joueur',
            friendCode: typeof data.friendCode === 'string' ? data.friendCode : '',
            since: data.since,
          };
        });
        list.sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
        onFriends(list);
      },
      () => onFriends([]),
    );
  })();
  return () => unsub();
}

export async function sendGameInvite(input: {
  toUid: string;
  roomCode: string;
  deckId: string;
  deckName: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return { ok: false, error: 'Connecte-toi pour inviter un ami.' };

  const invitesCol = collection(db, 'users', input.toUid, 'invites');
  const existing = await getDocs(
    query(invitesCol, where('roomCode', '==', input.roomCode), where('fromUid', '==', me.id), limit(1)),
  );
  if (!existing.empty) return { ok: true };

  const inviteRef = doc(invitesCol);
  const invite: Omit<GameInvite, 'id'> = {
    roomCode: input.roomCode,
    deckId: input.deckId,
    deckName: input.deckName,
    fromUid: me.id,
    fromPseudo: me.pseudo,
    createdAt: serverTimestamp(),
    status: 'pending',
  };
  await setDoc(inviteRef, invite);
  return { ok: true };
}

export function subscribeInvites(onInvites: (invites: GameInvite[]) => void): Unsubscribe {
  let unsub: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    const me = currentProfile();
    if (!db || !me) {
      onInvites([]);
      return;
    }
    const col = collection(db, 'users', me.id, 'invites');
    unsub = onSnapshot(
      col,
      (snap) => {
        const list: GameInvite[] = snap.docs.map((d) => {
          const data = d.data() as Partial<GameInvite>;
          return {
            id: d.id,
            roomCode: String(data.roomCode ?? ''),
            deckId: String(data.deckId ?? ''),
            deckName: String(data.deckName ?? 'Deck'),
            fromUid: String(data.fromUid ?? ''),
            fromPseudo: String(data.fromPseudo ?? 'Joueur'),
            createdAt: data.createdAt,
            status: data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending',
          };
        });
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return tb - ta;
        });
        onInvites(list);
      },
      () => onInvites([]),
    );
  })();
  return () => unsub();
}

export async function respondToInvite(inviteId: string, status: 'accepted' | 'declined'): Promise<void> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return;
  await setDoc(doc(db, 'users', me.id, 'invites', inviteId), { status }, { merge: true });
}

export async function deleteInvite(inviteId: string): Promise<void> {
  const db = await getDb();
  const me = currentProfile();
  if (!db || !me) return;
  await deleteDoc(doc(db, 'users', me.id, 'invites', inviteId));
}
