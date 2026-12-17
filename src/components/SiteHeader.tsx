import { NavLink } from 'react-router-dom';
import { Logo } from './Logo';
import { useCurrentUser } from '../lib/authStore';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-2 transition hover:bg-white/5 hover:text-ink-100 ${
    isActive ? 'text-ink-100' : 'text-ink-400'
  }`;

export function SiteHeader() {
  const user = useCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-night-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm" aria-label="Navigation principale">
          <NavLink to="/" className={linkClass} end>
            Accueil
          </NavLink>
          <NavLink to="/mes-decks" className={linkClass}>
            Mes decks
          </NavLink>
          <NavLink to="/catalogue" className={linkClass}>
            Catalogue
          </NavLink>
          <NavLink to="/regles" className={linkClass}>
            Règles
          </NavLink>
          <NavLink to="/compte" className={linkClass}>
            {user ? `Compte · ${user.pseudo}` : 'Compte'}
          </NavLink>
        </nav>
      </div>
    </header>
  );
}