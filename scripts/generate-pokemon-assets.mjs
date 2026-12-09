/**
 * Génère les visuels SVG du deck Pokémon (deck fan non officiel).
 * Usage : node scripts/generate-pokemon-assets.mjs
 *
 * Les illustrations sont originales : formes simples et palettes par type.
 * Aucun artwork officiel n'est utilisé.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = join(root, '..', 'public', 'decks', 'pokemon-gen1');
mkdirSync(outputDir, { recursive: true });

const typePalettes = {
  Plante: { bg1: '#052e16', bg2: '#16a34a', accent: '#4ade80', icon: '🌿' },
  Feu: { bg1: '#4c0519', bg2: '#f97316', accent: '#fb7185', icon: '🔥' },
  Eau: { bg1: '#082f49', bg2: '#0ea5e9', accent: '#38bdf8', icon: '💧' },
  Électrik: { bg1: '#422006', bg2: '#eab308', accent: '#facc15', icon: '⚡' },
  Normal: { bg1: '#292524', bg2: '#a8a29e', accent: '#e7e5e4', icon: '⭐' },
  Spectre: { bg1: '#2e1065', bg2: '#7c3aed', accent: '#a78bfa', icon: '👻' },
  Roche: { bg1: '#292524', bg2: '#78716c', accent: '#d6d3d1', icon: '🪨' },
  Vol: { bg1: '#312e81', bg2: '#6366f1', accent: '#a5b4fc', icon: '🪶' },
  Glace: { bg1: '#164e63', bg2: '#22d3ee', accent: '#a5f3fc', icon: '❄️' },
  Psy: { bg1: '#500724', bg2: '#db2777', accent: '#f9a8d4', icon: '🔮' },
};

const characters = [
  { id: 'bulbizarre', name: 'Bulbizarre', type: 'Plante', shape: 'round', body: '#86efac', accent: '#22c55e', emoji: '🌱', features: ['bulb'] },
  { id: 'herbizarre', name: 'Herbizarre', type: 'Plante', shape: 'round', body: '#6ee7b7', accent: '#16a34a', emoji: '🌿', features: ['leaf', 'spots'] },
  { id: 'florizarre', name: 'Florizarre', type: 'Plante', shape: 'tall', body: '#4ade80', accent: '#15803d', emoji: '🌺', features: ['flower', 'spots'] },
  { id: 'salameche', name: 'Salamèche', type: 'Feu', shape: 'tiny', body: '#fdba74', accent: '#f97316', emoji: '🦎', features: ['flame', 'tail'] },
  { id: 'reptincel', name: 'Reptincel', type: 'Feu', shape: 'tall', body: '#fb923c', accent: '#ea580c', emoji: '🔥', features: ['flame', 'horn'] },
  { id: 'dracaufeu', name: 'Dracaufeu', type: 'Feu', shape: 'tall', body: '#f97316', accent: '#fbbf24', emoji: '🐉', features: ['wings', 'flame', 'horn'] },
  { id: 'carapuce', name: 'Carapuce', type: 'Eau', shape: 'tiny', body: '#7dd3fc', accent: '#0ea5e9', emoji: '🐢', features: ['shell'] },
  { id: 'carabaffe', name: 'Carabaffe', type: 'Eau', shape: 'round', body: '#67e8f9', accent: '#0284c7', emoji: '🐢', features: ['shell', 'ears'] },
  { id: 'tortank', name: 'Tortank', type: 'Eau', shape: 'tall', body: '#38bdf8', accent: '#0369a1', emoji: '🐢', features: ['shell', 'spikes'] },
  { id: 'pikachu', name: 'Pikachu', type: 'Électrik', shape: 'tiny', body: '#fde047', accent: '#f59e0b', emoji: '⚡', features: ['ears', 'bolt', 'tail'] },
  { id: 'raichu', name: 'Raichu', type: 'Électrik', shape: 'round', body: '#fdba74', accent: '#f59e0b', emoji: '⚡', features: ['ears', 'tail', 'bolt'] },
  { id: 'evoli', name: 'Évoli', type: 'Normal', shape: 'tiny', body: '#d6b88a', accent: '#a16207', emoji: '🦊', features: ['ears', 'tail'] },
  { id: 'aquali', name: 'Aquali', type: 'Eau', shape: 'round', body: '#7dd3fc', accent: '#38bdf8', emoji: '💧', features: ['fin', 'tail'] },
  { id: 'voltali', name: 'Voltali', type: 'Électrik', shape: 'round', body: '#fef08a', accent: '#eab308', emoji: '⚡', features: ['spikes', 'ears'] },
  { id: 'pyroli', name: 'Pyroli', type: 'Feu', shape: 'round', body: '#fdba74', accent: '#f97316', emoji: '🔥', features: ['ears', 'tail'] },
  { id: 'rondoudou', name: 'Rondoudou', type: 'Normal', shape: 'tiny', body: '#fbcfe8', accent: '#f472b6', emoji: '🎤', features: ['ears', 'curl'] },
  { id: 'fantominus', name: 'Fantominus', type: 'Spectre', shape: 'ghost', body: '#c4b5fd', accent: '#8b5cf6', emoji: '👻', features: ['aura', 'spots'] },
  { id: 'spectrum', name: 'Spectrum', type: 'Spectre', shape: 'ghost', body: '#a78bfa', accent: '#7c3aed', emoji: '👻', features: ['hands', 'aura'] },
  { id: 'ectoplasma', name: 'Ectoplasma', type: 'Spectre', shape: 'round', body: '#8b5cf6', accent: '#6d28d9', emoji: '👻', features: ['spikes', 'spots'] },
  { id: 'racaillou', name: 'Racaillou', type: 'Roche', shape: 'rock', body: '#a8a29e', accent: '#78716c', emoji: '🪨', features: ['spikes'] },
  { id: 'gravalanch', name: 'Gravalanch', type: 'Roche', shape: 'rock', body: '#9ca3af', accent: '#57534e', emoji: '🪨', features: ['spikes', 'spots'] },
  { id: 'grolem', name: 'Grolem', type: 'Roche', shape: 'rock', body: '#78716c', accent: '#44403c', emoji: '🪨', features: ['spikes', 'shell'] },
  { id: 'magicarpe', name: 'Magicarpe', type: 'Eau', shape: 'fish', body: '#fca5a5', accent: '#ef4444', emoji: '🐟', features: ['fin', 'crown'] },
  { id: 'leviator', name: 'Léviator', type: 'Eau', shape: 'serpent', body: '#60a5fa', accent: '#2563eb', emoji: '🐉', features: ['fin', 'horn', 'whiskers'] },
  { id: 'roucool', name: 'Roucool', type: 'Vol', shape: 'bird', body: '#d6c2a0', accent: '#a16207', emoji: '🐦', features: ['wings', 'crest'] },
  { id: 'roucarnage', name: 'Roucarnage', type: 'Vol', shape: 'bird', body: '#c7a97b', accent: '#92400e', emoji: '🦅', features: ['wings', 'crest', 'tail'] },
  { id: 'artikodin', name: 'Artikodin', type: 'Glace', shape: 'bird', body: '#a5f3fc', accent: '#22d3ee', emoji: '❄️', features: ['wings', 'aura', 'crest'] },
  { id: 'electhor', name: 'Électhor', type: 'Électrik', shape: 'bird', body: '#fde047', accent: '#eab308', emoji: '⚡', features: ['wings', 'aura', 'spikes'] },
  { id: 'sulfura', name: 'Sulfura', type: 'Feu', shape: 'bird', body: '#fdba74', accent: '#f97316', emoji: '🔥', features: ['wings', 'aura', 'crest', 'flame'] },
  { id: 'mewtwo', name: 'Mewtwo', type: 'Psy', shape: 'tall', body: '#d8b4fe', accent: '#a855f7', emoji: '🔮', features: ['horn', 'tail', 'aura'] },
];

function bodyMarkup(shape, body) {
  const outline = 'fill="none" stroke="#0b0f1a" stroke-opacity="0.22" stroke-width="3"';
  switch (shape) {
    case 'ghost':
      return `<path d="M62 152 Q62 82 128 82 Q194 82 194 152 L194 208 Q178 194 162 208 Q146 222 128 208 Q110 194 94 208 Q78 222 62 208 Z" fill="${body}" ${outline}/>`;
    case 'rock':
      return `<path d="M68 98 L116 62 L178 76 L200 140 L172 202 L100 208 L58 158 Z" fill="${body}" ${outline}/>`;
    case 'bird':
      return `<ellipse cx="128" cy="152" rx="66" ry="64" fill="${body}" ${outline}/><path d="M70 200 L46 230 L92 220 Z" fill="${body}" opacity="0.9"/>`;
    case 'tiny':
      return `<ellipse cx="103" cy="212" rx="17" ry="11" fill="${body}" opacity="0.85"/><ellipse cx="153" cy="212" rx="17" ry="11" fill="${body}" opacity="0.85"/><ellipse cx="128" cy="156" rx="62" ry="56" fill="${body}" ${outline}/><ellipse cx="128" cy="112" rx="56" ry="50" fill="${body}" stroke="#0b0f1a" stroke-opacity="0.18" stroke-width="3"/>`;
    case 'tall':
      return `<ellipse cx="128" cy="146" rx="62" ry="78" fill="${body}" ${outline}/>`;
    case 'serpent':
      return `<path d="M128 58 C182 58 196 106 160 128 C124 150 92 138 84 168 C76 198 112 206 128 196" fill="none" stroke="${body}" stroke-width="44" stroke-linecap="round"/><circle cx="128" cy="96" r="52" fill="${body}" ${outline}/>`;
    case 'fish':
      return `<path d="M196 158 L236 128 L232 148 L246 158 L232 168 L236 188 Z" fill="${body}" opacity="0.9"/><ellipse cx="124" cy="158" rx="72" ry="52" fill="${body}" ${outline}/>`;
    default:
      return `<ellipse cx="128" cy="150" rx="74" ry="66" fill="${body}" ${outline}/>`;
  }
}

function faceMarkup(shape, index) {
  const eyeY = shape === 'tiny' ? 136 : shape === 'fish' ? 152 : shape === 'tall' || shape === 'serpent' ? 136 : 142;
  const left = 104;
  const right = 152;
  if (shape === 'bird') {
    return `
      <ellipse cx="${left}" cy="${eyeY}" rx="11" ry="14" fill="#0b0f1a"/>
      <ellipse cx="${right}" cy="${eyeY}" rx="11" ry="14" fill="#0b0f1a"/>
      <circle cx="${left + 4}" cy="${eyeY - 5}" r="4" fill="#fff"/>
      <circle cx="${right + 4}" cy="${eyeY - 5}" r="4" fill="#fff"/>
      <path d="M128 ${eyeY + 10} L148 ${eyeY + 27} L108 ${eyeY + 27} Z" fill="#f59e0b"/>`;
  }
  const mouth =
    index % 3 === 0
      ? `<ellipse cx="128" cy="${eyeY + 34}" rx="12" ry="9" fill="#0b0f1a"/>`
      : index % 3 === 1
        ? `<path d="M110 ${eyeY + 30} Q128 ${eyeY + 45} 146 ${eyeY + 30}" fill="none" stroke="#0b0f1a" stroke-width="5" stroke-linecap="round"/>`
        : `<path d="M114 ${eyeY + 30} Q128 ${eyeY + 40} 142 ${eyeY + 30}" fill="none" stroke="#0b0f1a" stroke-width="5" stroke-linecap="round"/>`;
  return `
    <ellipse cx="${left}" cy="${eyeY}" rx="12" ry="15" fill="#0b0f1a"/>
    <ellipse cx="${right}" cy="${eyeY}" rx="12" ry="15" fill="#0b0f1a"/>
    <circle cx="${left + 4}" cy="${eyeY - 5}" r="4.3" fill="#fff"/>
    <circle cx="${right + 4}" cy="${eyeY - 5}" r="4.3" fill="#fff"/>
    ${mouth}`;
}

function behindMarkup(character, body, accent) {
  const parts = [];
  const { features, shape } = character;

  if (features.includes('aura')) {
    parts.push(`
      <circle cx="128" cy="140" r="104" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="3" stroke-dasharray="7 11"/>
      <circle cx="34" cy="64" r="4" fill="${accent}" opacity="0.9"/>
      <circle cx="226" cy="88" r="3" fill="${accent}" opacity="0.8"/>
      <circle cx="210" cy="216" r="3.5" fill="${accent}" opacity="0.7"/>`);
  }
  if (features.includes('wings')) {
    parts.push(`
      <ellipse cx="50" cy="146" rx="30" ry="58" fill="${body}" opacity="0.82" transform="rotate(-24 50 146)"/>
      <ellipse cx="206" cy="146" rx="30" ry="58" fill="${body}" opacity="0.82" transform="rotate(24 206 146)"/>`);
  }
  if (features.includes('tail')) {
    parts.push(`<path d="M186 190 Q230 176 216 138 Q210 116 236 104" fill="none" stroke="${body}" stroke-width="18" stroke-linecap="round" opacity="0.9"/>`);
  }
  if (features.includes('flame')) {
    parts.push(`
      <path d="M190 184 Q240 172 224 132 Q216 108 240 86 Q230 130 208 144 Q198 158 208 180 Z" fill="#fb923c" opacity="0.95"/>
      <path d="M198 180 Q230 168 220 144 Q214 126 230 112 Q222 140 207 152 Q202 164 210 178 Z" fill="#fde047" opacity="0.9"/>`);
  }
  if (features.includes('fin')) {
    parts.push(`<path d="M128 ${shape === 'fish' ? 108 : 88} L96 ${shape === 'fish' ? 60 : 44} L160 ${shape === 'fish' ? 60 : 44} Z" fill="${accent}" opacity="0.88"/>`);
  }
  if (features.includes('spikes')) {
    parts.push(`
      <path d="M92 96 L72 48 L118 82 Z" fill="${accent}" opacity="0.88"/>
      <path d="M128 88 L128 40 L156 84 Z" fill="${accent}" opacity="0.88"/>
      <path d="M164 96 L188 52 L184 104 Z" fill="${accent}" opacity="0.88"/>`);
  }
  return parts.join('');
}

function overMarkup(character, body, accent) {
  const parts = [];
  const { features, shape } = character;

  if (features.includes('ears')) {
    parts.push(`
      <path d="M94 104 L70 44 L122 82 Z" fill="${body}" stroke="#0b0f1a" stroke-opacity="0.2" stroke-width="3"/>
      <path d="M162 104 L186 44 L134 82 Z" fill="${body}" stroke="#0b0f1a" stroke-opacity="0.2" stroke-width="3"/>
      <path d="M96 96 L82 64 L110 84 Z" fill="${accent}" opacity="0.7"/>
      <path d="M160 96 L174 64 L146 84 Z" fill="${accent}" opacity="0.7"/>`);
  }
  if (features.includes('horn')) {
    parts.push(`
      <path d="M104 86 Q96 50 76 36" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round"/>
      <path d="M152 86 Q160 50 180 36" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round"/>`);
  }
  if (features.includes('leaf')) {
    parts.push(`
      <ellipse cx="106" cy="70" rx="20" ry="34" fill="${accent}" transform="rotate(-28 106 70)"/>
      <ellipse cx="150" cy="70" rx="20" ry="34" fill="${accent}" transform="rotate(28 150 70)"/>`);
  }
  if (features.includes('flower')) {
    parts.push(`
      <circle cx="128" cy="72" r="16" fill="#fde68a"/>
      <circle cx="128" cy="48" r="17" fill="${accent}"/>
      <circle cx="152" cy="62" r="17" fill="${accent}"/>
      <circle cx="146" cy="90" r="17" fill="${accent}"/>
      <circle cx="110" cy="90" r="17" fill="${accent}"/>
      <circle cx="104" cy="62" r="17" fill="${accent}"/>`);
  }
  if (features.includes('bulb')) {
    parts.push(`
      <ellipse cx="128" cy="72" rx="34" ry="30" fill="${accent}"/>
      <path d="M128 44 V98 M100 62 Q128 78 156 62" fill="none" stroke="#0b0f1a" stroke-opacity="0.25" stroke-width="4"/>`);
  }
  if (features.includes('shell')) {
    parts.push(`
      <ellipse cx="128" cy="166" rx="52" ry="44" fill="${accent}" opacity="0.88"/>
      <path d="M80 166 H176 M128 126 V206 M96 138 L160 196 M160 138 L96 196" fill="none" stroke="#0b0f1a" stroke-opacity="0.22" stroke-width="3"/>`);
  }
  if (features.includes('crest')) {
    parts.push(`
      <path d="M100 82 L92 38 L120 68 Z" fill="${accent}"/>
      <path d="M128 74 L128 28 L152 68 Z" fill="${accent}"/>
      <path d="M154 82 L176 42 L162 88 Z" fill="${accent}"/>`);
  }
  if (features.includes('hands')) {
    parts.push(`
      <circle cx="48" cy="150" r="16" fill="${body}" opacity="0.92"/>
      <circle cx="208" cy="150" r="16" fill="${body}" opacity="0.92"/>`);
  }
  if (features.includes('spots')) {
    parts.push(`
      <circle cx="88" cy="186" r="8" fill="${accent}" opacity="0.65"/>
      <circle cx="168" cy="188" r="10" fill="${accent}" opacity="0.55"/>
      <circle cx="150" cy="112" r="6" fill="${accent}" opacity="0.5"/>`);
  }
  if (features.includes('whiskers')) {
    parts.push(`
      <path d="M80 160 L40 148 M80 176 L42 182 M176 160 L216 148 M176 176 L214 182" fill="none" stroke="#0b0f1a" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round"/>`);
  }
  if (features.includes('bolt') && shape !== 'bird') {
    parts.push(`<path d="M198 72 L172 118 L194 118 L164 166 L214 108 L192 108 Z" fill="#fde047" stroke="#0b0f1a" stroke-opacity="0.15" stroke-width="2"/>`);
  }
  if (features.includes('curl')) {
    parts.push(`<path d="M128 58 Q146 30 168 46 Q156 58 138 56" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>`);
  }
  if (features.includes('crown')) {
    parts.push(`<path d="M104 96 L112 62 L128 84 L144 62 L152 96 Z" fill="${accent}" opacity="0.9"/>`);
  }
  return parts.join('');
}

function renderCharacter(character, index) {
  const palette = typePalettes[character.type];
  const body = character.body ?? palette.accent;
  const accent = character.accent ?? palette.accent;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="${character.name}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.bg1}" />
      <stop offset="1" stop-color="${palette.bg2}" />
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.62">
      <stop offset="0" stop-color="${palette.accent}" stop-opacity="0.5" />
      <stop offset="1" stop-color="${palette.accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="256" height="256" rx="36" fill="url(#bg)" />
  <circle cx="128" cy="120" r="112" fill="url(#glow)" />
  ${behindMarkup(character, body, accent)}
  ${bodyMarkup(character.shape, body)}
  <circle cx="82" cy="180" r="9" fill="${accent}" opacity="0.72" />
  <circle cx="174" cy="180" r="9" fill="${accent}" opacity="0.72" />
  ${faceMarkup(character.shape, index)}
  ${overMarkup(character, body, accent)}
  <circle cx="214" cy="42" r="27" fill="#070a12" fill-opacity="0.55" />
  <text x="214" y="53" font-size="27" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${character.emoji}</text>
</svg>
`;
}

for (const [index, character] of characters.entries()) {
  writeFileSync(join(outputDir, `${character.id}.svg`), renderCharacter(character, index), 'utf8');
}

const typeEntries = Object.entries(typePalettes);
const iconCells = typeEntries
  .map(([, palette], index) => {
    const x = 452 + (index % 5) * 64;
    const y = 150 + Math.floor(index / 5) * 92;
    return `<g transform="translate(${x} ${y})">
      <circle cx="0" cy="0" r="27" fill="${palette.bg2}" opacity="0.8" />
      <circle cx="0" cy="0" r="27" fill="none" stroke="${palette.accent}" stroke-opacity="0.5" stroke-width="2" />
      <text x="0" y="10" font-size="26" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${palette.icon}</text>
    </g>`;
  })
  .join('');

const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="Pokémon — Kanto">
  <defs>
    <linearGradient id="cover" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0f1a" />
      <stop offset="0.55" stop-color="#3b0764" />
      <stop offset="1" stop-color="#0e7490" />
    </linearGradient>
    <radialGradient id="halo" cx="0.75" cy="0.25" r="0.6">
      <stop offset="0" stop-color="#22d3ee" stop-opacity="0.5" />
      <stop offset="1" stop-color="#22d3ee" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="halo2" cx="0.2" cy="0.85" r="0.55">
      <stop offset="0" stop-color="#f472b6" stop-opacity="0.42" />
      <stop offset="1" stop-color="#f472b6" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="800" height="450" fill="url(#cover)" />
  <rect width="800" height="450" fill="url(#halo)" />
  <rect width="800" height="450" fill="url(#halo2)" />
  <text x="60" y="196" font-family="Space Grotesk, Segoe UI, sans-serif" font-size="64" font-weight="700" fill="#f8fafc">Pokédex</text>
  <text x="60" y="262" font-family="Space Grotesk, Segoe UI, sans-serif" font-size="64" font-weight="700" fill="#22d3ee">Kanto</text>
  <text x="62" y="312" font-family="Inter, Segoe UI, sans-serif" font-size="22" fill="#94a3b8">30 Pokémon · 10 types · deck fan non officiel</text>
  ${iconCells}
</svg>
`;

writeFileSync(join(outputDir, 'cover.svg'), cover, 'utf8');
console.log(`Généré : ${characters.length + 1} fichiers SVG dans ${outputDir}`);
