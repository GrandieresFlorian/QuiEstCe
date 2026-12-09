import { NeonButton } from '../../components/NeonButton';

interface HandoffScreenProps {
  playerName: string;
  next: 'pick' | 'turn';
  onContinue: () => void;
}

export function HandoffScreen({ playerName, next, onContinue }: HandoffScreenProps) {
  return (
    <div className="mx-auto max-w-lg py-6 sm:py-10">
      <div className="glass p-8 text-center sm:p-10">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-neon-cyan/20 to-neon-violet/20 text-4xl">
          🤫
        </div>
        <p className="mt-6 text-xs uppercase tracking-[0.3em] text-neon-cyan">Confidentialité</p>
        <h1 className="mt-2 font-display text-3xl font-bold">
          Passe le téléphone à <span className="text-gradient">{playerName}</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-400">
          {next === 'pick'
            ? "Son écran de sélection est masqué. Personne d'autre ne doit regarder."
            : 'La partie reprend et le plateau est masqué jusqu’à confirmation.'}
        </p>
        <NeonButton className="mt-8 w-full" onClick={onContinue}>
          Je suis {playerName}
        </NeonButton>
      </div>
    </div>
  );
}
