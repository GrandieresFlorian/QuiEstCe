import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { NeonButton } from '../../components/NeonButton';
import type { Deck } from '../../game/deckSchema';
import { MAX_ACTIVE_CHARACTERS, type PlayerSlot } from '../../game/engine';
import { deckAssetUrl } from '../../lib/assets';
import { useCurrentUser } from '../../lib/authStore';
import { useSettings } from '../../lib/settingsStore';

interface SetupScreenProps {
  deck: Deck;
  decks: Deck[];
  onDeckChange: (deckId: string) => void;
  onStart: (names: Record<PlayerSlot, string>) => void;
}

export function SetupScreen({ deck, decks, onDeckChange, onStart }: SetupScreenProps) {
  const settings = useSettings();
  const user = useCurrentUser();
  const [names, setNames] = useState({
    p1: user?.pseudo ?? settings.player1Name,
    p2: settings.player2Name,
  });

  const valid = names.p1.trim().length >= 2 && names.p2.trim().length >= 2;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    const cleaned = {
      p1: names.p1.trim().slice(0, 16),
      p2: names.p2.trim().slice(0, 16),
    };
    settings.saveNames(cleaned.p1, cleaned.p2);
    onStart(cleaned);
  }

  const inputClass =
    'mt-1 w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-3 text-ink-100 outline-none transition focus:border-neon-cyan/60';

  return (
    <div className="space-y-6">
      <section className="glass p-5 sm:p-6" aria-labelledby="deck-choice-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-neon-cyan">Étape 1</p>
            <h1 id="deck-choice-title" className="mt-1 font-display text-2xl font-bold">
              Choisis ton deck
            </h1>
          </div>
          <Link
            to="/"
            className="text-xs text-ink-400 underline decoration-white/20 underline-offset-4 transition hover:text-ink-100"
          >
            Voir tout le catalogue
          </Link>
        </div>

        <div
          className="grid gap-3 sm:grid-cols-2"
          role="group"
          aria-label="Deck de la partie"
        >
          {decks.map((option) => {
            const active = option.id === deck.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) onDeckChange(option.id);
                }}
                className={[
                  'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                  active
                    ? 'border-neon-cyan/60 bg-neon-cyan/10 shadow-lg shadow-neon-cyan/10'
                    : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10',
                ].join(' ')}
              >
                <img
                  src={deckAssetUrl(option.id, option.cover)}
                  alt=""
                  className="h-16 w-24 shrink-0 rounded-xl object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{option.name}</span>
                  <span className="mt-0.5 block text-xs text-ink-400">
                    {option.characters.length} personnages · grille {option.grid.cols}×{option.grid.rows}
                  </span>
                </span>
                <span
                  className={[
                    'grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold',
                    active ? 'bg-neon-cyan text-night-950' : 'border border-white/15 text-ink-400',
                  ].join(' ')}
                  aria-hidden
                >
                  {active ? '✓' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="glass overflow-hidden">
          <img
            src={deckAssetUrl(deck.id, deck.cover)}
            alt={`Couverture du deck ${deck.name}`}
            className="h-52 w-full object-cover"
          />
          <div className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-widest text-neon-cyan">Mode local</p>
                <h2 className="mt-1 font-display text-3xl font-bold">{deck.name}</h2>
              </div>
              <span className="chip">
                {deck.characters.length > MAX_ACTIVE_CHARACTERS
                  ? `${MAX_ACTIVE_CHARACTERS} / ${deck.characters.length} par partie`
                  : `${deck.characters.length} personnages`}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-400">{deck.description}</p>
            {deck.characters.length > MAX_ACTIVE_CHARACTERS && (
              <p className="mt-3 rounded-xl border border-neon-cyan/20 bg-neon-cyan/10 px-3 py-2 text-sm text-ink-200">
                À chaque partie, {MAX_ACTIVE_CHARACTERS} personnages sont tirés au hasard parmi les{' '}
                {deck.characters.length} du deck.
              </p>
            )}
            <ul className="mt-5 grid grid-cols-2 gap-2 text-sm text-ink-300">
              <li className="rounded-xl bg-white/5 px-3 py-2">👥 2 joueurs · 1 écran</li>
              <li className="rounded-xl bg-white/5 px-3 py-2">🔒 Secrets masqués</li>
              <li className="rounded-xl bg-white/5 px-3 py-2">
                🎯 Grille {deck.grid.cols}×{deck.grid.rows}
              </li>
              <li className="rounded-xl bg-white/5 px-3 py-2">⚡ Questions rapides</li>
            </ul>
          </div>
        </section>

        <form onSubmit={handleSubmit} className="glass flex flex-col p-6">
          <p className="text-xs uppercase tracking-[0.3em] text-neon-cyan">Étape 2</p>
          <h2 className="mt-1 font-display text-2xl font-bold">Qui joue ?</h2>
          <p className="mt-1 text-sm text-ink-400">
            Les prénoms restent enregistrés sur cet appareil uniquement.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-ink-300">
              Joueur 1
              <input
                className={inputClass}
                value={names.p1}
                maxLength={16}
                autoComplete="off"
                placeholder="Ton prénom"
                onChange={(event) => setNames((current) => ({ ...current, p1: event.target.value }))}
              />
            </label>
            <label className="block text-sm font-medium text-ink-300">
              Joueur 2
              <input
                className={inputClass}
                value={names.p2}
                maxLength={16}
                autoComplete="off"
                placeholder="Le prénom de ton adversaire"
                onChange={(event) => setNames((current) => ({ ...current, p2: event.target.value }))}
              />
            </label>
          </div>

          <p className="mt-3 text-xs text-ink-400">2 caractères minimum par joueur.</p>

          <NeonButton type="submit" disabled={!valid} className="mt-6 w-full">
            Commencer la partie
          </NeonButton>
          <p className="mt-4 text-center text-xs leading-relaxed text-ink-400">
            Astuce : posez l'appareil entre vous deux, face à l'écran.
          </p>
        </form>
      </div>
    </div>
  );
}
