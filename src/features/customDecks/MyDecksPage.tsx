import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { decks as officialDecks } from '../../decks';
import type { Deck } from '../../game/deckSchema';
import { SiteHeader } from '../../components/SiteHeader';
import { deckAssetUrl } from '../../lib/assets';
import {
  buildCustomDeck,
  deleteCustomDeck,
  saveCustomDeck,
  useCustomDecks,
  type CustomCardPick,
} from '../../lib/customDecksStore';

export default function MyDecksPage() {
  const customDecks = useCustomDecks();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [picks, setPicks] = useState<CustomCardPick[]>([]);

  const [filterDeckId, setFilterDeckId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const allCatalogCards = useMemo<CustomCardPick[]>(() => {
    return officialDecks.flatMap((deck) =>
      deck.characters.map((character) => ({
        sourceDeckId: deck.id,
        sourceDeckName: deck.name,
        character,
      })),
    );
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCatalogCards.filter((item) => {
      if (filterDeckId !== 'all' && item.sourceDeckId !== filterDeckId) return false;
      if (q && !item.character.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allCatalogCards, filterDeckId, search]);

  const pickKey = (item: CustomCardPick) => `${item.sourceDeckId}:${item.character.id}`;
  const selectedKeys = useMemo(() => new Set(picks.map(pickKey)), [picks]);

  function startNewDeck() {
    setEditingId(null);
    setName('');
    setDescription('');
    setPicks([]);
    setIsCreating(true);
  }

  function startEditDeck(deck: Deck) {
    setEditingId(deck.id);
    setName(deck.name);
    setDescription(deck.description);
    // Reconstruire les picks depuis les cartes sauvegardées
    const restored: CustomCardPick[] = deck.characters.map((char) => ({
      sourceDeckId: deck.id,
      sourceDeckName: String(char.attributes.univers ?? deck.name),
      character: char,
    }));
    setPicks(restored);
    setIsCreating(true);
  }

  function toggleCard(item: CustomCardPick) {
    const key = pickKey(item);
    setPicks((prev) =>
      prev.some((p) => pickKey(p) === key)
        ? prev.filter((p) => pickKey(p) !== key)
        : [...prev, item],
    );
  }

  function handleSave() {
    if (!name.trim() || picks.length < 4) return;
    const deck = buildCustomDeck({
      id: editingId ?? undefined,
      name,
      description,
      picks,
    });
    saveCustomDeck(deck);
    setIsCreating(false);
    setEditingId(null);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 transition hover:text-neon-cyan"
            >
              ← Retour à l'accueil
            </Link>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">
              Créateur · {customDecks.length} deck{customDecks.length > 1 ? 's' : ''}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Mes Decks</h1>
          </div>
          {!isCreating && (
            <button type="button" onClick={startNewDeck} className="btn btn-primary">
              + Créer un deck perso
            </button>
          )}
        </div>

        {!isCreating ? (
          customDecks.length === 0 ? (
            <div className="glass p-12 text-center">
              <p className="text-4xl">🧩</p>
              <h2 className="mt-4 font-display text-xl font-bold">Aucun deck personnalisé</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-400">
                Compose ton propre deck en mélangeant les personnages de n'importe quel univers du
                catalogue, puis sélectionne-le en créant une partie locale ou en ligne.
              </p>
              <button type="button" onClick={startNewDeck} className="btn btn-primary mt-6">
                Créer mon premier deck
              </button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {customDecks.map((deck) => (
                <article key={deck.id} className="glass overflow-hidden p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="chip border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan">
                        Perso · {deck.characters.length} persos
                      </span>
                      <h2 className="mt-3 font-display text-2xl font-bold">{deck.name}</h2>
                      <p className="mt-1 text-sm text-ink-400">{deck.description}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2 overflow-hidden">
                    {deck.characters.slice(0, 6).map((c) => (
                      <img
                        key={c.id}
                        src={c.image}
                        alt={c.name}
                        className="h-12 w-12 rounded-lg bg-night-950/60 object-contain p-0.5"
                      />
                    ))}
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link to={`/local/${deck.id}`} className="btn btn-primary flex-1">
                      Jouer en local
                    </Link>
                    <Link to={`/online/new/${deck.id}`} className="btn btn-ghost flex-1">
                      En ligne
                    </Link>
                    <button
                      type="button"
                      onClick={() => startEditDeck(deck)}
                      className="btn btn-subtle px-3"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomDeck(deck.id)}
                      className="btn btn-subtle px-3 text-rose-400 hover:text-rose-300"
                    >
                      Supprimer
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-6">
            <div className="glass space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-ink-400">
                    Nom du deck
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: All-Stars Perso"
                    className="w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-2.5 text-sm text-ink-100 outline-none focus:border-neon-cyan/60"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-ink-400">
                    Description (optionnel)
                  </label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mon mélange favori…"
                    className="w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-2.5 text-sm text-ink-100 outline-none focus:border-neon-cyan/60"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p className="text-sm text-ink-300">
                  <strong className="text-neon-cyan">{picks.length}</strong> personnage
                  {picks.length > 1 ? 's' : ''} sélectionné{picks.length > 1 ? 's' : ''}{' '}
                  <span className="text-xs text-ink-400">(minimum 4)</span>
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="btn btn-subtle"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={!name.trim() || picks.length < 4}
                    className="btn btn-primary"
                  >
                    {editingId ? 'Enregistrer les modifications' : 'Sauvegarder le deck'}
                  </button>
                </div>
              </div>
            </div>

            {/* Filtres du catalogue source */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterDeckId('all')}
                  className={`chip ${filterDeckId === 'all' ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
                >
                  Tous ({allCatalogCards.length})
                </button>
                {officialDecks.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setFilterDeckId(d.id)}
                    className={`chip ${filterDeckId === d.id ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un personnage…"
                className="w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-2 text-sm text-ink-100 outline-none focus:border-neon-cyan/60 sm:w-64"
              />
            </div>

            {/* Grille cliquable de toutes les cartes */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {filteredCatalog.map((item) => {
                const key = pickKey(item);
                const active = selectedKeys.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleCard(item)}
                    className={`relative flex flex-col overflow-hidden rounded-xl border text-left transition ${
                      active
                        ? 'border-neon-cyan bg-neon-cyan/15 ring-1 ring-neon-cyan'
                        : 'border-white/10 bg-night-950/50 hover:border-white/30'
                    }`}
                  >
                    {active && (
                      <span className="absolute right-2 top-2 z-10 rounded-full bg-neon-cyan px-1.5 py-0.5 text-[10px] font-bold text-night-950">
                        ✓
                      </span>
                    )}
                    <div className="aspect-square w-full bg-night-950/40 p-2">
                      <img
                        src={deckAssetUrl(item.sourceDeckId, item.character.image)}
                        alt={item.character.name}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-ink-100">
                        {item.character.name}
                      </p>
                      <p className="truncate text-[10px] text-ink-400">{item.sourceDeckName}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </>
  );
}