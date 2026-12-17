import type { Character, Deck } from './deckSchema';
import { deckAssetUrl } from '../lib/assets';

export const MIXED_DECK_ID = '__mixed__';

export function buildMixedDeck(decks: Deck[]): Deck {
  const characters: Character[] = [];

  for (const d of decks) {
    for (const c of d.characters) {
      characters.push({
        id: `${d.id}::${c.id}`,
        name: c.name,
        // On résout l'URL complète de l'image dès maintenant pour que chaque carte pointe au bon endroit
        image: deckAssetUrl(d.id, c.image),
        attributes: {
          deck: d.name,
        },
      });
    }
  }

  return {
    id: MIXED_DECK_ID,
    name: 'Tous les decks (mélangé)',
    theme: 'multi',
    description: `Mélange aléatoire de personnages issus de ${decks.length} decks.`,
    cover: decks[0] ? deckAssetUrl(decks[0].id, decks[0].cover) : '',
    grid: { cols: 6, rows: 4 },
    attributes: {
      deck: {
        label: 'Univers / Deck',
        kind: 'enum',
        values: decks.map((d) => d.name),
        questionPrefix: 'Le personnage vient-il du deck',
      },
    },
    characters,
  };
}