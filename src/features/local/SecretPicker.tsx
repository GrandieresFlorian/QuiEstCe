import { useState, type CSSProperties } from 'react';
import { CharacterCard } from '../../components/CharacterCard';
import { NeonButton } from '../../components/NeonButton';
import type { Character, Deck } from '../../game/deckSchema';

interface SecretPickerProps {
  deck: Deck;
  characters: Character[];
  playerName: string;
  playerLabel: string;
  onConfirm: (characterId: string) => void;
}

export function SecretPicker({
  deck,
  characters,
  playerName,
  playerLabel,
  onConfirm,
}: SecretPickerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = characters.find((character) => character.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="glass flex items-start gap-4 p-5">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-neon-violet/20 text-2xl">
          🤫
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest text-neon-cyan">{playerLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            À {playerName} de choisir son secret
          </h1>
          <p className="mt-1 text-sm text-ink-400">
            Cache l'écran à ton adversaire. Ton personnage ne sera révélé qu'à la fin de la partie.
          </p>
        </div>
      </div>

      <div className="board-grid" style={{ '--cols': deck.grid.cols } as CSSProperties}>
        {characters.map((character) => (
          <CharacterCard
            key={character.id}
            deckId={deck.id}
            character={character}
            selected={selectedId === character.id}
            onSelect={setSelectedId}
          />
        ))}
      </div>

      <div className="glass sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm text-ink-400">
          {selected ? (
            <>
              Ton secret :{' '}
              <span className="font-semibold text-ink-100">{selected.name}</span>
            </>
          ) : (
            'Sélectionne un personnage pour continuer.'
          )}
        </p>
        <NeonButton disabled={!selected} onClick={() => selected && onConfirm(selected.id)}>
          Valider mon secret
        </NeonButton>
      </div>
    </div>
  );
}
