import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { NeonButton } from '../../components/NeonButton';
import { SiteHeader } from '../../components/SiteHeader';
import { useAuth, useCurrentUser } from '../../lib/authStore';

export default function AccountPage() {
  const user = useCurrentUser();
  const { login, register, logout, updateProfile, mode, ready } = useAuth();
  const navigate = useNavigate();
  const [modeForm, setModeForm] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editPseudo, setEditPseudo] = useState('');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const inputClass =
    'mt-1 w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-3 text-ink-100 outline-none transition focus:border-neon-cyan/60';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result =
        modeForm === 'login'
          ? await login({ email, password })
          : await register({ email, pseudo, password });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassword('');
      navigate('/');
    } finally {
      setBusy(false);
    }
  }

  async function handleProfileSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await updateProfile({ pseudo: editPseudo || user?.pseudo || '' });
      if (!result.ok) {
        setProfileMessage(result.error);
        return;
      }
      setProfileMessage('Pseudo mis à jour.');
    } finally {
      setBusy(false);
    }
  }

  const modeBadge = mode === 'firebase' ? 'En ligne (Firebase)' : 'Local (cet appareil)';

  if (user) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">Compte</p>
          <h1 className="mt-3 font-display text-4xl font-bold">Ton profil</h1>
          <p className="mt-3 text-ink-400">
            <span className="chip mr-2 align-middle">{modeBadge}</span>
            {mode === 'firebase'
              ? 'Ton compte est sauvegardé en ligne. Le mot de passe est géré de façon sécurisée par Firebase Auth.'
              : 'Mode local : configure Firebase pour synchroniser le compte en ligne.'}
          </p>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <section className="glass p-6">
              <h2 className="font-display text-xl font-bold">Informations</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-ink-400">Pseudo</dt>
                  <dd className="font-semibold text-ink-100">{user.pseudo}</dd>
                </div>
                <div>
                  <dt className="text-ink-400">E-mail</dt>
                  <dd className="font-semibold text-ink-100 break-all">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-ink-400">Membre depuis</dt>
                  <dd className="font-semibold text-ink-100">
                    {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                  </dd>
                </div>
              </dl>

              <form onSubmit={handleProfileSave} className="mt-6 space-y-3">
                <label className="block text-sm font-medium text-ink-300">
                  Modifier le pseudo
                  <input
                    className={inputClass}
                    defaultValue={user.pseudo}
                    maxLength={16}
                    onChange={(e) => {
                      setEditPseudo(e.target.value);
                      setProfileMessage(null);
                    }}
                  />
                </label>
                {profileMessage && <p className="text-xs text-ink-300">{profileMessage}</p>}
                <NeonButton type="submit" variant="ghost" className="w-full" disabled={busy}>
                  Enregistrer
                </NeonButton>
              </form>
            </section>

            <section className="glass p-6">
              <h2 className="font-display text-xl font-bold">Statistiques</h2>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  { label: 'Parties', value: user.stats.gamesPlayed },
                  { label: 'Victoires', value: user.stats.wins },
                  { label: 'Défaites', value: user.stats.losses },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl bg-white/5 p-3 text-center">
                    <p className="font-display text-2xl font-bold text-neon-cyan">{stat.value}</p>
                    <p className="mt-1 text-[11px] uppercase tracking-widest text-ink-400">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-ink-400">
                Les statistiques sont mises à jour quand tu termines une partie en mode local en
                étant connecté.
              </p>

              <div className="mt-6 space-y-3">
                <Link to="/" className="btn btn-primary w-full">
                  Jouer
                </Link>
                <NeonButton
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    void logout();
                    setError(null);
                  }}
                >
                  Se déconnecter
                </NeonButton>
              </div>
            </section>
          </div>

          <p className="mt-6 text-xs text-ink-400">
            {mode === 'firebase'
              ? 'Tes données (pseudo, stats) sont stockées dans Firestore. Le mot de passe n’est jamais stocké en clair : il est géré/chiffré par Firebase Authentication.'
              : 'Compte stocké localement sur ce navigateur. Pour une sauvegarde en ligne, renseigne les variables Firebase (.env).'}
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">Compte</p>
        <h1 className="mt-3 font-display text-4xl font-bold">
          {modeForm === 'login' ? 'Connexion' : 'Créer un compte'}
        </h1>
        <p className="mt-3 text-ink-400">
          <span className="chip mr-2 align-middle">{modeBadge}</span>
          {modeForm === 'login'
            ? 'Connecte-toi pour retrouver ton pseudo et tes stats.'
            : 'Crée un compte pour sauvegarder ton profil et tes stats.'}
        </p>
        {!ready && <p className="mt-2 text-xs text-ink-400">Initialisation de la session...</p>}

        <div className="mt-6 inline-flex rounded-full border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${modeForm === 'login' ? 'bg-white/10 text-ink-100' : 'text-ink-400 hover:text-ink-100'}`}
            onClick={() => { setModeForm('login'); setError(null); }}
          >
            Connexion
          </button>
          <button
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${modeForm === 'register' ? 'bg-white/10 text-ink-100' : 'text-ink-400 hover:text-ink-100'}`}
            onClick={() => { setModeForm('register'); setError(null); }}
          >
            Inscription
          </button>
        </div>

        <form onSubmit={handleSubmit} className="glass mt-6 space-y-4 p-6">
          {modeForm === 'register' && (
            <label className="block text-sm font-medium text-ink-300">
              Pseudo
              <input
                className={inputClass}
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                maxLength={16}
                autoComplete="nickname"
                placeholder="Ton pseudo"
                required
              />
            </label>
          )}
          <label className="block text-sm font-medium text-ink-300">
            E-mail
            <input
              className={inputClass}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="toi@exemple.fr"
              required
            />
          </label>
          <label className="block text-sm font-medium text-ink-300">
            Mot de passe
            <input
              className={inputClass}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={modeForm === 'login' ? 'current-password' : 'new-password'}
              placeholder="6 caractères minimum"
              minLength={6}
              required
            />
          </label>

          {error && (
            <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </p>
          )}

          <NeonButton type="submit" className="w-full" disabled={busy}>
            {busy ? '...' : modeForm === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </NeonButton>

          <p className="text-center text-xs leading-relaxed text-ink-400">
            {mode === 'firebase'
              ? 'Sauvegarde en ligne via Firebase. Le mot de passe est géré de façon sécurisée (jamais stocké en clair).'
              : 'Mode local : données sur cet appareil. Ajoute la config Firebase pour passer en ligne.'}
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-ink-400">
          <Link to="/" className="underline decoration-white/20 underline-offset-4 hover:text-ink-100">
            Retour à l'accueil
          </Link>
        </p>
      </main>
    </>
  );
}
