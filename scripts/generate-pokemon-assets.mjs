/**
 * Synchronise le deck Pokémon avec les 151 Pokémon de Kanto (PokéAPI).
 * Usage :
 *   node scripts/generate-pokemon-assets.mjs        # réécrit src/decks/pokemon-gen1/deck.json
 *   node scripts/generate-pokemon-assets.mjs --check # vérifie que les URLs répondent (HTTP 200)
 *
 * Les images pointent vers l'official artwork servi par le dépôt PokeAPI/sprites.
 * Deck fan non officiel — Pokémon et les noms associés appartiennent à leurs ayants droit.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const deckDir = join(root, '..', 'src', 'decks', 'pokemon-gen1');
mkdirSync(deckDir, { recursive: true });

const ARTWORK = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

const TYPE_FR = {
  grass: 'Plante',
  fire: 'Feu',
  water: 'Eau',
  electric: 'Électrik',
  normal: 'Normal',
  ghost: 'Spectre',
  rock: 'Roche',
  flying: 'Vol',
  ice: 'Glace',
  psychic: 'Psy',
  poison: 'Poison',
  ground: 'Sol',
  fighting: 'Combat',
  bug: 'Insecte',
  dragon: 'Dragon',
  fairy: 'Fée',
  steel: 'Acier',
};

const COLOR_FR = {
  black: 'noir',
  blue: 'bleu',
  brown: 'marron',
  gray: 'gris',
  green: 'vert',
  pink: 'rose',
  purple: 'violet',
  red: 'rouge',
  white: 'blanc',
  yellow: 'jaune',
};

// Noms FR officiels Gen 1 (ordre Pokédex national 1..151)
const NAMES_FR = [
  'Bulbizarre','Herbizarre','Florizarre','Salamèche','Reptincel','Dracaufeu','Carapuce','Carabaffe','Tortank',
  'Chenipan','Chrysacier','Papilusion','Aspicot','Coconfort','Dardargnan','Roucool','Roucoups','Roucarnage',
  'Rattata','Rattatac','Piafabec','Rapasdepic','Abo','Arbok','Pikachu','Raichu','Sabelette','Sablaireau',
  'Nidoran♀','Nidorina','Nidoqueen','Nidoran♂','Nidorino','Nidoking','Mélofée','Mélodelfe','Goupix','Feunard',
  'Rondoudou','Grodoudou','Nosferapti','Nosferalto','Mystherbe','Ortide','Rafflesia','Paras','Parasect',
  'Mimitoss','Aéromite','Taupiqueur','Triopikeur','Miaouss','Persian','Psykokwak','Akwakwak','Férosinge',
  'Colossinge','Caninos','Arcanin','Ptitard','Têtarte','Tartard','Abra','Kadabra','Alakazam','Machoc','Machopeur',
  'Mackogneur','Chétiflor','Boustiflor','Empiflor','Tentacool','Tentacruel','Racaillou','Gravalanch','Grolem',
  'Ponyta','Galopa','Ramoloss','Flagadoss','Magnéti','Magnéton','Canarticho','Doduo','Dodrio','Otaria','Lamantine',
  'Tadmorv','Grotadmorv','Kokiyas','Crustabri','Fantominus','Spectrum','Ectoplasma','Onix','Soporifik','Hypnomade',
  'Krabby','Krabboss','Voltorbe','Électrode','Noeunoeuf','Noadkoko','Osselait','Ossatueur','Kicklee','Tygnon',
  'Excelangue','Smogo','Smogogo','Rhinocorne','Rhinoféros','Leveinard','Saquedeneu','Kangourex','Hypotrempe',
  'Hypocéan','Poissirène','Poissoroy','Stari','Staross','M. Mime','Insécateur','Lippoutou','Élektek','Magmar',
  'Scarabrute','Tauros','Magicarpe','Léviator','Lokhlass','Métamorph','Évoli','Aquali','Voltali','Pyroli','Porygon',
  'Amonita','Amonistar','Kabuto','Kabutops','Ptéra','Ronflex','Artikodin','Électhor','Sulfura','Minidraco',
  'Draco','Dracolosse','Mewtwo','Mew',
];

const EVOLVED = new Set([
  2,3,5,6,8,9,11,12,14,15,17,18,20,22,24,26,28,30,31,33,34,36,38,40,42,44,45,47,49,51,53,55,57,59,61,62,64,65,
  67,68,70,71,73,75,76,78,80,82,85,87,89,91,93,94,97,99,101,103,105,110,112,117,119,121,130,134,135,136,
  139,141,148,149,
]);

const WINGED = new Set([6,12,15,16,17,18,21,22,41,42,49,83,84,85,123,142,144,145,146,149]);
const LEGENDARY = new Set([144,145,146,150,151]);

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/♀/g, '-f')
    .replace(/♂/g, '-m')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

function sizeFromHeight(heightDm) {
  if (heightDm <= 10) return 'petit';
  if (heightDm <= 20) return 'moyen';
  return 'grand';
}

async function fetchPokemon(dex) {
  const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${dex}`);
  if (!res.ok) throw new Error(`PokéAPI pokemon/${dex}: ${res.status}`);
  const p = await res.json();
  const speciesRes = await fetch(p.species.url);
  if (!speciesRes.ok) throw new Error(`PokéAPI species/${dex}: ${speciesRes.status}`);
  const s = await speciesRes.json();
  const types = p.types.map((t) => TYPE_FR[t.type.name] ?? t.type.name);
  const color = COLOR_FR[s.color?.name] ?? s.color?.name ?? 'gris';
  const name = NAMES_FR[dex - 1];
  return {
    id: slugify(name),
    name,
    image: ARTWORK(dex),
    attributes: {
      type: types.length === 1 ? types[0] : types,
      taille: sizeFromHeight(p.height),
      couleur: color,
      legendaire: LEGENDARY.has(dex),
      ailes: WINGED.has(dex),
      evolue: EVOLVED.has(dex),
    },
  };
}

async function build() {
  const characters = [];
  for (let dex = 1; dex <= 151; dex++) {
    characters.push(await fetchPokemon(dex));
    if (dex % 25 === 0) console.log(`  ${dex}/151...`);
  }

  const used = new Map();
  for (const c of characters) {
    const n = (used.get(c.id) ?? 0) + 1;
    used.set(c.id, n);
    if (n > 1) c.id = `${c.id}-${n}`;
  }

  const colorValues = Array.from(new Set(characters.map((c) => c.attributes.couleur))).sort();
  const typeValues = Object.values(TYPE_FR);

  const deck = {
    id: 'pokemon-gen1',
    name: 'Pokémon — Kanto (151)',
    description:
      "Les 151 Pokémon de la première génération. Les visuels sont chargés depuis la PokéAPI (official artwork). Une partie utilise un tirage aléatoire de 50 Pokémon. Deck fan non officiel.",
    theme: 'pokemon',
    cover: 'cover.svg',
    grid: { cols: 10, rows: 5 },
    attributes: {
      type: {
        label: 'Type',
        kind: 'enum',
        values: typeValues,
        questionPrefix: 'Est-ce que ton Pokémon est de type',
      },
      taille: {
        label: 'Taille',
        kind: 'enum',
        values: ['petit', 'moyen', 'grand'],
        questionPrefix: 'Est-ce que ton Pokémon est',
      },
      couleur: {
        label: 'Couleur',
        kind: 'enum',
        values: colorValues,
        questionPrefix: 'Est-ce que ton Pokémon est de couleur',
      },
      legendaire: { label: 'Légendaire', kind: 'boolean', question: 'Ton Pokémon est-il légendaire ?' },
      ailes: { label: 'Ailes', kind: 'boolean', question: 'Ton Pokémon a-t-il des ailes ?' },
      evolue: { label: 'Évolution', kind: 'boolean', question: 'Ton Pokémon est-il une évolution ?' },
    },
    characters,
  };

  const target = join(deckDir, 'deck.json');
  writeFileSync(target, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  console.log(`Deck écrit : ${target} (${characters.length} personnages, images PokéAPI official-artwork).`);
}

async function check() {
  let failures = 0;
  for (let dex = 1; dex <= 151; dex++) {
    const url = ARTWORK(dex);
    const res = await fetch(url, { method: 'HEAD' });
    const ok = res.ok;
    if (!ok || dex % 25 === 0) console.log(`${ok ? 'OK' : 'FAIL'} ${res.status} #${dex} -> ${url}`);
    if (!ok) failures += 1;
  }
  if (failures > 0) {
    console.error(`${failures} image(s) introuvable(s).`);
    process.exit(1);
  }
  console.log(`Toutes les images répondent (151).`);
}

if (process.argv.includes('--check')) {
  await check();
} else {
  await build();
}
