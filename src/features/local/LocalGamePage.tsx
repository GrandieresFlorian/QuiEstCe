import { useMemo, useReducer } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { decks, getDeckById } from '../../decks';
import type { Deck } from '../../game/deckSchema';
import {
  createInitialState,
  reduceGame,
  type GameAction,
  type GameState,
} from '../../game/engine';
import { generateQuestions } from '../../game/questions';
import { GameBoard } from './GameBoard';
import { HandoffScreen } from './HandoffScreen';
import { ResultScreen } from './ResultScreen';
import { SecretPicker } from './SecretPicker';
import { SetupScreen } from './SetupScreen';

export default function LocalGamePage() {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = deckId ? getDeckById(deckId) : undefined;

  if (!deck) return <DeckNotFound />;
  // La clé force une remise à zéro complète quand on change de deck.
  return <LocalGame key={deck.id} deck={deck} />;
}

function LocalGame({ deck }: { deck: Deck }) {
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(
    (current: GameState, action: GameAction) => reduceGame(current, action, deck),
    deck,
    createInitialState,
  );
  const questions = useMemo(() => generateQuestions(deck), [deck]);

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
            <span className="chip">{deck.characters.length} persos</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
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
                decks={decks}
                onDeckChange={(nextDeckId) => navigate(`/local/${nextDeckId}`)}
                onStart={(names) => dispatch({ type: 'START', names })}
              />
            )}
            {state.phase === 'pick' && (
              <SecretPicker
                deck={deck}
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
              <GameBoard state={state} deck={deck} questions={questions} dispatch={dispatch} />
            )}
            {state.phase === 'finished' && (
              <ResultScreen
                state={state}
                deck={deck}
                onRematch={() => dispatch({ type: 'REMATCH' })}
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
