import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { NeonButton } from '../../components/NeonButton';
import { SiteHeader } from '../../components/SiteHeader';
import { useAuth, useCurrentUser } from '../../lib/authStore';
import {
  acceptFriendRequest,
  declineFriendRequest,
  ensurePublicProfile,
  isFriendsAvailable,
  removeFriend,
  sendFriendRequest,
  subscribeFriendRequests,
  subscribeFriends,
  type Friend,
  type FriendRequest,
} from '../../lib/friends';

export default function AccountPage() {
  const user = useCurrentUser();
  const {login,loginWithGoogle,register,
    logout,updateProfile,sendPasswordReset,mode,ready} = useAuth();
  const navigate = useNavigate();
  const [modeForm, setModeForm] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editPseudo, setEditPseudo] = useState('');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const [friendCode, setFriendCode] = useState<string | null>(null);
  const [friendInput, setFriendInput] = useState('');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendMessage, setFriendMessage] = useState<string | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);

  useEffect(() => {
    if (!user || mode !== 'firebase' || !isFriendsAvailable()) {
      setFriends([]);
      setFriendRequests([]);
      setFriendCode(null);
      return;
    }
    void ensurePublicProfile().then((p) => setFriendCode(p?.friendCode ?? null));
    const unsubFriends = subscribeFriends(setFriends);
    const unsubRequests = subscribeFriendRequests(setFriendRequests);
    return () => {
      unsubFriends();
      unsubRequests();
    };
  }, [user, mode]);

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

  async function handleGoogleLogin() {
    setError(null);
    setBusy(true);
    try {
      const result = await loginWithGoogle();
      if (!result.ok) {
        setError(result.error);
        return;
      }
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
      // refresh public friend profile name
      if (mode === 'firebase') void ensurePublicProfile().then((p) => setFriendCode(p?.friendCode ?? null));
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset(targetEmail: string) {
    setResetMessage(null);
    setError(null);
    setBusy(true);
    try {
      const result = await sendPasswordReset(targetEmail);
      if (!result.ok) {
        if (user) setResetMessage(result.error);
        else setError(result.error);
        return;
      }
      const successMsg = `Un e-mail de confirmation a été envoyé à ${targetEmail}.`;
      if (user) setResetMessage(successMsg);
      else setResetMessage(successMsg);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddFriend(event: FormEvent) {
    event.preventDefault();
    setFriendMessage(null);
    setFriendBusy(true);
    try {
      const res = await sendFriendRequest(friendInput);
      if (!res.ok) {
        setFriendMessage(res.error);
        return;
      }
      setFriendMessage(`Demande d'ami envoyée à ${res.target.pseudo} !`);
      setFriendInput('');
    } finally {
      setFriendBusy(false);
    }
  }

  async function handleCopyCode() {
    if (!friendCode) return;
    try {
      await navigator.clipboard.writeText(friendCode);
      setFriendMessage('Code ami copié.');
    } catch {
      setFriendMessage(`Ton code ami : ${friendCode}`);
    }
  }

  const modeBadge = mode === 'firebase' ? 'En ligne (Firebase)' : 'Local (cet appareil)';

  if (user) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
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

              {mode === 'firebase' && (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="text-sm font-medium text-ink-300">Sécurité</p>
                  <p className="mt-1 text-xs text-ink-400">
                    Reçois un lien par e-mail pour définir un nouveau mot de passe.
                  </p>
                  <NeonButton
                    type="button"
                    variant="ghost"
                    className="mt-3 w-full"
                    disabled={busy}
                    onClick={() => void handlePasswordReset(user.email)}
                  >
                    Modifier mon mot de passe
                  </NeonButton>
                  {resetMessage && (
                    <p className="mt-2 text-xs text-neon-cyan">{resetMessage}</p>
                  )}
                </div>
              )}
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

          <section className="glass mt-6 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">Amis</p>
                <h2 className="mt-2 font-display text-2xl font-bold">Joue avec tes amis</h2>
                <p className="mt-2 text-sm text-ink-400">
                  Partage ton code ami, ajoute un ami avec son code, puis invite-le directement depuis un salon en ligne.
                </p>
              </div>
              {mode === 'firebase' && isFriendsAvailable() && (
                <div className="rounded-2xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-widest text-ink-400">Ton code ami</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono text-xl font-bold tracking-[0.25em] text-neon-cyan">
                      {friendCode ?? '...'}
                    </span>
                    <button type="button" className="btn btn-subtle px-3 py-1.5 text-xs" onClick={() => void handleCopyCode()} disabled={!friendCode}>
                      Copier
                    </button>
                  </div>
                </div>
              )}
            </div>

            {mode !== 'firebase' || !isFriendsAvailable() ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-ink-300">
                Les amis/invitations nécessitent Firebase (mode en ligne configuré) et un compte connecté.
              </p>
            ) : (
              <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
              <div className="space-y-6">
                <form onSubmit={handleAddFriend} className="space-y-3">
                  <label className="block text-sm font-medium text-ink-300">
                    Envoyer une demande d'ami par code
                    <input
                      className={inputClass}
                      value={friendInput}
                      onChange={(e) => setFriendInput(e.target.value.toUpperCase())}
                      placeholder="Ex: ABC123"
                      maxLength={12}
                    />
                  </label>
                  {friendMessage && <p className="text-xs text-ink-300">{friendMessage}</p>}
                  <NeonButton type="submit" className="w-full" disabled={friendBusy || friendInput.trim().length < 4}>
                    {friendBusy ? 'Envoi...' : 'Envoyer la demande'}
                  </NeonButton>
                </form>

                {friendRequests.length > 0 && (
                  <div className="rounded-2xl border border-neon-cyan/25 bg-neon-cyan/5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-neon-cyan">Demandes reçues</h3>
                      <span className="chip">{friendRequests.length}</span>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {friendRequests.map((req) => (
                        <li key={req.fromUid} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{req.fromPseudo}</p>
                            <p className="font-mono text-[10px] tracking-widest text-ink-400">{req.fromFriendCode || '—'}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-primary px-2.5 py-1 text-xs"
                              onClick={() => void acceptFriendRequest(req)}
                            >
                              Accepter
                            </button>
                            <button
                              type="button"
                              className="btn btn-subtle px-2.5 py-1 text-xs"
                              onClick={() => void declineFriendRequest(req.fromUid)}
                            >
                              Refuser
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">Mes amis</h3>
                  <span className="chip">{friends.length}</span>
                </div>
                  {friends.length === 0 ? (
                    <p className="mt-3 text-sm text-ink-400">Aucun ami pour l'instant. Partage ton code pour en ajouter.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {friends.map((f) => (
                        <li key={f.uid} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{f.pseudo}</p>
                            <p className="font-mono text-[11px] tracking-widest text-ink-400">{f.friendCode || '—'}</p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-subtle px-3 py-1.5 text-xs"
                            onClick={() => {
                              void removeFriend(f.uid);
                            }}
                          >
                            Retirer
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <p className="mt-6 text-xs text-ink-400">
            {mode === 'firebase'
              ? 'Tes données (pseudo, stats, amis) sont stockées dans Firestore. Le mot de passe n\'est jamais stocké en clair : il est géré/chiffré par Firebase Authentication.'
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

          {modeForm === 'login' && mode === 'firebase' && (
            <div className="text-right">
              <button
                type="button"
                className="text-xs text-ink-400 underline decoration-white/20 underline-offset-4 transition hover:text-neon-cyan"
                disabled={busy}
                onClick={() => void handlePasswordReset(email)}
              >
                Mot de passe oublié ?
              </button>
            </div>
          )}

          {resetMessage && (
            <p className="rounded-xl border border-neon-cyan/25 bg-neon-cyan/10 px-3 py-2 text-sm text-neon-cyan">
              {resetMessage}
            </p>
          )}

          {error && (
            <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </p>
          )}

          <NeonButton type="submit" className="w-full" disabled={busy}>
            {busy ? '...' : modeForm === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </NeonButton>

          {mode === 'firebase' && (
            <>
              <div className="relative my-2 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-[11px] uppercase tracking-widest text-ink-400">ou</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={busy}
                className="btn btn-ghost flex w-full items-center justify-center gap-3"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                Continuer avec Google
              </button>
            </>
          )}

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
