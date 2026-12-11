import type { Character, Deck } from './deckSchema';
import {
  charactersEliminatedForAnswer,
  type GeneratedQuestion,
  type QuestionAnswer,
} from './questions';

export type PlayerSlot = 'p1' | 'p2';
export type GamePhase = 'setup' | 'pick' | 'handoff' | 'turn' | 'finished';
export type FinishReason = 'correct-guess' | 'wrong-guess';

export const MAX_ACTIVE_CHARACTERS = 50;

export interface QuestionLogEntry {
  id: string;
  text: string;
  answer: QuestionAnswer;
  askedBy: PlayerSlot;
  eliminated: string[];
}

export interface GameState {
  deckId: string;
  phase: GamePhase;
  names: Record<PlayerSlot, string>;
  secrets: Partial<Record<PlayerSlot, string>>;
  eliminated: Record<PlayerSlot, string[]>;
  current: PlayerSlot;
  handoffTo: PlayerSlot | null;
  handoffNext: 'pick' | 'turn' | null;
  pendingQuestion: GeneratedQuestion | null;
  log: QuestionLogEntry[];
  winner: PlayerSlot | null;
  finishReason: FinishReason | null;
  /** Personnages actifs pour la partie (tirage aléatoire si deck > 50). */
  activeCharacterIds: string[];
}

export type GameAction =
  | { type: 'START'; names: Record<PlayerSlot, string>; activeCharacterIds?: string[] }
  | { type: 'PICK_SECRET'; characterId: string }
  | { type: 'CONFIRM_HANDOFF' }
  | { type: 'ASK_QUESTION'; question: GeneratedQuestion }
  | { type: 'CANCEL_QUESTION' }
  | { type: 'ANSWER_QUESTION'; answer: QuestionAnswer }
  | { type: 'TOGGLE_ELIMINATE'; characterId: string }
  | { type: 'GUESS'; characterId: string }
  | { type: 'REMATCH'; activeCharacterIds?: string[] }
  | { type: 'RESET' };

export const otherPlayer = (player: PlayerSlot): PlayerSlot =>
  player === 'p1' ? 'p2' : 'p1';

