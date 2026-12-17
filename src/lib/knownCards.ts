import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { getFirebase } from './authStore';

export async function setKnownCardsForDeck(
  uid: string,
  deckId: string,
  characterIds: string[],
): Promise<void> {
  const fb = await getFirebase();
  if (!fb) return;
  await setDoc(
    doc(fb.db, 'publicProfiles', uid, 'knownCards', deckId),
    { characterIds, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function getKnownCardsForDeck(uid: string, deckId: string): Promise<string[]> {
  const fb = await getFirebase();
  if (!fb) return [];
  const snap = await getDoc(doc(fb.db, 'publicProfiles', uid, 'knownCards', deckId));
  if (!snap.exists()) return [];
  const data = snap.data();
  return Array.isArray(data?.characterIds) ? (data.characterIds as string[]) : [];
}

export function subscribeKnownCards(
  uid: string,
  deckId: string,
  onChange: (ids: string[]) => void,
): Unsubscribe {
  let unsub: Unsubscribe = () => {};
  void getFirebase().then((fb) => {
    if (!fb) return;
    unsub = onSnapshot(
      doc(fb.db, 'publicProfiles', uid, 'knownCards', deckId),
      (snap) => {
        const data = snap.data();
        onChange(Array.isArray(data?.characterIds) ? (data.characterIds as string[]) : []);
      },
      () => onChange([]),
    );
  });
  return () => unsub();
}