import fs from 'node:fs/promises';

const deckPath = 'src/decks/YoutubeursFR/deck.json';
const deck = JSON.parse(await fs.readFile(deckPath, 'utf8'));

// Handle YouTube (@...) exact pour chaque créateur qui n'a pas de vraie photo Wikipédia
const youtubeHandles = {
  'fuze-iii': '@FuzeIII',
  'siphano': '@Siphano',
  'guill': '@Guill',
  'nino-mssclick': '@NinoMssClick',
  'galax': '@Galax',
  'bouzi': '@BouziTV',
  'grimkujow': '@Grimkujow',
  'vodk': '@VodKprod',
  'pidi': '@Pidi',
  'dobby': '@Dobby',
  'apo': '@Apolline',
  'morgan-vs': '@MorganVS',
  'enzo-tais-toi': '@EnzoTaisToi',
  'mahdi-ba': '@MahdiBa',
  'trash': '@Trash',
  'hardisk': '@Hardisk',
  'leo-duff': '@LeoDuff',
  'underscore': '@Underscore_',
  'durendal': '@Durendal1',
  'intercut': '@Intercut',
  'calmos': '@Calmos',
  'alt-236': '@ALT236',
  'liv': '@Livrement',
  'florian-onair': '@FlorianOnAir',
  'caroline-receveur': '@CarolineReceveur',
  'shera-kerienski': '@SheraKerienski',
  'deujna': '@Deujna',
  'corobizar': '@Corobizar',
  'skyart': '@Skyyart',
  'jltomy': '@JLTomy',
  'sullivan-gwed': '@SulivanGwed',
  'sylartichot': '@Sylartichot',
  'akramjunior': '@Akramjunior',
  'terracid': '@WankilStudio',
  'laink': '@WankilStudioLaink',
};

async function fetchYoutubeAvatar(handle) {
  const url = `https://www.youtube.com/${handle}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept-Language': 'fr-FR,fr;q=0.9',
    },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const match = html.match(/<meta property="og:image" content="([^"]+)"/);
  return match ? match[1] : null;
}

let updated = 0;
const stillMissing = [];

for (const char of deck.characters) {
  const handle = youtubeHandles[char.id];
  if (!handle) continue;

  const avatar = await fetchYoutubeAvatar(handle);
  if (avatar && avatar.startsWith('https://')) {
    char.image = avatar;
    updated++;
    console.log(`OK : ${char.name} -> ${avatar}`);
  } else {
    stillMissing.push(char.id);
    console.warn(`Introuvable : ${char.name} (${handle})`);
  }
}

// Supprimer uniquement ceux qui n'auraient toujours aucune image valide pour éviter toute case noire
if (stillMissing.length > 0) {
  deck.characters = deck.characters.filter((c) => !stillMissing.includes(c.id));
}

deck.name = `YouTubeurs & Streamers FR (${deck.characters.length})`;
deck.description = `${deck.characters.length} créateurs francophones incontournables de YouTube et Twitch : Gaming, Humour, Vulgarisation, Lifestyle et Sport. Une partie utilise un tirage aléatoire de 50 créateurs.`;

await fs.writeFile(deckPath, JSON.stringify(deck, null, 2));
console.log(`\nTerminé : ${updated} portraits YouTube officiels mis à jour (${deck.characters.length} créateurs au total, 0 case vide) !`);