function sanitizeName(name: string | undefined, fallback: string): string {
  const trimmed = (name ?? '').trim().slice(0, 16);
  return trimmed.length >= 2 ? trimmed : fallback;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickActiveCharacterIds(deck: Deck, max = MAX_ACTIVE_CHARACTERS): string[] {
  if (deck.characters.length <= max) return deck.characters.map((character) => character.id);
  return shuffle(deck.characters)
    .slice(0, max)
    .map((character) => character.id);
}

export function resolveActiveCharacters(deck: Deck, activeCharacterIds: string[]): Character[] {
  if (activeCharacterIds.length === 0) return deck.characters;
  const byId = new Map(deck.characters.map((character) => [character.id, character] as const));
  const resolved = activeCharacterIds
    .map((id) => byId.get(id))
    .filter((character): character is Character => Boolean(character));
  return resolved.length > 0 ? resolved : deck.characters;
}

function hasCharacter(state: GameState, deck: Deck, characterId: string): boolean {
  return resolveActiveCharacters(deck, state.activeCharacterIds).some(
    (character) => character.id === characterId,
  );
}

function withEliminated(
  state: GameState,
  player: PlayerSlot,
  ids: string[],
): GameState['eliminated'] {
  return player === 'p1'
    ? { ...state.eliminated, p1: ids }
    : { ...state.eliminated, p2: ids };
}

export function createInitialState(deck: Deck): GameState {
  return {
    deckId: deck.id,
    phase: 'setup',
    names: { p1: 'Joueur 1', p2: 'Joueur 2' },
    secrets: {},
    eliminated: { p1: [], p2: [] },
    current: 'p1',
    handoffTo: null,
    handoffNext: null,
    pendingQuestion: null,
    log: [],
    winner: null,
    finishReason: null,
    activeCharacterIds: deck.characters.map((character) => character.id),
  };
}

export function reduceGame(state: GameState, action: GameAction, deck: Deck): GameState {
  switch (action.type) {
    case 'START': {
      if (state.phase !== 'setup') return state;
      return {
        ...state,
        names: {
          p1: sanitizeName(action.names.p1, 'Joueur 1'),
          p2: sanitizeName(action.names.p2, 'Joueur 2'),
        },
        phase: 'pick',
        current: 'p1',
        secrets: {},
        eliminated: { p1: [], p2: [] },
        log: [],
        winner: null,
        finishReason: null,
        pendingQuestion: null,
        handoffTo: null,
        handoffNext: null,
        activeCharacterIds:
          action.activeCharacterIds && action.activeCharacterIds.length > 0
            ? action.activeCharacterIds
            : pickActiveCharacterIds(deck),
      };
    }

    case 'PICK_SECRET': {
      if (state.phase !== 'pick') return state;
      if (!hasCharacter(state, deck, action.characterId)) {
        return state;
      }
      const secrets: GameState['secrets'] = {
        ...state.secrets,
        [state.current]: action.characterId,
      };
      if (state.current === 'p1') {
        return {
          ...state,
          secrets,
          phase: 'handoff',
          handoffTo: 'p2',
          handoffNext: 'pick',
        };
      }
      return {
        ...state,
        secrets,
        phase: 'handoff',
        handoffTo: 'p1',
        handoffNext: 'turn',
      };
    }

    case 'CONFIRM_HANDOFF': {
      if (state.phase !== 'handoff' || !state.handoffTo || !state.handoffNext) {
        return state;
      }
      if (state.handoffNext === 'turn' && (!state.secrets.p1 || !state.secrets.p2)) {
        return state;
      }
      return {
        ...state,
        phase: state.handoffNext,
        current: state.handoffTo,
        handoffTo: null,
        handoffNext: null,
      };
    }

    case 'TOGGLE_ELIMINATE': {
      if (state.phase !== 'turn') return state;
      if (!hasCharacter(state, deck, action.characterId)) {
        return state;
      }
      const currentIds = state.eliminated[state.current];
      const nextIds = currentIds.includes(action.characterId)
        ? currentIds.filter((id) => id !== action.characterId)
        : [...currentIds, action.characterId];
      return { ...state, eliminated: withEliminated(state, state.current, nextIds) };
    }

    case 'ASK_QUESTION': {
      if (state.phase !== 'turn' || state.pendingQuestion) return state;
      return { ...state, pendingQuestion: action.question };
    }

    case 'CANCEL_QUESTION': {
      if (!state.pendingQuestion) return state;
      return { ...state, pendingQuestion: null };
    }

    case 'ANSWER_QUESTION': {
      if (state.phase !== 'turn' || !state.pendingQuestion) return state;
      const question = state.pendingQuestion;
      const activeCharacters = resolveActiveCharacters(deck, state.activeCharacterIds);
      const newlyEliminated = charactersEliminatedForAnswer(
        deck,
        question,
        action.answer,
        activeCharacters,
      );
      const merged = Array.from(
        new Set([...state.eliminated[state.current], ...newlyEliminated]),
      );
      const entry: QuestionLogEntry = {
        id: `q-${state.log.length + 1}`,
        text: question.text,
        answer: action.answer,
        askedBy: state.current,
        eliminated: newlyEliminated,
      };
      return {
        ...state,
        eliminated: withEliminated(state, state.current, merged),
        pendingQuestion: null,
        current: otherPlayer(state.current),
        log: [...state.log, entry],
      };
    }

    case 'GUESS': {
      if (state.phase !== 'turn') return state;
      const opponent = otherPlayer(state.current);
      const secret = state.secrets[opponent];
      if (!secret) return state;
      if (!hasCharacter(state, deck, action.characterId)) {
        return state;
      }
      const correct = secret === action.characterId;
      return {
        ...state,
        phase: 'finished',
        pendingQuestion: null,
        winner: correct ? state.current : opponent,
        finishReason: correct ? 'correct-guess' : 'wrong-guess',
      };
    }

    case 'REMATCH': {
      if (state.phase !== 'finished') return state;
      return {
        ...state,
        phase: 'pick',
        current: 'p1',
        secrets: {},
        eliminated: { p1: [], p2: [] },
        pendingQuestion: null,
        log: [],
        winner: null,
        finishReason: null,
        handoffTo: null,
        handoffNext: null,
        activeCharacterIds:
          action.activeCharacterIds && action.activeCharacterIds.length > 0
            ? action.activeCharacterIds
            : pickActiveCharacterIds(deck),
      };
    }

    case 'RESET': {
      return {
        ...createInitialState(deck),
        names: state.names,
      };
    }

    default:
      return state;
  }
}
