import { motion } from 'framer-motion';
import type { Character } from '../game/deckSchema';
import { characterAccent, deckAssetUrl } from '../lib/assets';

interface CharacterCardProps {
  deckId: string;
  character: Character;
  eliminated?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onSelect?: (characterId: string) => void;
}

export function CharacterCard({
  deckId,
  character,
  eliminated = false,
  selected = false,
  disabled = false,
  onSelect,
}: CharacterCardProps) {
  const accent = characterAccent(character.attributes);

  return (
    <motion.button
      type="button"
      onClick={() => onSelect?.(character.id)}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -3 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      aria-pressed={selected}
      aria-label={`${character.name}${eliminated ? ' (éliminé)' : ''}`}
      className={[
        'group relative flex flex-col overflow-hidden rounded-xl border bg-night-800/80 text-left shadow-lg shadow-black/20 transition-colors',
        eliminated ? 'border-rose-500/25' : 'border-white/10 hover:border-neon-cyan/60',
        selected ? 'border-neon-cyan ring-2 ring-neon-cyan/50' : '',
        disabled ? 'cursor-default' : 'cursor-pointer',
      ].join(' ')}
    >
      <div
        className={`relative aspect-square overflow-hidden bg-night-900/60 transition duration-300 ${
          eliminated ? 'opacity-40 saturate-0' : ''
        }`}
      >
        <img
          src={deckAssetUrl(deckId, character.image)}
          alt=""
          loading="lazy"
          draggable={false}
          className="h-full w-full object-contain p-0.5 transition duration-500 group-hover:scale-105"
        />
        <span
          className="absolute left-2 top-2 h-2.5 w-2.5 rounded-full border border-black/50"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        {eliminated && (
          <span className="absolute inset-0 grid place-items-center" aria-hidden>
            <span className="h-[3px] w-[130%] -rotate-[24deg] bg-rose-400/80 shadow-[0_0_12px_rgba(251,113,133,0.8)]" />
          </span>
        )}
        {selected && !eliminated && (
          <span
            className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-neon-cyan text-xs font-bold text-night-950"
            aria-hidden
          >
            ✓
          </span>
        )}
      </div>
      <div className="flex flex-1 items-center justify-center px-1.5 py-1.5">
      <p
        title={character.name}
        className={`line-clamp-2 text-center text-[11px] font-semibold leading-tight sm:text-xs ${
          eliminated ? 'text-ink-400 line-through' : ''
        }`}
      >
        {character.name}
      </p>
    </div>
    </motion.button>
  );
}
