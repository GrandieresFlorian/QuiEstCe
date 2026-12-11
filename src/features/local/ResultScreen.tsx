import { Link } from 'react-router-dom';
import { NeonButton } from '../../components/NeonButton';
import type { Character, Deck } from '../../game/deckSchema';
import { otherPlayer, type GameState, type PlayerSlot } from '../../game/engine';
import { deckAssetUrl } from '../../lib/assets';

interface ResultScreenProps {
  state: GameState;
  deck: Deck;
  characters: Character[];
  onRematch: () => void;
  onReset: () => void;
}

export function ResultScreen({ state, deck, characters, onRematch, onReset }: ResultScreenProps) {
  const winner = state.winner;
  if (!winner) return null;

  const loser = otherPlayer(winner);
  const reveal: PlayerSlot[] = [winner, loser];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="glass relative overflow-hidden p-6 text-center sm:p-10">
        <div
          className="absolute left-1/2 top-0 h-56 w-56 -translate-x-1/2 rounded-full bg-neon-violet/25 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <p className="text-xs uppercase tracking-[0.3em] text-ink-400">Partie terminée</p>
          <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            🏆 <span className="text-gradient">{state.names[winner]}</span> gagne !
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {state.finishReason === 'correct-guess'
              ? 'Bonne réponse : le personnage secret a été démasqué.'
              : `Mauvaise réponse : ${state.names[winner]} remporte la partie.`}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {reveal.map((slot) => {
              const character = characters.find((candidate) => candidate.id === state.secrets[slot]) ?? deck.characters.find((candidate) => candidate.id === state.secrets[slot]);
              return (
                <div
                  key={slot}
                  className={`rounded-2xl border p-4 ${
                    slot === winner
                      ? 'border-neon-cyan/40 bg-neon-cyan/10'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <p className="text-xs uppercase tracking-widest text-ink-400">
                    Secret de {state.names[slot]}
                  </p>
                  {character && (
                    <>
                      <img
                        src={deckAssetUrl(deck.id, character.image)}
                        alt={character.name}
                        className="mx-auto mt-3 h-32 w-32 rounded-2xl bg-night-900/60 object-contain p-2"
                      />
                      <p className="mt-3 font-display text-lg font-bold">{character.name}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-400">
            <span className="chip">{state.log.length} question(s) posée(s)</span>
            <span className="chip">
              {deck.characters.length - state.eliminated[winner].length} candidats restants
            </span>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <NeonButton onClick={onRematch}>Revanche</NeonButton>
            <NeonButton variant="ghost" onClick={onReset}>
              Changer de joueurs
            </NeonButton>
            <Link to="/" className="btn btn-ghost">
              Retour aux decks
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
