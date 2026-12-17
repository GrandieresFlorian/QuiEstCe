import pokemonDeckJson from './pokemon-gen1/deck.json';
import personaDeckJson from './Persona/deck.json';
import disneyRaw from './Disney/deck.json';
import smashRaw from './SmashBros/deck.json';
import khRaw from './KingdomHearts/deck.json';
import lolRaw from './LeagueOfLegends/deck.json';
import marvelRaw from './MarvelMCU/deck.json';
import jojoRaw from './Jojo/deck.json';
import ytfrRaw from './YoutubeursFR/deck.json';
import clashRoyaleRaw from './ClashRoyale/deck.json';
import { parseDeck, type Deck } from '../game/deckSchema';

export const decks: Deck[] = [
  parseDeck(pokemonDeckJson),
  parseDeck(personaDeckJson),
  parseDeck(lolRaw),
  parseDeck(smashRaw),
  parseDeck(ytfrRaw),
  parseDeck(clashRoyaleRaw),
  parseDeck(marvelRaw),
  parseDeck(khRaw),
  parseDeck(jojoRaw),
  parseDeck(disneyRaw),
];

export function getDeckById(id: string): Deck | undefined {
  return decks.find((deck) => deck.id === id);
}