import { useState } from 'react';
import { Link } from 'react-router-dom';
import { decks } from '../../decks';
import { DeckCard } from '../../components/DeckCard';
import { SiteHeader } from '../../components/SiteHeader';

export default function CataloguePage() {
  const [search, setSearch] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<string>('all');

  const totalCharacters = decks.reduce((sum, deck) => sum + deck.characters.length, 0);
  const themes = Array.from(new Set(decks.map((d) => d.theme)));

  const filteredDecks = decks.filter((deck) => {
    const matchesTheme = selectedTheme === 'all' || deck.theme === selectedTheme;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || deck.name.toLowerCase().includes(q) || deck.description.toLowerCase().includes(q);
    return matchesTheme && matchesSearch;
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
              Catalogue · {decks.length} decks · {totalCharacters} personnages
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
              onClick={() => setSelectedTheme('all')}
              className={`chip ${selectedTheme === 'all' ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
            >
              Tous ({decks.length})
            </button>
            {themes.map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => setSelectedTheme(theme)}
                className={`chip capitalize ${selectedTheme === theme ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
              >
                {theme}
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