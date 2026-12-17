import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeckCard } from '../../components/DeckCard';
import { SiteHeader } from '../../components/SiteHeader';
import { useAllDecks } from '../../lib/customDecksStore';

type CategoryId = 'all' | 'games' | 'anime' | 'movies' | 'creators' | 'custom';

const CATEGORIES: { id: CategoryId; label: string; themes: string[] }[] = [
  {
    id: 'games',
    label: 'Jeux vidéo',
    themes: ['pokemon', 'persona', 'lol', 'smash', 'kingdom-hearts', 'gaming'],
  },
  {
    id: 'anime',
    label: 'Animes / Mangas',
    themes: ['jojo', 'anime', 'manga'],
  },
  {
    id: 'movies',
    label: 'Cinéma / Séries',
    themes: ['marvel', 'disney', 'cinema', 'series'],
  },
  {
    id: 'creators',
    label: 'Créateurs',
    themes: ['youtube', 'twitch', 'creators'],
  },
  {
    id: 'custom',
    label: 'Perso',
    themes: ['perso'],
  },
];

function getDeckCategory(theme: string): CategoryId {
  const normalized = theme.trim().toLowerCase();
  const match = CATEGORIES.find((cat) => cat.themes.includes(normalized));
  return match?.id ?? 'games';
}

export default function CataloguePage() {
  const allDecks = useAllDecks();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');

  const totalCharacters = useMemo(
    () => allDecks.reduce((sum, deck) => sum + deck.characters.length, 0),
    [allDecks],
  );

  // Calcule le nombre de decks par catégorie et masque les catégories vides
  const categoryCounts = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    for (const deck of allDecks) {
      const cat = getDeckCategory(deck.theme);
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return counts;
  }, [allDecks]);

  const visibleCategories = CATEGORIES.filter((cat) => (categoryCounts.get(cat.id) ?? 0) > 0);

  const filteredDecks = allDecks.filter((deck) => {
    const matchesCategory =
      selectedCategory === 'all' || getDeckCategory(deck.theme) === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || deck.name.toLowerCase().includes(q) || deck.description.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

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
              Catalogue · {allDecks.length} decks · {totalCharacters} personnages
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
              Choisis ton terrain de jeu
            </h1>
          </div>
          <p className="max-w-sm text-sm text-ink-400">
            Chaque deck définit ses personnages, sa grille et ses questions. De nouveaux decks
            sont ajoutés régulièrement par le créateur.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`chip ${selectedCategory === 'all' ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
            >
              Tous ({allDecks.length})
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`chip ${selectedCategory === cat.id ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
              >
                {cat.label} ({categoryCounts.get(cat.id) ?? 0})
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un deck…"
            className="w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-2 text-sm text-ink-100 outline-none transition focus:border-neon-cyan/60 sm:w-64"
          />
        </div>

        {filteredDecks.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2">
            {filteredDecks.map((deck) => (
              <DeckCard key={deck.id} deck={deck} />
            ))}
          </div>
        ) : (
          <div className="glass p-10 text-center text-sm text-ink-400">
            Aucun deck ne correspond à ta recherche « {search} ».
          </div>
        )}
      </main>
    </>
  );
}