import('node:fs/promises').then(async fs => {
  const p = 'src/decks/YoutubeursFR/deck.json';
  const d = JSON.parse(await fs.readFile(p, 'utf8'));
  d.characters = d.characters.filter(c => c.id !== 'dobby' && c.id !== 'apo');
  d.name = 'YouTubeurs & Streamers FR (' + d.characters.length + ')';
  d.description = d.characters.length + ' créateurs francophones incontournables de YouTube et Twitch : Gaming, Humour, Vulgarisation, Lifestyle et Sport. Une partie utilise un tirage aléatoire de 50 créateurs.';
  await fs.writeFile(p, JSON.stringify(d, null, 2));
  console.log('Deck nettoyé :', d.characters.length, 'personnages');
});