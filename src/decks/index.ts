import demoDeckJson from './demo/deck.json';
import pokemonDeckJson from './pokemon-gen1/deck.json';
import { parseDeck, type Deck } from '../game/deckSchema';

/**
 * Manifeste statique des decks embarqués.
 * Pour ajouter un deck : déposer son dossier dans src/decks/<id>/, ses images
 * dans public/decks/<id>/, puis l'ajouter ici.
 */
export const decks: Deck[] = [parseDeck(demoDeckJson), parseDeck(pokemonDeckJson)];

export function getDeckById(id: string): Deck | undefined {
  return decks.find((deck) => deck.id === id);
}
