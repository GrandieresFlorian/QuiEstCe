import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('src/decks/ClashRoyale');
const OUT_FILE = path.join(OUT_DIR, 'deck.json');

// Liste officielle des cartes via l'API communautaire RoyaleAPI (JSON statique public)
const CARDS_URL = 'https://royaleapi.github.io/cr-api-data/json/cards.json';

function slugify(str) {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const RARITY_FR = {
  Common: 'Commune',
  Rare: 'Rare',
  Epic: 'Épique',
  Legendary: 'Légendaire',
  Champion: 'Champion',
};

const TYPE_FR = {
  Troop: 'Troupe',
  Building: 'Bâtiment',
  Spell: 'Sort',
};

async function main() {
  console.log('Récupération des cartes Clash Royale...');
  const res = await fetch(CARDS_URL, {
    headers: { 'User-Agent': 'QuiEstCeDeckBuilder/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} lors du téléchargement de ${CARDS_URL}`);
  }
  const rawCards = await res.json();

  // On garde uniquement les vraies cartes (pas les tokens/évolutions/tours si tu veux rester sur les cartes classiques)
  const validCards = rawCards.filter((c) => {
    if (!c || !c.name || !c.key) return false;
    // Exclure les variantes d'évolution / héros éventuelles
    if (/evo|evolution/i.test(c.key) || /evo|evolution/i.test(c.name)) return false;
    return true;
  });

  const characters = validCards.map((c) => {
    const id = slugify(c.key || c.name);
    const elixir = Number(c.elixir ?? 0);
    const elixirBucket =
      elixir <= 2 ? '1–2 élixir' : elixir <= 4 ? '3–4 élixir' : elixir <= 6 ? '5–6 élixir' : '7+ élixir';

    return {
      id,
      name: c.name,
      // Image officielle propre hébergée sur le CDN de RoyaleAPI
      image: `https://royaleapi.github.io/cr-api-assets/cards/${c.key}.png`,
      attributes: {
        rarete: RARITY_FR[c.rarity] ?? c.rarity ?? 'Commune',
        type: TYPE_FR[c.type] ?? c.type ?? 'Troupe',
        cout: elixirBucket,
        arene: c.arena !== undefined ? `Arène ${c.arena}` : 'Inconnue',
      },
    };
  });

  const rarities = Array.from(new Set(characters.map((c) => c.attributes.rarete)));
  const types = Array.from(new Set(characters.map((c) => c.attributes.type)));
  const costs = ['1–2 élixir', '3–4 élixir', '5–6 élixir', '7+ élixir'];

  const deck = {
    id: 'clash-royale',
    name: `Clash Royale (${characters.length})`,
    description: `${characters.length} cartes officielles de Clash Royale (sans évolutions) avec leurs portraits. Une partie utilise un tirage aléatoire de 50 cartes.`,
    theme: 'gaming',
    cover: characters[0]?.image ?? '',
    grid: { cols: 10, rows: 5 },
    attributes: {
      rarete: {
        label: 'Rareté',
        kind: 'enum',
        values: rarities,
        questionPrefix: 'Est-ce une carte de rareté',
      },
      type: {
        label: 'Type',
        kind: 'enum',
        values: types,
        questionPrefix: 'Est-ce une carte de type',
      },
      cout: {
        label: 'Coût en élixir',
        kind: 'enum',
        values: costs,
        questionPrefix: 'Coûte-t-elle',
      },
    },
    characters,
  };

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(deck, null, 2), 'utf8');
  console.log(`Deck généré : ${OUT_FILE} (${characters.length} cartes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});