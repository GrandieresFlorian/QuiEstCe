import { useEffect, useMemo, useReducer, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { getAnyDeckById, useAllDecks } from '../../lib/customDecksStore';
import type { Deck } from '../../game/deckSchema';
import {
  createInitialState,
  MAX_ACTIVE_CHARACTERS,
  pickActiveCharacterIds,
  reduceGame,
  resolveActiveCharacters,
  type GameAction,
  type GameState,
} from '../../game/engine';
import { generateQuestions } from '../../game/questions';
import { useAuth, useCurrentUser } from '../../lib/authStore';
import { GameBoard } from './GameBoard';
import { HandoffScreen } from './HandoffScreen';
import { ResultScreen } from './ResultScreen';
import { SecretPicker } from './SecretPicker';
import { SetupScreen } from './SetupScreen';

export default function LocalGamePage() {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = deckId ? getAnyDeckById(deckId) : undefined;

  if (!deck) return <DeckNotFound />;
  // La clé force une remise à zéro complète quand on change de deck.
  return <LocalGame key={deck.id} deck={deck} />;
}

function LocalGame({ deck }: { deck: Deck }) {
  const navigate = useNavigate();
  const allDecks = useAllDecks();
  const [state, dispatch] = useReducer(
    (current: GameState, action: GameAction) => reduceGame(current, action, deck),
    deck,
    createInitialState,
  );
  const activeCharacters = useMemo(
    () => resolveActiveCharacters(deck, state.activeCharacterIds),
    [deck, state.activeCharacterIds],
  );
  const questions = useMemo(() => generateQuestions(deck), [deck]);
  const isSampled = deck.characters.length > MAX_ACTIVE_CHARACTERS;
  const currentUser = useCurrentUser();
  const recordGameResult = useAuth((s) => s.recordGameResult);
  const recordedResultRef = useRef<string | null>(null);

  useEffect(() => {
    if (state.phase !== 'finished' || !state.winner) {
      recordedResultRef.current = null;
      return;
    }
    if (!currentUser) return;
    const key = `${deck.id}:${state.log.length}:${state.winner}:${state.finishReason ?? ''}`;
    if (recordedResultRef.current === key) return;
    recordedResultRef.current = key;

    // On crédite les stats si le pseudo du compte correspond au joueur gagnant ou perdant.
    const winnerName = state.names[state.winner].trim().toLowerCase();
    const accountName = currentUser.pseudo.trim().toLowerCase();
    if (winnerName === accountName) {
      recordGameResult('win');
    } else {
      const loser = state.winner === 'p1' ? state.names.p2 : state.names.p1;
      if (loser.trim().toLowerCase() === accountName) recordGameResult('loss');
    }
  }, [state.phase, state.winner, state.finishReason, state.log.length, state.names, currentUser, deck.id, recordGameResult]);

  const screenKey =
    state.phase === 'handoff'
      ? `handoff-${state.handoffTo}-${state.handoffNext}`
      : state.phase === 'pick'
        ? `pick-${state.current}`
        : state.phase;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-night-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="btn btn-subtle px-2"
              aria-label="Retour au catalogue de decks"
            >
              ←
            </Link>
            <Logo />
            <span className="hidden h-5 w-px bg-white/10 sm:block" aria-hidden />
            <div className="hidden sm:block">
              <p className="text-[10px] uppercase tracking-widest text-ink-400">Deck</p>
              <p className="text-sm font-semibold">{deck.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="chip">Mode local</span>
            <span className="chip">
              {activeCharacters.length} persos
              {isSampled ? ` / ${deck.characters.length}` : ''}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={screenKey}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {state.phase === 'setup' && (
              <SetupScreen
                deck={deck}
                decks={allDecks}
                onDeckChange={(nextDeckId) => navigate(`/local/${nextDeckId}`)}
                onStart={(names) =>
                  dispatch({
                    type: 'START',
                    names,
                    activeCharacterIds: pickActiveCharacterIds(deck),
                  })
                }
              />
            )}
            {state.phase === 'pick' && (
              <SecretPicker
                deck={deck}
                characters={activeCharacters}
                playerName={state.names[state.current]}
                playerLabel={state.current === 'p1' ? 'Joueur 1' : 'Joueur 2'}
                onConfirm={(characterId) => dispatch({ type: 'PICK_SECRET', characterId })}
              />
            )}
            {state.phase === 'handoff' && state.handoffTo && (
              <HandoffScreen
                playerName={state.names[state.handoffTo]}
                next={state.handoffNext ?? 'turn'}
                onContinue={() => dispatch({ type: 'CONFIRM_HANDOFF' })}
              />
            )}
            {state.phase === 'turn' && (
              <GameBoard
                state={state}
                deck={deck}
                characters={activeCharacters}
                questions={questions}
                dispatch={dispatch}
              />
            )}
            {state.phase === 'finished' && (
              <ResultScreen
                state={state}
                deck={deck}
                characters={activeCharacters}
                onRematch={() =>
                  dispatch({ type: 'REMATCH', activeCharacterIds: pickActiveCharacterIds(deck) })
                }
                onReset={() => dispatch({ type: 'RESET' })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function DeckNotFound() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-lg place-items-center px-4">
      <div className="glass p-8 text-center">
        <p className="text-4xl">🕵️</p>
        <h1 className="mt-4 font-display text-2xl font-bold">Deck introuvable</h1>
        <p className="mt-2 text-sm text-ink-400">
          Ce deck n'existe pas ou a été retiré du catalogue.
        </p>
        <Link to="/" className="btn btn-primary mt-6">
          Retour aux decks
        </Link>
      </div>
    </div>
  );
}
