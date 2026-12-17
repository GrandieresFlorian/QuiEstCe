import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getAnyDeckById } from '../../lib/customDecksStore';
import { useCurrentUser } from '../../lib/authStore';
import { createRoom, isOnlineAvailable } from '../../lib/online';

export default function CreateOnlinePage() {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = deckId ? getAnyDeckById(deckId) : undefined;
  const user = useCurrentUser();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!deck) return;
    if (!isOnlineAvailable()) {
      setError("Le mode en ligne n'est pas disponible : Firebase n'est pas configuré.");
      return;
    }
    let cancelled = false;
    (async () => {
      const name = user?.pseudo ?? 'Hôte';
      const res = await createRoom(deck, name);
      if (cancelled) return;
      if (res.ok) {
        navigate(`/online/${res.code}`, { replace: true, state: { uid: res.uid } });
      } else {
        setError(res.error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [deck, navigate, user?.pseudo]);

  if (!deck) {
    return (
      <div className="mx-auto grid min-h-dvh max-w-lg place-items-center px-4">
        <div className="glass p-8 text-center">
          <h1 className="font-display text-2xl font-bold">Deck introuvable</h1>
          <button className="btn btn-primary mt-6" onClick={() => navigate('/')}>
            Retour
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid min-h-dvh max-w-lg place-items-center px-4">
      <div className="glass p-8 text-center">
        {error ? (
          <>
            <p className="text-4xl">⚠️</p>
            <h1 className="mt-4 font-display text-2xl font-bold">Impossible de créer le salon</h1>
            <p className="mt-2 text-sm text-ink-400">{error}</p>
            <button className="btn btn-primary mt-6" onClick={() => navigate('/')}>
              Retour à l'accueil
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-neon-cyan border-t-transparent" />
            <h1 className="mt-4 font-display text-2xl font-bold">Création du salon…</h1>
            <p className="mt-2 text-sm text-ink-400">Connexion en cours.</p>
          </>
        )}
      </div>
    </div>
  );
}
