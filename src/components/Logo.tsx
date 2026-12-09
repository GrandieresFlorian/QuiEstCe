import { Link } from 'react-router-dom';

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="QuiEstCe, retour à l'accueil">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-neon-cyan to-neon-violet font-display text-lg font-bold text-night-950 shadow-lg shadow-neon-cyan/20 transition group-hover:brightness-110">
        Q
      </span>
      <span className="font-display text-lg font-bold tracking-tight">
        Qui<span className="text-gradient">EstCe</span>
      </span>
    </Link>
  );
}
