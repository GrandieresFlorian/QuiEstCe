/**
 * Génère les visuels SVG du deck de démonstration.
 * Usage : node scripts/generate-demo-assets.mjs
 *
 * Les créatures sont originales et libres de droits : formes simples,
 * palettes par élément et accessoires (chapeau, ailes, cornes).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = join(root, '..', 'public', 'decks', 'demo-creatures');
mkdirSync(outputDir, { recursive: true });

const palettes = {
  Feu: { bg1: '#4c0519', bg2: '#f97316', body: '#fecdd3', accent: '#fb7185', icon: '🔥' },
  Eau: { bg1: '#082f49', bg2: '#0ea5e9', body: '#bae6fd', accent: '#38bdf8', icon: '💧' },
  Plante: { bg1: '#052e16', bg2: '#16a34a', body: '#bbf7d0', accent: '#4ade80', icon: '🌿' },
  Foudre: { bg1: '#422006', bg2: '#eab308', body: '#fef08a', accent: '#facc15', icon: '⚡' },
  Ombre: { bg1: '#2e1065', bg2: '#7c3aed', body: '#ddd6fe', accent: '#a78bfa', icon: '🌙' },
  Lumière: { bg1: '#451a03', bg2: '#fbbf24', body: '#fef3c7', accent: '#fde68a', icon: '☀️' },
};

const characters = [
  { id: 'flamillon', name: 'Flamillon', element: 'Feu', chapeau: false, ailes: false, cornes: true },
  { id: 'pyrofou', name: 'Pyrofou', element: 'Feu', chapeau: false, ailes: true, cornes: false },
  { id: 'ondine', name: 'Ondine', element: 'Eau', chapeau: true, ailes: false, cornes: false },
  { id: 'gouttelune', name: 'Gouttelune', element: 'Eau', chapeau: false, ailes: true, cornes: false },
  { id: 'verdillon', name: 'Verdillon', element: 'Plante', chapeau: false, ailes: false, cornes: true },
  { id: 'feuillu', name: 'Feuillu', element: 'Plante', chapeau: true, ailes: false, cornes: false },
  { id: 'etincelle', name: 'Étincelle', element: 'Foudre', chapeau: false, ailes: true, cornes: false },
  { id: 'voltige', name: 'Voltige', element: 'Foudre', chapeau: true, ailes: true, cornes: false },
  { id: 'noctule', name: 'Noctule', element: 'Ombre', chapeau: false, ailes: true, cornes: false },
  { id: 'ombrage', name: 'Ombrage', element: 'Ombre', chapeau: false, ailes: false, cornes: true },
  { id: 'lumina', name: 'Lumina', element: 'Lumière', chapeau: true, ailes: false, cornes: false },
  { id: 'radieux', name: 'Radieux', element: 'Lumière', chapeau: false, ailes: true, cornes: false },
];

const wings = (body) => `
  <ellipse cx="50" cy="142" rx="26" ry="54" fill="${body}" opacity=".82" transform="rotate(-24 50 142)" />
  <ellipse cx="206" cy="142" rx="26" ry="54" fill="${body}" opacity=".82" transform="rotate(24 206 142)" />`;

const horns = (accent) => `
  <path d="M90 92 L64 30 L116 68 Z" fill="${accent}" />
  <path d="M166 92 L192 30 L140 68 Z" fill="${accent}" />`;

const hat = (accent) => `
  <g transform="rotate(-5 128 66)">
    <rect x="94" y="30" width="68" height="54" rx="12" fill="#0b0f1a" />
    <rect x="72" y="78" width="112" height="16" rx="8" fill="#0b0f1a" />
    <rect x="94" y="58" width="68" height="11" fill="${accent}" opacity=".9" />
  </g>`;

function face(index) {
  if (index % 3 === 1) {
    return `
      <path d="M86 144 Q100 130 114 144" fill="none" stroke="#0b0f1a" stroke-width="6" stroke-linecap="round" />
      <path d="M142 144 Q156 130 170 144" fill="none" stroke="#0b0f1a" stroke-width="6" stroke-linecap="round" />
      <path d="M114 180 Q128 192 142 180" fill="none" stroke="#0b0f1a" stroke-width="5" stroke-linecap="round" />`;
  }
  if (index % 3 === 2) {
    return `
      <ellipse cx="100" cy="142" rx="16" ry="18" fill="#0b0f1a" />
      <ellipse cx="156" cy="142" rx="16" ry="18" fill="#0b0f1a" />
      <circle cx="105" cy="136" r="5" fill="#fff" />
      <circle cx="161" cy="136" r="5" fill="#fff" />
      <ellipse cx="128" cy="184" rx="12" ry="9" fill="#0b0f1a" />`;
  }
  return `
    <ellipse cx="100" cy="142" rx="13" ry="16" fill="#0b0f1a" />
    <ellipse cx="156" cy="142" rx="13" ry="16" fill="#0b0f1a" />
    <circle cx="104" cy="137" r="4.5" fill="#fff" />
    <circle cx="160" cy="137" r="4.5" fill="#fff" />
    <path d="M112 176 Q128 190 144 176" fill="none" stroke="#0b0f1a" stroke-width="5" stroke-linecap="round" />`;
}

function renderCharacter(character, index) {
  const palette = palettes[character.element];
  const accessories = [
    character.ailes ? wings(palette.body) : '',
    character.cornes ? horns(palette.accent) : '',
  ].join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="${character.name}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.bg1}" />
      <stop offset="1" stop-color="${palette.bg2}" />
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.62">
      <stop offset="0" stop-color="${palette.accent}" stop-opacity="0.55" />
      <stop offset="1" stop-color="${palette.accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="256" height="256" rx="36" fill="url(#bg)" />
  <circle cx="128" cy="118" r="112" fill="url(#glow)" />
  ${accessories}
  <ellipse cx="128" cy="150" rx="74" ry="66" fill="${palette.body}" />
  <ellipse cx="128" cy="150" rx="74" ry="66" fill="none" stroke="#0b0f1a" stroke-opacity="0.22" stroke-width="3" />
  <circle cx="78" cy="170" r="9" fill="${palette.accent}" opacity="0.72" />
  <circle cx="178" cy="170" r="9" fill="${palette.accent}" opacity="0.72" />
  ${face(index)}
  ${character.chapeau ? hat(palette.accent) : ''}
  <circle cx="214" cy="42" r="27" fill="#070a12" fill-opacity="0.55" />
  <text x="214" y="53" font-size="27" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${palette.icon}</text>
</svg>
`;
}

for (const [index, character] of characters.entries()) {
  writeFileSync(join(outputDir, `${character.id}.svg`), renderCharacter(character, index), 'utf8');
}

const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="Créatures de la Nuit Claire">
  <defs>
    <linearGradient id="cover" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0f1a" />
      <stop offset="0.55" stop-color="#2e1065" />
      <stop offset="1" stop-color="#0e7490" />
    </linearGradient>
    <radialGradient id="halo" cx="0.7" cy="0.3" r="0.6">
      <stop offset="0" stop-color="#22d3ee" stop-opacity="0.55" />
      <stop offset="1" stop-color="#22d3ee" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="halo2" cx="0.2" cy="0.8" r="0.5">
      <stop offset="0" stop-color="#f472b6" stop-opacity="0.45" />
      <stop offset="1" stop-color="#f472b6" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="800" height="450" fill="url(#cover)" />
  <rect width="800" height="450" fill="url(#halo)" />
  <rect width="800" height="450" fill="url(#halo2)" />
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    .map((index) => {
      const character = characters[index];
      const palette = palettes[character.element];
      const x = 90 + (index % 6) * 124;
      const y = index < 6 ? 86 : 278;
      return `<g transform="translate(${x} ${y})">
        <circle cx="0" cy="0" r="44" fill="${palette.body}" opacity="0.16" />
        <circle cx="0" cy="0" r="30" fill="${palette.bg2}" opacity="0.75" />
        <text x="0" y="11" font-size="30" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${palette.icon}</text>
      </g>`;
    })
    .join('')}
  <text x="60" y="228" font-family="Space Grotesk, Segoe UI, sans-serif" font-size="64" font-weight="700" fill="#f8fafc">Deck démo</text>
  <text x="62" y="266" font-family="Inter, Segoe UI, sans-serif" font-size="22" fill="#94a3b8">12 créatures originales · libre de droits</text>
</svg>
`;

writeFileSync(join(outputDir, 'cover.svg'), cover, 'utf8');
console.log(`Généré : ${characters.length + 1} fichiers SVG dans ${outputDir}`);
