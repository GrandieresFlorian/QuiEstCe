import { describe, expect, it } from 'vitest';
import { parseDeck } from './deckSchema';
import {
  charactersEliminatedForAnswer,
  generateQuestions,
  groupQuestions,
} from './questions';
import demoDeckJson from '../decks/demo/deck.json';

const deck = parseDeck(demoDeckJson);

describe('génération des questions', () => {
  it('génère une question par valeur d’enum et par attribut booléen', () => {
    const questions = generateQuestions(deck);
    // 6 éléments + 3 attributs booléens
    expect(questions).toHaveLength(9);
    expect(questions.map((question) => question.text)).toContain(
      'Est-ce que ton personnage est de type Feu ?',
    );
    expect(questions.map((question) => question.text)).toContain(
      'Est-ce que ton personnage porte un chapeau ?',
    );
  });

  it('regroupe les questions par attribut', () => {
    const groups = groupQuestions(deck, generateQuestions(deck));
    expect(groups).toHaveLength(4);
    expect(groups.map((group) => group.attribute)).toEqual([
      'element',
      'chapeau',
      'ailes',
      'cornes',
    ]);
  });

  it('ne calcule aucune élimination automatique (élimination manuelle)', () => {
    const questions = generateQuestions(deck);
    const question = questions.find((q) => q.attribute === 'element' && q.value === 'Feu')!;
    const yes = charactersEliminatedForAnswer(deck, question, 'yes');
    const no = charactersEliminatedForAnswer(deck, question, 'no');

    expect(yes).toEqual([]);
    expect(no).toEqual([]);
  });
});
