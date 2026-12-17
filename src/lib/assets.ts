function isAbsoluteUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export function deckAssetUrl(deckId: string, file: string): string {
  if (
    deckId === '__mixed__' ||
    file.startsWith('http://') ||
    file.startsWith('https://') ||
    file.startsWith('/') ||
    file.startsWith('data:')
  ) {
    return file;
  }
  if (isAbsoluteUrl(file)) return file;
  return `${import.meta.env.BASE_URL}decks/${deckId}/${file}`;
}

const knownColors: Record<string, string> = {
  Feu: '#fb7185',
  Eau: '#38bdf8',
  Plante: '#4ade80',
  Foudre: '#facc15',
  Ombre: '#a78bfa',
  Lumière: '#fde68a',
  Électrik: '#facc15',
  Psy: '#f472b6',
  Normal: '#d6d3d1',
  Roche: '#a8a29e',
  Vol: '#a5b4fc',
  Glace: '#67e8f9',
  Spectre: '#a78bfa',
  Dragon: '#818cf8',
  Poison: '#c084fc',
  Combat: '#fca5a5',
  Insecte: '#bef264',
  Acier: '#cbd5e1',
  Sol: '#d6b88a',
  Ténèbres: '#78716c',
  Fée: '#f9a8d4',
};

/** Couleur d'accent déduite de la première valeur texte d'un personnage. */
export function characterAccent(
  attributes: Record<string, string | boolean | string[]>,
): string {
  for (const raw of Object.values(attributes)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value === 'string' && value in knownColors) {
      return knownColors[value];
    }
  }
  return '#22d3ee';
}
