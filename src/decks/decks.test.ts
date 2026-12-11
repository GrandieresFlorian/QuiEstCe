import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import demoDeckJson from './demo/deck.json';
import { parseDeck } from '../game/deckSchema';
import { decks } from './index';
import { generateQuestions } from '../game/questions';

function isRemoteImage(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

describe('decks fournis', () => {
  it('valide le deck de démo', () => {
    expect(() => parseDeck(demoDeckJson)).not.toThrow();
  });

  it('expose au moins un deck jouable avec des questions', () => {
    expect(decks.length).toBeGreaterThan(0);
    for (const deck of decks) {
      expect(generateQuestions(deck).length).toBeGreaterThan(0);
    }
  });

  it('trouve la couverture et les images de chaque personnage', () => {
    for (const deck of decks) {
      const directory = resolve(process.cwd(), 'public', 'decks', deck.id);
      expect(existsSync(resolve(directory, deck.cover)), deck.cover).toBe(true);
      for (const character of deck.characters) {
        if (isRemoteImage(character.image)) {
          expect(character.image, `${deck.id}/${character.id} image URL`).toMatch(
            /^https:\/\/.+/i,
          );
          continue;
        }
        expect(
          existsSync(resolve(directory, character.image)),
          `${deck.id}/${character.image}`,
        ).toBe(true);
      }
    }
  });
});
