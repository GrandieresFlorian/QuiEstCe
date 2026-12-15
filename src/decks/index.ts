import pokemonDeckJson from './pokemon-gen1/deck.json';
import personaDeckJson from './Persona/deck.json';
import disneyRaw from './Disney/deck.json';
import { parseDeck, type Deck } from '../game/deckSchema';

export const decks: Deck[] = [
  parseDeck(pokemonDeckJson),
  parseDeck(personaDeckJson),
  parseDeck(disneyRaw),
];

export function getDeckById(id: string): Deck | undefined {
  return decks.find((deck) => deck.id === id);
}