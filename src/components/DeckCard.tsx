import { Link } from 'react-router-dom';
import type { Deck } from '../game/deckSchema';
import { deckAssetUrl } from '../lib/assets';

export function DeckCard({ deck }: { deck: Deck }) {
  return (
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
          <h2 className="font-display text-2xl font-bold">{deck.name}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-400">{deck.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/local/${deck.id}`} className="btn btn-primary flex-1 whitespace-nowrap">
            Jouer en local
          </Link>
          <Link to={`/online/new/${deck.id}`} className="btn btn-ghost flex-1 whitespace-nowrap">
            Créer une partie en ligne
          </Link>
        </div>
      </div>
    </article>
  );
}
