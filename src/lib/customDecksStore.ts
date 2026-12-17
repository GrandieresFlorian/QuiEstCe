import { useSyncExternalStore } from 'react';
import { decks as officialDecks, getDeckById as getOfficialDeckById } from '../decks';
import type { Character, Deck } from '../game/deckSchema';
import { deckAssetUrl } from './assets';

const STORAGE_KEY = 'quiestce_custom_decks_v1';

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

function readStorage(): Deck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Deck[]) : [];
  } catch {
    return [];
  }
}

let cachedCustomDecks: Deck[] = readStorage();

function writeStorage(next: Deck[]) {
  cachedCustomDecks = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota plein ou navigation privée
  }
  emit();
}

/** Calcule une grille valide (cols × rows) proche du carré, max 50 cases comme deckSchema.ts */
function computeGrid(count: number): { cols: number; rows: number } {
  const target = count > 50 ? 50 : Math.max(4, count);
  if (target === 50) return { cols: 10, rows: 5 };
  let bestCols = Math.ceil(Math.sqrt(target));
  while (bestCols <= 10 && target % bestCols !== 0) bestCols++;
  if (bestCols <= 10 && target / bestCols <= 10) {
    return { cols: bestCols, rows: target / bestCols };
  }
  const cols = Math.min(10, Math.ceil(Math.sqrt(target)));
  const rows = Math.min(10, Math.ceil(target / cols));
  return { cols, rows };
}

export interface CustomCardPick {
  sourceDeckId: string;
  sourceDeckName: string;
  character: Character;
}

export function buildCustomDeck(params: {
  id?: string;
  name: string;
  description: string;
  picks: CustomCardPick[];
}): Deck {
  const slug =
    params.id ??
    `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const seenIds = new Set<string>();
  const characters: Character[] = params.picks.map((pick, index) => {
    const rawId = `${pick.sourceDeckId}-${pick.character.id}`
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-');
    let uniqueId = rawId;
    if (seenIds.has(uniqueId)) uniqueId = `${rawId}-${index}`;
    seenIds.add(uniqueId);

    // On fige l'URL d'image pour qu'elle reste valide même hors du deck d'origine
    const resolvedImage = deckAssetUrl(pick.sourceDeckId, pick.character.image);
    const fullImage = /^https?:\/\//i.test(resolvedImage)
      ? resolvedImage
      : `${window.location.origin}${resolvedImage}`;

    return {
      id: uniqueId,
      name: pick.character.name,
      image: fullImage,
      attributes: {
        univers: pick.sourceDeckName,
      },
    };
  });

  const universes = Array.from(
    new Set(params.picks.map((p) => p.sourceDeckName)),
  );
  const cover = characters[0]?.image ?? '';

  return {
    id: slug,
    name: params.name.trim(),
    description:
      params.description.trim() ||
      `Deck personnalisé (${characters.length} personnages issus de ${universes.length} univers).`,
    theme: 'perso',
    cover,
    grid: computeGrid(characters.length),
    attributes:
      universes.length >= 2
        ? {
            univers: {
              label: 'Univers',
              kind: 'enum',
              values: universes,
              questionPrefix: "Vient-il de l'univers",
            },
          }
        : {},
    characters,
  };
}

export function getCustomDecks(): Deck[] {
  return cachedCustomDecks;
}

export function getCustomDeckById(id: string): Deck | undefined {
  return cachedCustomDecks.find((d) => d.id === id);
}

export function getAnyDeckById(id: string): Deck | undefined {
  return getOfficialDeckById(id) ?? getCustomDeckById(id);
}

export function saveCustomDeck(deck: Deck): void {
  const idx = cachedCustomDecks.findIndex((d) => d.id === deck.id);
  const next =
    idx >= 0
      ? cachedCustomDecks.map((d) => (d.id === deck.id ? deck : d))
      : [deck, ...cachedCustomDecks];
  writeStorage(next);
}

export function deleteCustomDeck(id: string): void {
  writeStorage(cachedCustomDecks.filter((d) => d.id !== id));
}

export function useCustomDecks(): Deck[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => cachedCustomDecks,
    () => [],
  );
}

export function useAllDecks(): Deck[] {
  const custom = useCustomDecks();
  return [...officialDecks, ...custom];
}