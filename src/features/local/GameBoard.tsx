import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { CharacterCard } from '../../components/CharacterCard';
import { Modal } from '../../components/Modal';
import { NeonButton } from '../../components/NeonButton';
import type { Character, Deck } from '../../game/deckSchema';
import { deckAssetUrl } from '../../lib/assets';

import {
  otherPlayer,
  type GameAction,
  type GameState,
} from '../../game/engine';
import { createCustomQuestion, generateQuestions, groupQuestions, type GeneratedQuestion } from '../../game/questions';

interface GameBoardProps {
  state: GameState;
  deck: Deck;
  characters: Character[];
  questions: GeneratedQuestion[];
  dispatch: (action: GameAction) => void;
}

type Mode = 'eliminate' | 'guess';

export function GameBoard({ state, deck, characters, questions, dispatch }: GameBoardProps) {
  const [mode, setMode] = useState<Mode>('eliminate');
  const [guessId, setGuessId] = useState<string | null>(null);

  const me = state.current;
  const opponent = otherPlayer(me);
  const meName = state.names[me];
  const opponentName = state.names[opponent];
  const pending = state.pendingQuestion;

  const myEliminated = useMemo(
    () => new Set(state.eliminated[me]),
    [state.eliminated, me],
  );
  const remaining = characters.length - myEliminated.size;
  const groups = useMemo(() => groupQuestions(deck, questions), [deck, questions]);
  const guessCharacter = characters.find((character) => character.id === guessId) ?? null;
  const responderSecretId = state.secrets[opponent];
  const responderSecret =
    characters.find((c) => c.id === responderSecretId) ??
    deck.characters.find((c) => c.id === responderSecretId) ??
    null;
  const [customQuestion, setCustomQuestion] = useState('');

  function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    dispatch({ type: 'ASK_QUESTION', question: createCustomQuestion(customQuestion) });
    setCustomQuestion('');
  }

  // Chaque joueur repart en mode « Éliminer » et sans sélection en cours.
  useEffect(() => {
    setMode('eliminate');
    setGuessId(null);
  }, [me]);

  function handleCard(characterId: string) {
    if (state.phase !== 'turn' || pending) return;
    if (mode === 'eliminate') {
      dispatch({ type: 'TOGGLE_ELIMINATE', characterId });
    } else {
      setGuessId(characterId);
    }
  }

  const modeButtonClass = (value: Mode) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition ${
      mode === value ? 'bg-white/10 text-ink-100' : 'text-ink-400 hover:text-ink-100'
    }`;

  return (
    <>
      <div className="space-y-5">
        <div className="glass flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon-cyan opacity-60" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-neon-cyan" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-ink-400">Au tour de</p>
              <p className="font-display text-xl font-bold">{meName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
            <span className="chip">🕵️ Adversaire : {opponentName}</span>
            <span className="chip">🎯 {remaining} candidats</span>
          </div>

          <div
            className="inline-flex rounded-full border border-white/10 bg-white/5 p-1"
            role="group"
            aria-label="Mode d'action sur le plateau"
          >
            <button
              type="button"
              className={modeButtonClass('eliminate')}
              aria-pressed={mode === 'eliminate'}
              onClick={() => setMode('eliminate')}
            >
              Éliminer
            </button>
            <button
              type="button"
              className={modeButtonClass('guess')}
              aria-pressed={mode === 'guess'}
              onClick={() => setMode('guess')}
            >
              Deviner
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Plateau de jeu">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-400">
              <p>
                {mode === 'eliminate'
                  ? 'Clique un personnage pour l’éliminer ou le rétablir.'
                  : 'Clique le personnage que tu veux deviner.'}
              </p>
              <button
                type="button"
                className="text-xs text-ink-400 underline decoration-white/20 underline-offset-4 transition hover:text-ink-100"
                onClick={() => dispatch({ type: 'RESET' })}
              >
                Recommencer
              </button>
            </div>

            <div className="board-grid" style={{ '--cols': deck.grid.cols } as CSSProperties}>
              {characters.map((character) => (
                <CharacterCard
                  key={character.id}
                  deckId={deck.id}
                  character={character}
                  eliminated={myEliminated.has(character.id)}
                  selected={mode === 'guess' && guessId === character.id}
                  disabled={Boolean(pending)}
                  onSelect={handleCard}
                />
              ))}
            </div>
          </section>

          <aside className="space-y-4">
            <section className="glass p-4">
              <h2 className="font-display text-lg font-bold">Poser une question</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-400">
                {opponentName} répond par Oui ou Non. Élimine ensuite manuellement les personnages
                incompatibles sur ton plateau.
              </p>
              <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  maxLength={140}
                  placeholder="Question libre (ex: A-t-il l'air gentil ?)"
                  disabled={Boolean(state.pendingQuestion)}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-950/60 px-3 py-2 text-xs text-ink-100 outline-none transition focus:border-neon-cyan/60"
                />
                <NeonButton
                  type="submit"
                  variant="ghost"
                  className="px-3 py-1.5 text-xs"
                  disabled={Boolean(state.pendingQuestion) || customQuestion.trim().length < 3}
                >
                  Poser
                </NeonButton>
              </form>
              <div className="mt-4 space-y-4">
                {groups.map((group) => (
                  <div key={group.attribute}>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-ink-400">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.questions.map((question) => (
                        <button
                          key={question.id}
                          type="button"
                          title={question.text}
                          disabled={Boolean(pending)}
                          onClick={() => dispatch({ type: 'ASK_QUESTION', question })}
                          className="chip"
                        >
                          {group.questions.length > 1
                            ? String(question.value)
                            : question.text}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Journal</h2>
                <span className="chip">{state.log.length} Q/R</span>
              </div>
              {state.log.length === 0 ? (
                <p className="mt-3 text-sm text-ink-400">Aucune question posée pour l’instant.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {state.log
                    .slice(-5)
                    .reverse()
                    .map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-white/5 bg-white/5 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-400">{state.names[entry.askedBy]}</span>
                          <span
                            className={
                              entry.answer === 'yes' ? 'text-emerald-300' : 'text-rose-300'
                            }
                          >
                            {entry.answer === 'yes' ? 'Oui' : 'Non'}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed text-ink-100">{entry.text}</p>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>

      <Modal
        open={Boolean(pending)}
        labelledBy="question-title"
        onClose={() => dispatch({ type: 'CANCEL_QUESTION' })}
      >
        {pending && (
          <div>
            <p className="text-xs uppercase tracking-widest text-ink-400">Question de {meName}</p>
            <h2 id="question-title" className="mt-2 font-display text-2xl font-bold">
              {pending.text}
            </h2>
            {responderSecret && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                <img
                  src={deckAssetUrl(deck.id, responderSecret.image)}
                  alt={responderSecret.name}
                  className="h-16 w-16 shrink-0 rounded-xl bg-night-900/60 object-contain p-1.5"
                />
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-widest text-ink-400">
                    Ton personnage secret
                  </p>
                  <p className="truncate font-display text-lg font-bold text-ink-100">
                    {responderSecret.name}
                  </p>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-ink-400">
              <strong className="text-ink-100">{opponentName}</strong>, réponds honnêtement :
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <NeonButton
                variant="success"
                onClick={() => dispatch({ type: 'ANSWER_QUESTION', answer: 'yes' })}
              >
                Oui
              </NeonButton>
              <NeonButton
                variant="danger"
                onClick={() => dispatch({ type: 'ANSWER_QUESTION', answer: 'no' })}
              >
                Non
              </NeonButton>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CANCEL_QUESTION' })}
              className="mt-4 w-full text-center text-xs text-ink-400 underline decoration-white/20 underline-offset-4"
            >
              Annuler la question
            </button>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(guessCharacter)}
        labelledBy="guess-title"
        onClose={() => setGuessId(null)}
      >
        {guessCharacter && (
          <div>
            <p className="text-xs uppercase tracking-widest text-ink-400">Réponse finale</p>
            <h2 id="guess-title" className="mt-2 font-display text-2xl font-bold">
              Le secret de {opponentName} est-il{' '}
              <span className="text-gradient">{guessCharacter.name}</span> ?
            </h2>
            <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-200">
              Une mauvaise réponse termine immédiatement la partie à ton désavantage.
            </p>
            <div className="mt-6 flex gap-3">
              <NeonButton
                className="flex-1"
                onClick={() => {
                  dispatch({ type: 'GUESS', characterId: guessCharacter.id });
                  setGuessId(null);
                }}
              >
                Oui, je devine
              </NeonButton>
              <NeonButton variant="ghost" onClick={() => setGuessId(null)}>
                Annuler
              </NeonButton>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
