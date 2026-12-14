import type { Deck } from './deckSchema';

export interface GeneratedQuestion {
  id: string;
  text: string;
  attribute: string;
  value: string | boolean;
  autoEliminate: boolean;
}

export type QuestionAnswer = 'yes' | 'no';

export interface QuestionGroup {
  attribute: string;
  label: string;
  questions: GeneratedQuestion[];
}

/**
 * Construit la liste des questions posables.
 * - Si le deck fournit des questions personnalisées, elles sont utilisées.
 * - Sinon, une question par valeur d'attribut enum et une par attribut booléen.
 */
export function generateQuestions(deck: Deck): GeneratedQuestion[] {
  if (deck.questions && deck.questions.length > 0) {
    return deck.questions.map((question, index) => ({
      id: `custom-${index}`,
      text: question.text,
      attribute: question.attribute,
      value: question.value,
      autoEliminate: question.autoEliminate,
    }));
  }

  const questions: GeneratedQuestion[] = [];

  for (const [key, definition] of Object.entries(deck.attributes)) {
    if (definition.kind === 'boolean') {
      questions.push({
        id: `bool-${key}`,
        text: definition.question,
        attribute: key,
        value: true,
        autoEliminate: true,
      });
    } else {
      for (const value of definition.values) {
        questions.push({
          id: `enum-${key}-${value}`,
          text: `${definition.questionPrefix} ${value} ?`,
          attribute: key,
          value,
          autoEliminate: true,
        });
      }
    }
  }

  return questions;
}

/** Regroupe les questions par attribut (pour l'affichage en puces). */
export function groupQuestions(deck: Deck, questions: GeneratedQuestion[]): QuestionGroup[] {
  return Object.entries(deck.attributes)
    .map(([attribute, definition]) => ({
      attribute,
      label: definition.label,
      questions: questions.filter((question) => question.attribute === attribute),
    }))
    .filter((group) => group.questions.length > 0);
}

/**
 * Personnages à éliminer après une réponse.
 * Ex. « Est-ce de type Feu ? » + « Oui » élimine tous les non-Feu.
 */
export function charactersEliminatedForAnswer(
  deck: Deck,
  question: GeneratedQuestion,
  answer: QuestionAnswer,
  characters: Deck['characters'] = deck.characters,
): string[] {
  if (!question.autoEliminate) return [];

  return characters
    .filter((character) => {
      const attrVal = character.attributes[question.attribute];
      const matches = Array.isArray(attrVal)
        ? attrVal.includes(String(question.value))
        : attrVal === question.value;
      const survives = answer === 'yes' ? matches : !matches;
      return !survives;
    })
    .map((character) => character.id);
}
