import demoDeckJson from './demo/deck.json';
import pokemonDeckJson from './pokemon-gen1/deck.json';
import personaDeckJson from './Persona/deck.json';
import { parseDeck, type Deck } from '../game/deckSchema';

export const decks: Deck[] = [
  parseDeck(demoDeckJson),
  parseDeck(pokemonDeckJson),
  parseDeck(personaDeckJson),
];

export function getDeckById(id: string): Deck | undefined {
  return decks.find((deck) => deck.id === id);
}