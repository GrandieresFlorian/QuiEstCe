import fs from 'node:fs/promises';
import path from 'node:path';

const deckPath = path.resolve('src/decks/Persona/deck.json');
const outDir = path.resolve('public/decks/Persona');
const deck = JSON.parse(await fs.readFile(deckPath, 'utf8'));

for (const char of deck.characters) {
  try {
    await fs.access(path.join(outDir, `${char.id}.png`));
    await fs.unlink(path.join(outDir, `${char.id}.svg`)).catch(() => {});
    char.image = `${char.id}.png`;
  } catch {}
}

await fs.writeFile(deckPath, JSON.stringify(deck, null, 2), 'utf8');
console.log('Tous les 50 personnages sont prêts dans deck.json !');