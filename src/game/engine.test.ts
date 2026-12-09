import { describe, expect, it } from 'vitest';
import { createInitialState, reduceGame, type GameState } from './engine';
import { generateQuestions } from './questions';
import { parseDeck } from './deckSchema';
import demoDeckJson from '../decks/demo/deck.json';

const deck = parseDeck(demoDeckJson);

function playToTurns(): GameState {
  let state = createInitialState(deck);
  state = reduceGame(state, { type: 'START', names: { p1: 'Ana', p2: 'Bo' } }, deck);
  state = reduceGame(state, { type: 'PICK_SECRET', characterId: 'flamillon' }, deck);
  state = reduceGame(state, { type: 'CONFIRM_HANDOFF' }, deck);
  state = reduceGame(state, { type: 'PICK_SECRET', characterId: 'ondine' }, deck);
  state = reduceGame(state, { type: 'CONFIRM_HANDOFF' }, deck);
  return state;
}

function questionFor(attribute: string, value: string | boolean) {
  const question = generateQuestions(deck).find(
    (candidate) => candidate.attribute === attribute && candidate.value === value,
  );
  if (!question) throw new Error(`Question introuvable : ${attribute}=${String(value)}`);
  return question;
}

describe('moteur de jeu local', () => {
  it('déroule la sélection des secrets puis le premier tour', () => {
    const state = playToTurns();
    expect(state.phase).toBe('turn');
    expect(state.current).toBe('p1');
    expect(state.secrets).toEqual({ p1: 'flamillon', p2: 'ondine' });
  });

  it('réinitialise les pseudos trop courts', () => {
    let state = createInitialState(deck);
    state = reduceGame(state, { type: 'START', names: { p1: 'A', p2: '   ' } }, deck);
    expect(state.names).toEqual({ p1: 'Joueur 1', p2: 'Joueur 2' });
  });

  it('passe le tour après une réponse et journalise la question', () => {
    let state = playToTurns();
    state = reduceGame(
      state,
      { type: 'ASK_QUESTION', question: questionFor('element', 'Eau') },
      deck,
    );
    expect(state.pendingQuestion).not.toBeNull();
    state = reduceGame(state, { type: 'ANSWER_QUESTION', answer: 'yes' }, deck);

    expect(state.current).toBe('p2');
    expect(state.pendingQuestion).toBeNull();
    expect(state.log).toHaveLength(1);
    expect(state.log[0]?.answer).toBe('yes');
  });

  it('élimine les personnages incompatibles uniquement sur le plateau du demandeur', () => {
    let state = playToTurns();
    state = reduceGame(
      state,
      { type: 'ASK_QUESTION', question: questionFor('element', 'Eau') },
      deck,
    );
    state = reduceGame(state, { type: 'ANSWER_QUESTION', answer: 'yes' }, deck);

    expect(state.eliminated.p1).toContain('flamillon');
    expect(state.eliminated.p1).not.toContain('ondine');
    expect(state.eliminated.p1).not.toContain('gouttelune');
    expect(state.eliminated.p2).toEqual([]);
  });

  it('élimine les personnages correspondants quand la réponse est non', () => {
    let state = playToTurns();
    state = reduceGame(
      state,
      { type: 'ASK_QUESTION', question: questionFor('element', 'Eau') },
      deck,
    );
    state = reduceGame(state, { type: 'ANSWER_QUESTION', answer: 'no' }, deck);

    expect(state.eliminated.p1).toContain('ondine');
    expect(state.eliminated.p1).toContain('gouttelune');
    expect(state.eliminated.p1).not.toContain('flamillon');
  });

  it('bascule manuellement un personnage entre éliminé et présent', () => {
    let state = playToTurns();
    state = reduceGame(state, { type: 'TOGGLE_ELIMINATE', characterId: 'flamillon' }, deck);
    expect(state.eliminated.p1).toContain('flamillon');
    state = reduceGame(state, { type: 'TOGGLE_ELIMINATE', characterId: 'flamillon' }, deck);
    expect(state.eliminated.p1).not.toContain('flamillon');
  });

  it('termine la partie sur une bonne réponse', () => {
    const state = reduceGame(playToTurns(), { type: 'GUESS', characterId: 'ondine' }, deck);
    expect(state.phase).toBe('finished');
    expect(state.winner).toBe('p1');
    expect(state.finishReason).toBe('correct-guess');
  });

  it('termine la partie sur une mauvaise réponse', () => {
    const state = reduceGame(playToTurns(), { type: 'GUESS', characterId: 'pyrofou' }, deck);
    expect(state.phase).toBe('finished');
    expect(state.winner).toBe('p2');
    expect(state.finishReason).toBe('wrong-guess');
  });

  it('relance une revanche avec les mêmes joueurs', () => {
    let state = reduceGame(playToTurns(), { type: 'GUESS', characterId: 'ondine' }, deck);
    state = reduceGame(state, { type: 'REMATCH' }, deck);
    expect(state.phase).toBe('pick');
    expect(state.current).toBe('p1');
    expect(state.names).toEqual({ p1: 'Ana', p2: 'Bo' });
    expect(state.secrets).toEqual({});
    expect(state.eliminated).toEqual({ p1: [], p2: [] });
    expect(state.winner).toBeNull();
  });
});
