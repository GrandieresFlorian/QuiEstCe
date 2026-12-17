import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Character, Deck } from '../game/deckSchema';
import { deckAssetUrl } from '../lib/assets';
import { useAuth, useCurrentUser } from '../lib/authStore';
import { setKnownCardsForDeck, subscribeKnownCards } from '../lib/knownCards';
import { subscribeFriends, type Friend } from '../lib/friends';

function formatAttributeValue(value: string | boolean | string[]): string {
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (Array.isArray(value)) return value.join(', ');
  return value;
}

export function DeckCard({ deck }: { deck: Deck }) {
  const user = useCurrentUser();
  const { mode } = useAuth();
  const canSaveKnown = Boolean(user && mode === 'firebase');

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedChar, setSelectedChar] = useState<Character | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [viewedUid, setViewedUid] = useState<string | null>(null); // null = moi
  const knownSet = useMemo(() => new Set(knownIds), [knownIds]);

  useEffect(() => {
    if (!canSaveKnown) return;
    return subscribeFriends(setFriends);
  }, [canSaveKnown]);

  // Remplace l'effet subscribeKnownCards existant par :
  const targetUid = viewedUid ?? user?.id;
  useEffect(() => {
    if (!canSaveKnown || !targetUid) {
      setKnownIds([]);
      return;
    }
    return subscribeKnownCards(targetUid, deck.id, setKnownIds);
  }, [canSaveKnown, targetUid, deck.id]);

  const filteredCharacters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return deck.characters;
    return deck.characters.filter((c) => c.name.toLowerCase().includes(q));
  }, [deck.characters, query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  function openPreview() {
    setQuery('');
    setSelectedChar(null);
    setSelectionMode(false);
    setIsOpen(true);
  }

  async function saveKnown(nextIds: string[]) {
    if (!canSaveKnown || !user) return;
    setKnownIds(nextIds);
    setSaving(true);
    try {
      await setKnownCardsForDeck(user.id, deck.id, nextIds);
    } finally {
      setSaving(false);
    }
  }

  function toggleKnown(characterId: string) {
    const next = knownSet.has(characterId)
      ? knownIds.filter((id) => id !== characterId)
      : [...knownIds, characterId];
    void saveKnown(next);
  }

  function selectAllKnown() {
    void saveKnown(deck.characters.map((c) => c.id));
  }

  function clearAllKnown() {
    void saveKnown([]);
  }

  return (
    <>
      <article className="glass group overflow-hidden">
        <div className="relative aspect-[16/9] overflow-hidden">
          <img
            src={deckAssetUrl(deck.id, deck.cover)}
            alt={`Couverture du deck ${deck.name}`}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-night-950/65 via-transparent to-night-950" />
          <span className="chip absolute left-4 top-4 border-white/15 bg-night-950/85 capitalize text-ink-100 shadow-lg backdrop-blur-md">
            {deck.theme}
          </span>
          <span className="chip absolute right-4 top-4 border-white/15 bg-night-950/85 text-ink-100 shadow-lg backdrop-blur-md">
            {deck.characters.length} persos
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">{deck.name}</h2>
              {canSaveKnown && knownIds.length > 0 && (
                <span className="chip border-emerald-400/35 bg-emerald-500/10 text-xs text-emerald-300">
                  {knownIds.length}/{deck.characters.length} connues
                </span>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-400">{deck.description}</p>
          </div>
          <div>
            <button type="button" onClick={openPreview} className="btn btn-primary w-full">
              Prévisualiser ({deck.characters.length} personnages)
            </button>
          </div>
        </div>
      </article>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/80 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`preview-title-${deck.id}`}
            onClick={() => setIsOpen(false)}
          >
            <div
              className="glass flex max-h-[88dvh] w-full max-w-5xl flex-col overflow-hidden border-white/15 bg-night-900/95 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* En-tête de la modale */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-neon-cyan">
                    Prévisualisation · Grille {deck.grid.cols}×{deck.grid.rows}
                  </span>
                  <h3 id={`preview-title-${deck.id}`} className="mt-1 font-display text-2xl font-bold">
                    {deck.name}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrer un personnage…"
                    className="w-48 rounded-xl border border-white/10 bg-night-950/70 px-3.5 py-2 text-sm text-ink-100 outline-none transition focus:border-neon-cyan/60 sm:w-56"
                  />
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="btn btn-subtle px-3 py-2 text-sm"
                    aria-label="Fermer la prévisualisation"
                  >
                    Fermer ✕
                  </button>
                </div>
              </div>

              {/* Barre d'outils : sélection des cartes connues */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-6 py-3">
                {canSaveKnown ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {friends.length > 0 && (
                        <select
                          value={viewedUid ?? ''}
                          onChange={(e) => {
                            const next = e.target.value || null;
                            setViewedUid(next);
                            if (next) setSelectionMode(false);
                          }}
                          className="rounded-xl border border-white/10 bg-night-950/70 px-3 py-1.5 text-xs text-ink-100 outline-none focus:border-neon-cyan/60"
                        >
                          <option value="">Mes cartes</option>
                          {friends.map((f) => (
                            <option key={f.uid} value={f.uid}>
                              Cartes de {f.pseudo}
                            </option>
                          ))}
                        </select>
                      )}

                      {!viewedUid && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectionMode((prev) => !prev);
                            setSelectedChar(null);
                          }}
                          className={`chip transition ${
                            selectionMode
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                              : 'hover:border-white/25'
                          }`}
                        >
                          {selectionMode ? '✓ Mode sélection actif' : 'Sélectionner les cartes que je connais'}
                        </button>
                      )}

                      <span className="text-xs text-ink-400">
                        {knownIds.length} / {deck.characters.length} connues
                        {saving ? ' · sauvegarde…' : ''}
                      </span>
                    </div>

                    {selectionMode && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={selectAllKnown}
                          className="btn btn-subtle px-3 py-1 text-xs"
                        >
                          Tout cocher
                        </button>
                        <button
                          type="button"
                          onClick={clearAllKnown}
                          className="btn btn-subtle px-3 py-1 text-xs"
                        >
                          Tout décocher
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-ink-400">
                    Connecte-toi en ligne (Firebase) pour sauvegarder les cartes que tu connais et les partager avec tes amis.
                  </p>
                )}
              </div>

              {/* Fiche attributs si un personnage est cliqué (en mode normal) */}
              {!selectionMode && selectedChar && (
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-neon-cyan/5 px-6 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={deckAssetUrl(deck.id, selectedChar.image)}
                      alt={selectedChar.name}
                      className="h-12 w-12 rounded-lg bg-night-950/60 object-contain p-1"
                    />
                    <div>
                      <p className="font-display font-bold text-ink-100">{selectedChar.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {Object.entries(deck.attributes).map(([key, def]) => (
                          <span
                            key={key}
                            className="rounded-md border border-white/10 bg-night-950/70 px-2 py-0.5 text-xs text-ink-300"
                          >
                            <span className="text-ink-400">{def.label} :</span>{' '}
                            <strong className="font-medium text-ink-100">
                              {formatAttributeValue(selectedChar.attributes[key])}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedChar(null)}
                    className="text-xs text-ink-400 hover:text-ink-100"
                  >
                    Masquer les détails
                  </button>
                </div>
              )}

              {/* Grille de tous les personnages */}
              <div className="overflow-y-auto p-6">
                {filteredCharacters.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                    {filteredCharacters.map((character) => {
                      const isSelected = selectedChar?.id === character.id;
                      const isKnown = knownSet.has(character.id);
                      return (
                        <button
                          key={character.id}
                          type="button"
                          onClick={() => {
                            if (selectionMode) {
                              toggleKnown(character.id);
                            } else {
                              setSelectedChar(isSelected ? null : character);
                            }
                          }}
                          className={`group/card relative flex flex-col overflow-hidden rounded-xl border text-left transition ${
                            selectionMode
                              ? isKnown
                                ? 'border-emerald-400/70 bg-emerald-500/10'
                                : 'border-white/10 bg-night-950/40 opacity-65 hover:opacity-100'
                              : isSelected
                                ? 'border-neon-cyan bg-neon-cyan/10'
                                : 'border-white/10 bg-night-950/50 hover:border-neon-cyan/40 hover:bg-white/5'
                          }`}
                        >
                          {canSaveKnown && isKnown && (
                            <span
                              className="absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-night-950 shadow"
                              aria-label="Carte connue"
                            >
                              ✓
                            </span>
                          )}
                          <div className="aspect-square w-full bg-night-950/40 p-2">
                            <img
                              src={deckAssetUrl(deck.id, character.image)}
                              alt={character.name}
                              loading="lazy"
                              className="h-full w-full object-contain transition duration-300 group-hover/card:scale-105"
                            />
                          </div>
                          <p className="truncate px-2.5 py-2 text-xs font-semibold text-ink-100">
                            {character.name}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-ink-400">
                    Aucun personnage trouvé pour « {query} ».
                  </p>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}