import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getAnyDeckById, useAllDecks } from '../../lib/customDecksStore';
import { subscribeKnownCards } from '../../lib/knownCards';
import { buildMixedDeck, MIXED_DECK_ID } from '../../game/mixedDeck';
import { CharacterCard } from '../../components/CharacterCard';
import { Logo } from '../../components/Logo';
import { Modal } from '../../components/Modal';
import { NeonButton } from '../../components/NeonButton';
import { useAuth, useCurrentUser } from '../../lib/authStore';
import { deckAssetUrl } from '../../lib/assets';
import {
  isFriendsAvailable,
  sendGameInvite,
  subscribeFriends,
  type Friend,
} from '../../lib/friends';
import {
  answerQuestion,
  askQuestion,
  cancelQuestion,
  changeRoomDeck,
  changeRoomMaxPlayers,
  ensureSignedIn,
  isOnlineAvailable,
  joinRoom,
  pickSecret,
  requestRematch,
  resolvePendingGuessIfNeeded,
  revealMySecretOnFinish,
  sendChatMessage,
  setReady,
  startGame,
  submitGuess,
  subscribeChat,
  subscribePrivate,
  subscribeRoom,
  toggleEliminateMany,
  changeRoomOnlyCommonKnown,
  type ChatMessage,
  type OnlineRoom,
  type PrivateState,
} from '../../lib/online';
import {
  createCustomQuestion,
  generateQuestions,
  groupQuestions,
  type GeneratedQuestion,
  type QuestionAnswer,
} from '../../game/questions';
import type { Character, Deck } from '../../game/deckSchema';

export default function OnlineRoomPage() {
  const { code: codeParam } = useParams<{ code: string }>();
  const code = (codeParam ?? '').toUpperCase();
  const user = useCurrentUser();
  const location = useLocation();
  const [uid, setUid] = useState<string | null>(
    (location.state as { uid?: string } | null)?.uid ?? null,
  );
  const [room, setRoom] = useState<OnlineRoom | null | undefined>(undefined);
  const [priv, setPriv] = useState<PrivateState>({ secret: null, eliminatedByTarget: {} });
  const [joinName, setJoinName] = useState(user?.pseudo ?? '');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState(false);
  const recordGameResult = useAuth((s) => s.recordGameResult);
  const recordedOnlineRef = useRef<string | null>(null);

  useEffect(() => {
    if (!room || !uid) return;
    const isEliminated = (room.eliminatedUids ?? []).includes(uid);
    if ((room.status === 'finished' || isEliminated) && priv.secret && !room.revealedSecrets?.[uid]) {
      void revealMySecretOnFinish(code, uid, priv.secret);
    }
    if (room.status === 'finished' && user && room.winnerUid) {
      const key = `${code}:${room.activeCharacterIds.join(',')}:${room.winnerUid}`;
      if (recordedOnlineRef.current !== key) {
        recordedOnlineRef.current = key;
        void recordGameResult(room.winnerUid === uid ? 'win' : 'loss');
      }
    }
  }, [room, uid, code, priv.secret, user, recordGameResult]);

  useEffect(() => {
    if (uid) return;
    void ensureSignedIn().then((id) => {
      if (id) setUid(id);
    });
  }, [uid]);

  useEffect(() => {
    if (!code) return;
    return subscribeRoom(code, (r) => setRoom(r));
  }, [code]);

  useEffect(() => {
    if (!code || !uid) return;
    return subscribePrivate(code, uid, setPriv);
  }, [code, uid]);

  useEffect(() => {
    if (!room || !uid || !room.pendingGuess) return;
    if (room.pendingGuess.targetUid === uid && priv.secret) {
      void resolvePendingGuessIfNeeded(code, uid, priv.secret);
    }
  }, [room, uid, code, priv.secret]);

  const deck = room ? (getAnyDeckById(room.deckId) ?? room.deckSnapshot) : undefined;
  const activeCharacters = useMemo(() => {
    if (!deck || !room) return [];
    if (!room.activeCharacterIds || room.activeCharacterIds.length === 0) return deck.characters;
    const byId = new Map(deck.characters.map((c) => [c.id, c] as const));
    return room.activeCharacterIds
      .map((id) => byId.get(id))
      .filter((c): c is Character => Boolean(c));
  }, [deck, room]);

  const isMember = Boolean(uid && room && room.players[uid]);
  const isHost = Boolean(uid && room && room.hostUid === uid);
  const me = uid && room ? room.players[uid] : undefined;

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setJoining(true);
    setJoinError(null);
    const res = await joinRoom(code, joinName || user?.pseudo || 'Invité');
    setJoining(false);
    if (res.ok) setUid(res.uid);
    else setJoinError(res.error);
  }

  async function handleCopy() {
    const url = `${window.location.origin}${window.location.pathname}#/online/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  if (!isOnlineAvailable()) {
    return (
      <Shell>
        <div className="glass mx-auto max-w-lg p-8 text-center">
          <p className="text-4xl">⚠️</p>
          <h1 className="mt-4 font-display text-2xl font-bold">Mode en ligne indisponible</h1>
          <p className="mt-2 text-sm text-ink-400">Firebase n'est pas configuré sur cette build.</p>
          <Link to="/" className="btn btn-primary mt-6">
            Retour
          </Link>
        </div>
      </Shell>
    );
  }

  if (room === undefined) {
    return (
      <Shell>
        <div className="glass mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-neon-cyan border-t-transparent" />
          <p className="mt-4 text-ink-300">Connexion au salon {code}…</p>
        </div>
      </Shell>
    );
  }

  if (room === null || !isMember) {
    return (
      <Shell>
        <div className="glass mx-auto max-w-lg p-8">
          <p className="text-xs uppercase tracking-[0.3em] text-neon-cyan">Salon en ligne</p>
          <h1 className="mt-2 font-display text-2xl font-bold">Rejoindre la partie</h1>
          <p className="mt-2 text-sm text-ink-400">
            Code : <span className="font-mono text-neon-cyan">{code}</span>
            {room?.deckId ? (
              <>
                {' '}
                · Deck :{' '}
                <span className="text-ink-100">
                  {getAnyDeckById(room.deckId)?.name ?? room.deckSnapshot?.name ?? room.deckId}
                </span>
              </>
            ) : null}
          </p>
          <form onSubmit={handleJoin} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-ink-300">
              Ton pseudo
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-3 text-ink-100 outline-none transition focus:border-neon-cyan/60"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                maxLength={16}
                placeholder="Ton pseudo"
              />
            </label>
            {joinError && <p className="text-sm text-rose-300">{joinError}</p>}
            <NeonButton type="submit" className="w-full" disabled={joining || joinName.trim().length < 2}>
              {joining ? 'Connexion…' : 'Rejoindre'}
            </NeonButton>
          </form>
        </div>
      </Shell>
    );
  }

  if (!deck) {
    return (
      <Shell>
        <div className="glass mx-auto max-w-lg p-8 text-center">
          <h1 className="font-display text-2xl font-bold">Deck introuvable</h1>
          <p className="mt-2 text-sm text-ink-400">Le deck de ce salon n'est pas disponible sur ce client.</p>
          <Link to="/" className="btn btn-primary mt-6">
            Retour
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-night-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="btn btn-subtle px-2" aria-label="Retour">
              ←
            </Link>
            <Logo />
            <span className="hidden h-5 w-px bg-white/10 sm:block" aria-hidden />
            <div className="hidden sm:block">
              <p className="text-[10px] uppercase tracking-widest text-ink-400">
                {room.maxPlayers > 2 ? `Battle Royale (${room.maxPlayers})` : 'En ligne'}
              </p>
              <p className="text-sm font-semibold">{deck.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="chip font-mono tracking-widest">{code}</span>
            <span className="chip">{activeCharacters.length} persos</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
        {room.status === 'lobby' && (
          <Lobby
            room={room}
            deck={deck}
            isHost={isHost}
            uid={uid!}
            copied={copied}
            onCopy={handleCopy}
            onReady={() => void setReady(code, uid!, !me?.ready)}
            onStart={(allowedIds) => void startGame(code, deck, allowedIds)}
            onChangeDeck={(nextDeck) => void changeRoomDeck(code, nextDeck)}
            onChangeMaxPlayers={(max) => void changeRoomMaxPlayers(code, max)}
            onChangeOnlyCommonKnown={(val) => void changeRoomOnlyCommonKnown(code, val)}
          />
        )}
        {room.status === 'picking' && (
          <PickSecret
            room={room}
            deck={deck}
            characters={activeCharacters}
            uid={uid!}
            hasSecret={Boolean(me?.hasSecret)}
            onPick={(id) => void pickSecret(code, uid!, id)}
          />
        )}
        {room.status === 'playing' && (
          <OnlineBoard
            room={room}
            deck={deck}
            characters={activeCharacters}
            uid={uid!}
            priv={priv}
            onToggleMany={(targetUids, id, eliminate) => void toggleEliminateMany(code, uid!, targetUids, id, eliminate)}
            onAsk={(q, targetUid) => void askQuestion(code, uid!, q, targetUid)}
            onCancel={() => void cancelQuestion(code)}
            onAnswer={(a) => void answerQuestion(code, uid!, a, deck)}
            onGuess={(targetUid, characterId) =>
              void submitGuess(code, uid!, characterId, targetUid)
            }
          />
        )}
        {room.status === 'finished' && (
          <OnlineResult
            room={room}
            deck={deck}
            characters={activeCharacters}
            uid={uid!}
            onRematch={() => void requestRematch(code, uid!, deck)}
          />
        )}
      </main>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-night-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="btn btn-subtle px-2" aria-label="Retour">
            ←
          </Link>
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}

function Lobby({
  room,
  deck,
  isHost,
  uid,
  copied,
  onCopy,
  onReady,
  onStart,
  onChangeDeck,
  onChangeMaxPlayers,
  onChangeOnlyCommonKnown, // <-- à ajouter
}: {
  room: OnlineRoom;
  deck: Deck;
  isHost: boolean;
  uid: string;
  copied: boolean;
  onCopy: () => void;
  onReady: () => void;
  onStart: (allowedCharacterIds?: string[]) => void; // <-- à mettre à jour
  onChangeDeck: (deck: Deck) => void;
  onChangeMaxPlayers: (max: 2 | 3 | 4) => void;
  onChangeOnlyCommonKnown: (value: boolean) => void; // <-- à ajouter
}) {
  const players = Object.values(room.players);
  const [knownByPlayer, setKnownByPlayer] = useState<Record<string, string[]>>({});
  const me = room.players[uid];
  const shareUrl = `${window.location.origin}${window.location.pathname}#/online/${room.code}`;
  const allDecks = useAllDecks();

  const user = useCurrentUser();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [inviteStatus, setInviteStatus] = useState<Record<string, 'sending' | 'sent' | 'error'>>({});
  const [inviteError, setInviteError] = useState<string | null>(null);
  const canInviteFriends = isFriendsAvailable() && Boolean(user);

  const commonKnownIds = useMemo(() => {
  if (players.length === 0) return [];
    const deckIds = new Set(deck.characters.map((c) => c.id));
    // On part des cartes connues du premier joueur
    let common = (knownByPlayer[players[0].uid] ?? []).filter((id) => deckIds.has(id));
    for (let i = 1; i < players.length; i++) {
      const set = new Set(knownByPlayer[players[i].uid] ?? []);
      common = common.filter((id) => set.has(id));
    }
    return common;
  }, [players, knownByPlayer, deck.characters]);

  const onlyCommon = Boolean(room.onlyCommonKnown);
  const hasEnoughCommon = !onlyCommon || commonKnownIds.length >= 2;
  const canStart = isHost && players.length >= 2 && hasEnoughCommon;

  useEffect(() => {
    if (deck.id !== MIXED_DECK_ID) {
      const unsubs = players.map((p) =>
        subscribeKnownCards(p.uid, deck.id, (ids) => {
          setKnownByPlayer((prev) => ({ ...prev, [p.uid]: ids }));
        }),
      );
      return () => unsubs.forEach((u) => u());
    }

    // Mode mélangé : on agrège les cartes connues de tous les decks avec le préfixe `${d.id}::`
    const byPlayerAndDeck: Record<string, Record<string, string[]>> = {};
    const unsubs: Array<() => void> = [];

    for (const p of players) {
      byPlayerAndDeck[p.uid] = {};
      for (const d of allDecks) {
        unsubs.push(
          subscribeKnownCards(p.uid, d.id, (ids) => {
            byPlayerAndDeck[p.uid][d.id] = ids.map((id) => `${d.id}::${id}`);
            const merged = Object.values(byPlayerAndDeck[p.uid]).flat();
            setKnownByPlayer((prev) => ({ ...prev, [p.uid]: merged }));
          }),
        );
      }
    }
    return () => unsubs.forEach((u) => u());
  }, [players.map((p) => p.uid).join(','), deck.id, allDecks]);

  useEffect(() => {
    if (!canInviteFriends) {
      setFriends([]);
      return;
    }
    return subscribeFriends(setFriends);
  }, [canInviteFriends]);

  async function handleInvite(friend: Friend) {
    setInviteError(null);
    setInviteStatus((s) => ({ ...s, [friend.uid]: 'sending' }));
    const res = await sendGameInvite({
      toUid: friend.uid,
      roomCode: room.code,
      deckId: deck.id,
      deckName: deck.name,
    });
    if (res.ok) setInviteStatus((s) => ({ ...s, [friend.uid]: 'sent' }));
    else {
      setInviteStatus((s) => ({ ...s, [friend.uid]: 'error' }));
      setInviteError(res.error);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <section className="glass p-6 sm:p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-neon-cyan">
          {room.maxPlayers > 2 ? 'Battle Royale' : 'Salon privé'}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold">Invite tes adversaires</h1>
        <p className="mt-2 text-sm text-ink-400">
          Partage ce code ou ce lien pour que jusqu'à {room.maxPlayers} joueurs rejoignent la partie.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-neon-cyan/30 bg-neon-cyan/10 px-6 py-4">
            <p className="text-[10px] uppercase tracking-widest text-ink-400">Code du salon</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-[0.35em] text-neon-cyan">
              {room.code}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <NeonButton variant="ghost" onClick={onCopy}>
              {copied ? 'Copié !' : 'Copier le lien'}
            </NeonButton>
            <p className="max-w-xs break-all text-[11px] text-ink-400">{shareUrl}</p>
          </div>
        </div>

        {isHost && (
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="text-xs uppercase tracking-widest text-ink-400">Nombre de joueurs max</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {([2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={players.length > n}
                  onClick={() => onChangeMaxPlayers(n)}
                  className={`chip transition ${
                    room.maxPlayers === n
                      ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100'
                      : 'hover:border-white/25'
                  }`}
                >
                  {n} joueurs {n > 2 ? '(Battle Royale)' : '(1v1)'}
                </button>
              ))}
            </div>
            <div className="mt-5 border-t border-white/10 pt-5">
              <label className="flex cursor-pointer items-center gap-3 text-sm text-ink-200">
                <input
                  type="checkbox"
                  checked={onlyCommon}
                  disabled={!isHost}
                  onChange={(e) => onChangeOnlyCommonKnown(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-night-950/60 accent-emerald-400"
                />
                <span>
                  Jouer uniquement avec les cartes connues par tous les joueurs
                  <span className="ml-2 font-mono text-xs text-emerald-300">
                    ({commonKnownIds.length} en commun)
                  </span>
                </span>
              </label>
              {onlyCommon && commonKnownIds.length < 2 && (
                <p className="mt-2 text-xs text-rose-300">
                  Il faut au moins 2 cartes connues en commun par tous les joueurs pour lancer la partie.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="glass p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-widest text-ink-400">Deck</p>
            {isHost ? (
              <select
                aria-label="Choisir un deck"
                value={deck.id}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === MIXED_DECK_ID) {
                    if (deck.id !== MIXED_DECK_ID) {
                      onChangeDeck(buildMixedDeck(allDecks));
                    }
                    return;
                  }
                  const selected = allDecks.find((d) => d.id === val);
                  if (selected && selected.id !== deck.id) onChangeDeck(selected);
                }}
                className="mt-1.5 w-full max-w-md rounded-xl border border-white/10 bg-night-950/60 px-3.5 py-2 font-display text-lg font-bold text-ink-100 outline-none transition focus:border-neon-cyan/60"
              >
                <option value={MIXED_DECK_ID} className="bg-night-950 font-semibold text-neon-cyan">
                  🎲 Tous les decks (mélangé)
                </option>
                {allDecks.map((d) => (
                  <option key={d.id} value={d.id} className="bg-night-950 text-ink-100">
                    {d.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="font-display text-xl font-bold">{deck.name}</p>
            )}
          </div>
          <span className="chip">{room.activeCharacterIds.length} persos tirés</span>
        </div>
        <p className="mt-2 text-sm text-ink-400">{deck.description}</p>
      </section>

      {canInviteFriends && (
        <section className="glass p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Inviter un ami</h2>
              <p className="mt-1 text-sm text-ink-400">Envoie une invitation directe à un ami connecté.</p>
            </div>
            <span className="chip">{friends.length} ami(s)</span>
          </div>
          {inviteError && <p className="mt-3 text-sm text-rose-300">{inviteError}</p>}
          {friends.length === 0 ? (
            <p className="mt-4 text-sm text-ink-400">
              Aucun ami pour l'instant. Ajoute-en depuis la page{' '}
              <Link to="/compte" className="underline decoration-white/20 underline-offset-4 hover:text-ink-100">
                Compte
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {friends.map((f) => {
                const status = inviteStatus[f.uid];
                const alreadyInRoom = Boolean(room.players[f.uid]);
                return (
                  <li key={f.uid} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{f.pseudo}</p>
                      <p className="font-mono text-[11px] tracking-widest text-ink-400">{f.friendCode || '—'}</p>
                    </div>
                    <NeonButton
                      variant="ghost"
                      className="px-3 py-1.5 text-xs"
                      disabled={alreadyInRoom || status === 'sending' || status === 'sent'}
                      onClick={() => void handleInvite(f)}
                    >
                      {alreadyInRoom ? 'Dans le salon' : status === 'sent' ? 'Invité' : status === 'sending' ? 'Envoi…' : 'Inviter'}
                    </NeonButton>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="glass p-6">
        <h2 className="font-display text-xl font-bold">
          Joueurs ({players.length}/{room.maxPlayers})
        </h2>
        <ul className="mt-4 space-y-2">
                  {players.map((p) => (
          <li key={p.uid} className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
            <span className="font-semibold">
              {p.name} {p.uid === room.hostUid ? <span className="text-xs text-neon-cyan">(hôte)</span> : null}
              {p.uid === uid ? <span className="text-xs text-ink-400"> (toi)</span> : null}
            </span>
            <div className="flex items-center gap-2">
              <span className="chip border-emerald-400/30 bg-emerald-500/10 text-xs text-emerald-300">
                Connaît {(knownByPlayer[p.uid] ?? []).length}/{deck.characters.length}
              </span>
              <span className={`chip ${p.ready ? 'border-emerald-400/40 text-emerald-300' : ''}`}>
                {p.ready ? 'Prêt' : 'Pas prêt'}
              </span>
            </div>
          </li>
        ))}
          {players.length < room.maxPlayers && (
            <li className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-sm text-ink-400">
              En attente de {room.maxPlayers - players.length} joueur(s)…
            </li>
          )}
        </ul>

        <div className="mt-6 flex flex-wrap gap-3">
          <NeonButton variant={me?.ready ? 'ghost' : 'primary'} onClick={onReady}>
            {me?.ready ? 'Annuler prêt' : 'Je suis prêt'}
          </NeonButton>
          {isHost && (
            <NeonButton
              onClick={() => onStart(onlyCommon ? commonKnownIds : undefined)}
              disabled={!canStart}
            >
              Lancer la partie
            </NeonButton>
          )}
        </div>
        {isHost && !canStart && (
          <p className="mt-3 text-xs text-ink-400">
            Il faut au moins 2 joueurs dans le salon pour lancer la partie.
          </p>
        )}
      </section>
    </div>
  );
}

function PickSecret({
  room,
  deck,
  characters,
  uid,
  hasSecret,
  onPick,
}: {
  room: OnlineRoom;
  deck: Deck;
  characters: Character[];
  uid: string;
  hasSecret: boolean;
  onPick: (id: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedChar = useMemo(() => characters.find((c) => c.id === selected) ?? null, [characters, selected]);
  const players = Object.values(room.players);
  const meName = room.players[uid]?.name ?? 'Moi';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="glass p-6">
        <p className="text-xs uppercase tracking-[0.3em] text-neon-cyan">Choix du secret</p>
        <h1 className="mt-2 font-display text-2xl font-bold">
          {hasSecret ? 'Secret verrouillé' : `${meName}, choisis ton personnage secret`}
        </h1>
        <p className="mt-2 text-sm text-ink-400">
          {hasSecret
            ? 'En attente des autres joueurs…'
            : 'Tes adversaires ne le verront pas. Clique sur un personnage puis valide.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {players.map((p) => (
            <span key={p.uid} className={`chip ${p.hasSecret ? 'border-emerald-400/40 text-emerald-300' : ''}`}>
              {p.uid === uid ? 'Toi' : p.name} : {p.hasSecret ? 'prêt' : 'en choix'}
            </span>
          ))}
        </div>
      </section>

      {!hasSecret && (
        <>
          <div className="board-grid" style={{ '--cols': deck.grid.cols } as CSSProperties}>
            {characters.map((c) => (
              <CharacterCard
                key={c.id}
                deckId={deck.id}
                character={c}
                selected={selected === c.id}
                onSelect={setSelected}
              />
            ))}
          </div>
          <div className="sticky bottom-4 glass flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-ink-300">
              {selectedChar ? (
                <>
                  Secret choisi : <span className="font-semibold text-ink-100">{selectedChar.name}</span>
                </>
              ) : (
                'Aucun personnage sélectionné.'
              )}
            </p>
            <NeonButton disabled={!selected} onClick={() => selected && onPick(selected)}>
              Valider mon secret
            </NeonButton>
          </div>
        </>
      )}

      {hasSecret && (
        <div className="glass p-8 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-neon-cyan border-t-transparent" />
          <p className="mt-4 text-ink-300">En attente des autres joueurs…</p>
        </div>
      )}
    </div>
  );
}

function OnlineBoard({
  room,
  deck,
  characters,
  uid,
  priv,
  onToggleMany,
  onAsk,
  onCancel,
  onAnswer,
  onGuess,
}: {
  room: OnlineRoom;
  deck: Deck;
  characters: Character[];
  uid: string;
  priv: PrivateState;
  onToggleMany: (targetUids: string[], id: string, eliminate: boolean) => void;
  onAsk: (q: GeneratedQuestion, targetUid?: string) => void;
  onCancel: () => void;
  onAnswer: (a: QuestionAnswer | 'joker') => void;
  onGuess: (targetUid: string, characterId: string) => void;
}) {
  const [mode, setMode] = useState<'eliminate' | 'guess'>('eliminate');
  const [guessId, setGuessId] = useState<string | null>(null);
  const [customQuestion, setCustomQuestion] = useState('');
  const [logFilterUid, setLogFilterUid] = useState<string>('all');

  const eliminatedSet = useMemo(() => new Set(room.eliminatedUids ?? []), [room.eliminatedUids]);
  const iAmEliminated = eliminatedSet.has(uid);

  const aliveOpponents = useMemo(
    () =>
      Object.values(room.players).filter((p) => p.uid !== uid && !eliminatedSet.has(p.uid)),
    [room.players, uid, eliminatedSet],
  );
  
  const [isSniperMode, setIsSniperMode] = useState(false);
  const mySniperTokens = room.players[uid]?.sniperTokens ?? 0;
  const mySilenceTokens = room.players[uid]?.silenceTokens ?? 0;
  const canUseSniper =
    !iAmEliminated &&
    room.maxPlayers > 2 &&
    mySniperTokens > 0 &&
    aliveOpponents.length > 1;

  const [targetUids, setTargetUids] = useState<string[]>([]);

  // Garde la sélection synchronisée avec les adversaires encore en vie
  useEffect(() => {
    const aliveIds = aliveOpponents.map((o) => o.uid);
    setTargetUids((prev) => {
      const valid = prev.filter((id) => aliveIds.includes(id));
      if (valid.length > 0) return valid;
      return aliveIds.length > 0 ? [aliveIds[0]] : [];
    });
  }, [aliveOpponents]);

  // Raccourcis clavier 1, 2, 3 (Shift+clic ou Shift+touche pour multi-sélection)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const index = Number(e.key) - 1;
      if (index >= 0 && index < aliveOpponents.length) {
        const clickedUid = aliveOpponents[index].uid;
        if (e.shiftKey) {
          toggleTargetSelection(clickedUid);
        } else {
          setTargetUids([clickedUid]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aliveOpponents]);

  function toggleTargetSelection(clickedUid: string) {
    setTargetUids((prev) => {
      if (prev.includes(clickedUid)) {
        // On garde au moins 1 grille sélectionnée
        return prev.length > 1 ? prev.filter((id) => id !== clickedUid) : prev;
      }
      return [...prev, clickedUid];
    });
  }

  const selectedOpponents = useMemo(
    () => aliveOpponents.filter((o) => targetUids.includes(o.uid)),
    [aliveOpponents, targetUids],
  );
  const isMultiSelect = selectedOpponents.length > 1;

  const activeTarget = selectedOpponents[0] ?? null;
  const sniperInvalid = isSniperMode && (isMultiSelect || !activeTarget);

  const isMyTurn = !iAmEliminated && room.turnUid === uid;
  const turnPlayerName = room.turnUid ? room.players[room.turnUid]?.name ?? 'Joueur' : '—';
  const myName = room.players[uid]?.name ?? 'Moi';
  const mySecret = priv.secret
    ? characters.find((c) => c.id === priv.secret) ?? deck.characters.find((c) => c.id === priv.secret)
    : null;

  const eliminatedForTarget = useMemo(() => {
    if (selectedOpponents.length === 0) return new Set<string>();
    const combined = new Set<string>();
    for (const opp of selectedOpponents) {
      for (const id of priv.eliminatedByTarget?.[opp.uid] ?? []) {
        combined.add(id);
      }
    }
    return combined;
  }, [priv.eliminatedByTarget, selectedOpponents]);

  const remaining = characters.length - eliminatedForTarget.size;
  const questions = useMemo(() => generateQuestions(deck), [deck]);
  const groups = useMemo(() => groupQuestions(deck, questions), [deck, questions]);

  const pending = room.pendingQuestion;
  const pendingIsMine = Boolean(pending && pending.askedByUid === uid);
  const pendingIsForMe = Boolean(
    pending &&
      !iAmEliminated &&
      pending.askedByUid !== uid &&
      pending.expectedUids.includes(uid) &&
      !pending.answers?.[uid],
  );
  const pendingAskerName = pending ? room.players[pending.askedByUid]?.name ?? 'Joueur' : '';
  const guessChar = characters.find((c) => c.id === guessId) ?? null;

  function submitQuestion(q: GeneratedQuestion) {
    const target = isSniperMode && activeTarget && !isMultiSelect ? activeTarget.uid : undefined;
    onAsk(q, target);
    if (target) setIsSniperMode(false);
  }

  function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    if (!customQuestion.trim() || !isMyTurn || pending || room.pendingGuess || sniperInvalid) return;
    submitQuestion(createCustomQuestion(customQuestion));
    setCustomQuestion('');
  }

  useEffect(() => {
    setMode('eliminate');
    setGuessId(null);
    setIsSniperMode(false);
  }, [room.turnUid]);

  function handleCard(id: string) {
    if (selectedOpponents.length === 0) return;

    if (mode === 'eliminate') {
      const isCurrentlyEliminatedInView = eliminatedForTarget.has(id);
      onToggleMany(
        selectedOpponents.map((o) => o.uid),
        id,
        !isCurrentlyEliminatedInView,
      );
      return;
    }

    // En mode devinette, on doit cibler un seul adversaire
    if (isMultiSelect || !activeTarget) return;
    if (!isMyTurn || room.pendingQuestion || room.pendingGuess) return;
    setGuessId(id);
  }

  const modeButtonClass = (value: 'eliminate' | 'guess') =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition ${
      mode === value ? 'bg-white/10 text-ink-100' : 'text-ink-400 hover:text-ink-100'
    }`;

  return (
    <>
      <div className="space-y-5">
        {iAmEliminated && (
          <div className="glass border border-rose-400/30 bg-rose-500/10 p-4 text-center text-sm text-rose-200">
            Tu as été éliminé ! Mode spectateur activé en attendant la fin de la partie.
          </div>
        )}

        <div className="glass flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3" aria-hidden>
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                  isMyTurn ? 'bg-neon-cyan' : 'bg-neon-pink'
                }`}
              />
              <span
                className={`relative inline-flex h-3 w-3 rounded-full ${
                  isMyTurn ? 'bg-neon-cyan' : 'bg-neon-pink'
                }`}
              />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-ink-400">
                {isMyTurn ? 'À ton tour' : `Tour de ${turnPlayerName}`}
              </p>
              <p className="font-display text-xl font-bold">{isMyTurn ? myName : turnPlayerName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
            <span className="chip">🎯 {remaining} candidats</span>
            {mySecret && (
              <span className="chip">
                🤫 Ton secret : <span className="ml-1 font-semibold text-ink-100">{mySecret.name}</span>
              </span>
            )}
          </div>

          {!iAmEliminated && (
            <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1" role="group" aria-label="Mode d'action">
              <button
                type="button"
                className={modeButtonClass('eliminate')}
                aria-pressed={mode === 'eliminate'}
                onClick={() => setMode('eliminate')}
              >
                Éliminer
              </button>
              <button
                type="button"
                className={modeButtonClass('guess')}
                aria-pressed={mode === 'guess'}
                onClick={() => setMode('guess')}
                disabled={!isMyTurn || isMultiSelect}
                title={isMultiSelect ? 'Sélectionne une seule grille pour deviner' : undefined}
              >
                Deviner
              </button>
            </div>
          )}
        </div>

        {/* Sélecteur de perspective (grille unique) */}
        {aliveOpponents.length > 0 && (
  <div className="flex flex-wrap items-center gap-2">
    <span className="text-xs font-semibold uppercase tracking-widest text-ink-400">
      Perspective :
    </span>
    {aliveOpponents.map((opp, idx) => {
      const count = characters.length - (priv.eliminatedByTarget?.[opp.uid] ?? []).length;
      const isSelected = targetUids.includes(opp.uid);
      const isHisTurn = room.turnUid === opp.uid;
      const waitingForAnswer = Boolean(
        pending && pending.expectedUids.includes(opp.uid) && !pending.answers?.[opp.uid],
      );
      const hasAnswered = Boolean(pending && pending.answers?.[opp.uid]);

      return (
        <button
          key={opp.uid}
          type="button"
          onClick={(e) => {
            if (e.shiftKey || e.ctrlKey || e.metaKey) {
              toggleTargetSelection(opp.uid);
            } else {
              setTargetUids([opp.uid]);
            }
          }}
          title={`Raccourci : touche ${idx + 1} (Shift+clic pour multi-sélection)`}
          className={`chip flex items-center gap-1.5 transition ${
            isSelected
              ? 'border-neon-cyan/70 bg-neon-cyan/20 text-ink-100'
              : 'hover:border-white/25'
          }`}
        >
          <span className="font-mono text-[10px] text-ink-400">{idx + 1}</span>
          <span>{opp.name}</span>
          <span className="text-ink-400">({count})</span>

          {isHisTurn && (
            <span className="h-1.5 w-1.5 rounded-full bg-neon-pink" title="C'est son tour" />
          )}
          {waitingForAnswer && (
            <span className="text-[10px] text-amber-300" title="En attente de sa réponse">
              …
            </span>
          )}
          {hasAnswered && (
            <span className="text-[10px] text-emerald-300" title="A répondu">
              ✓
            </span>
          )}
        </button>
      );
    })}

    {aliveOpponents.length > 1 && (
      <button
        type="button"
        onClick={() => setTargetUids(aliveOpponents.map((o) => o.uid))}
        className={`chip text-xs transition ${
          isMultiSelect && selectedOpponents.length === aliveOpponents.length
            ? 'border-neon-cyan/70 bg-neon-cyan/20 text-ink-100'
            : 'text-ink-400 hover:border-white/25 hover:text-ink-100'
        }`}
        title="Sélectionner tous les adversaires (ou Shift+Clic)"
      >
        Toutes
      </button>
    )}

    {/* Rappel des joueurs éliminés */}
    {Object.values(room.players)
      .filter((p) => p.uid !== uid && eliminatedSet.has(p.uid))
      .map((dead) => {
        const revealedId = room.revealedSecrets?.[dead.uid];
        const revealedName = revealedId
          ? (characters.find((c) => c.id === revealedId) ?? deck.characters.find((c) => c.id === revealedId))?.name
          : null;
        return (
          <span
            key={dead.uid}
            className="chip border-white/5 bg-white/[0.02] text-xs text-ink-500 line-through"
            title={revealedName ? `Éliminé (secret : ${revealedName})` : 'Éliminé'}
          >
            {dead.name}
            {revealedName ? ` · ${revealedName}` : ''}
          </span>
        );
      })}
  </div>
)}

        {room.pendingGuess && (
          <div className="glass border border-neon-pink/30 bg-neon-pink/10 p-4 text-sm text-ink-200">
            {room.pendingGuess.byUid === uid
              ? 'Ta tentative de devinette est en cours de vérification…'
              : `${room.players[room.pendingGuess.byUid]?.name ?? 'Un joueur'} tente de deviner le secret de ${room.players[room.pendingGuess.targetUid]?.name ?? 'un adversaire'}…`}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-label="Plateau de jeu">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-400">
              <p>
                {mode === 'guess' && isMyTurn && activeTarget && !isMultiSelect
                  ? `Clique le personnage secret de ${activeTarget.name} que tu veux deviner.`
                  : selectedOpponents.length > 1
                    ? `Vue combinée (${selectedOpponents.map((o) => o.name).join(' + ')}) — ${remaining} persos communs restants.`
                    : activeTarget
                      ? `Grille de ${activeTarget.name} — clique un personnage pour l'éliminer ou le rétablir.`
                      : 'Tous les adversaires ont été éliminés.'}
              </p>
            </div>
            <div className="board-grid" style={{ '--cols': deck.grid.cols } as CSSProperties}>
              {characters.map((character) => (
                <CharacterCard
                  key={character.id}
                  deckId={deck.id}
                  character={character}
                  eliminated={eliminatedForTarget.has(character.id)}
                  selected={mode === 'guess' && guessId === character.id}
                  disabled={
                    mode === 'guess' &&
                    (!isMyTurn || Boolean(pending) || Boolean(room.pendingGuess) || !activeTarget)
                  }
                  onSelect={handleCard}
                />
              ))}
            </div>
          </section>

          <aside className="space-y-4">
            <section className="glass p-4">
              <h2 className="font-display text-lg font-bold">Question commune</h2>
              {canUseSniper && isMyTurn && (
                <button
                  type="button"
                  onClick={() => setIsSniperMode((v) => !v)}
                  className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    isSniperMode
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-ink-300 hover:border-amber-400/40'
                  }`}
                >
                  {isSniperMode
                    ? activeTarget && !isMultiSelect
                      ? `🎯 Ciblée sur ${activeTarget.name} (annuler)`
                      : '🎯 Sélectionne un seul adversaire'
                    : `🎯 Question ciblée (${mySniperTokens} restant)`}
                </button>
              )}
              <p className="mt-1 text-xs leading-relaxed text-ink-400">
                {isMyTurn
                  ? isSniperMode
                    ? activeTarget && !isMultiSelect
                      ? `Seul ${activeTarget.name} verra et répondra à ta question.`
                      : 'Sélectionne un seul adversaire pour poser ta question ciblée.'
                    : 'Tous les joueurs encore en vie répondront à ta question.'
                  : `C'est au tour de ${turnPlayerName}.`}
              </p>
              <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  maxLength={140}
                  placeholder="Question libre…"
                  disabled={!isMyTurn || Boolean(pending) || Boolean(room.pendingGuess)}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-950/60 px-3 py-2 text-xs text-ink-100 outline-none transition focus:border-neon-cyan/60"
                />
                <NeonButton
                  type="submit"
                  variant="ghost"
                  className="px-3 py-1.5 text-xs"
                  disabled={
                    !isMyTurn ||
                    Boolean(pending) ||
                    Boolean(room.pendingGuess) ||
                    sniperInvalid ||
                    customQuestion.trim().length < 3
                  }
                >
                  Poser
                </NeonButton>
              </form>
              <div className="mt-4 space-y-4">
                {groups.map((group) => (
                  <div key={group.attribute}>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-ink-400">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.questions.map((question) => (
                        <button
                          key={question.id}
                          type="button"
                          title={question.text}
                          disabled={!isMyTurn || Boolean(pending) || Boolean(room.pendingGuess) || sniperInvalid}
                          onClick={() => submitQuestion(question)}
                          className="chip"
                        >
                          {group.questions.length > 1 ? String(question.value) : question.text}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">Journal</h2>
                <span className="chip">{room.log.length} Q/R</span>
              </div>

              {/* Onglets de filtre par joueur */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setLogFilterUid('all')}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    logFilterUid === 'all'
                      ? 'bg-neon-cyan/20 text-neon-cyan'
                      : 'bg-white/5 text-ink-400 hover:text-ink-100'
                  }`}
                >
                  Tous
                </button>
                {Object.values(room.players)
                  .filter((p) => p.uid !== uid)
                  .map((p) => (
                    <button
                      key={p.uid}
                      type="button"
                      onClick={() => setLogFilterUid(p.uid)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        logFilterUid === p.uid
                          ? 'bg-neon-cyan/20 text-neon-cyan'
                          : 'bg-white/5 text-ink-400 hover:text-ink-100'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
              </div>

              {(() => {
                const filteredLog = room.log
                  .slice()
                  .reverse()
                  .filter((entry) =>
                    logFilterUid === 'all'
                      ? true
                      : entry.answers && logFilterUid in entry.answers,
                  )
                  .slice(0, 8);

                if (filteredLog.length === 0) {
                  return (
                    <p className="mt-3 text-sm text-ink-400">
                      {logFilterUid === 'all'
                        ? "Aucune question posée pour l'instant."
                        : 'Aucune réponse enregistrée pour ce joueur.'}
                    </p>
                  );
                }

                return (
                  <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                    {filteredLog.map((entry) => {
                      const isHiddenPrivate = Boolean(
                        entry.isPrivate && uid !== entry.askedByUid && uid !== entry.targetUid,
                      );
                      const targetName = entry.targetUid ? room.players[entry.targetUid]?.name ?? 'un joueur' : '';
                      const author = room.players[entry.askedByUid]?.name ?? 'Joueur';
                      const entries = Object.entries(entry.answers ?? {}).filter(([pid]) =>
                        logFilterUid === 'all' ? true : pid === logFilterUid,
                      );
                      return (
                        <li key={entry.id} className="rounded-xl border border-white/5 bg-white/5 p-2.5 text-xs">
  <span className="text-ink-400">
    {author}
    {entry.isPrivate ? (
      <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[10px] text-amber-300">
        🎯 Ciblée → {targetName}
      </span>
    ) : null}
  </span>
  {isHiddenPrivate ? (
    <p className="mt-1 italic text-ink-400">Question et réponse privées 🔒</p>
  ) : (
    <>
      <p className="mt-1 leading-relaxed text-ink-100">{entry.text}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {entries.map(([pid, ans]) => (
          <span
          key={pid}
          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
            ans === 'yes'
              ? 'bg-emerald-500/20 text-emerald-300'
              : ans === 'no'
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-violet-500/20 text-violet-300'
          }`}
        >
          {room.players[pid]?.name ?? 'Joueur'} :{' '}
          {ans === 'yes' ? 'Oui' : ans === 'no' ? 'Non' : '🤐 Silence'}
        </span>
        ))}
      </div>
    </>
  )}
</li>
                      );
                    })}
                  </ul>
                );
              })()}
            </section>

            <RoomChat code={room.code} uid={uid} myName={myName} />
          </aside>
        </div>
      </div>

      <Modal open={pendingIsForMe} labelledBy="question-title" onClose={() => {}}>
        {pending && pendingIsForMe && (
          <div>
            <p className="text-xs uppercase tracking-widest text-ink-400">
            {pending.isPrivate
              ? `🎯 Question ciblée de ${pendingAskerName}`
              : `Question commune de ${pendingAskerName}`}
            </p>
            <h2 id="question-title" className="mt-2 font-display text-2xl font-bold">
              {pending.text}
            </h2>
            {mySecret && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                <img
                  src={deckAssetUrl(deck.id, mySecret.image)}
                  alt={mySecret.name}
                  className="h-16 w-16 shrink-0 rounded-xl bg-night-900/60 object-contain p-1.5"
                />
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-widest text-ink-400">
                    Ton personnage secret
                  </p>
                  <p className="truncate font-display text-lg font-bold text-ink-100">
                    {mySecret.name}
                  </p>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-ink-400">Réponds honnêtement :</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <NeonButton variant="success" onClick={() => onAnswer('yes')}>
                Oui
              </NeonButton>
              <NeonButton variant="danger" onClick={() => onAnswer('no')}>
                Non
              </NeonButton>
            </div>
            {room.maxPlayers > 2 && mySilenceTokens > 0 && (
              <button
                type="button"
                onClick={() => onAnswer('joker')}
                className="mt-3 w-full rounded-xl border border-violet-400/50 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
              >
                🤐 Utiliser mon Joker Silence ({mySilenceTokens} restant)
              </button>
            )}
            
          </div>
        )}
      </Modal>

      <Modal open={pendingIsMine} labelledBy="waiting-title" onClose={() => onCancel()}>
        {pending && pendingIsMine && (
          <div>
            <p className="text-xs uppercase tracking-widest text-ink-400">
              {pending.isPrivate ? '🎯 Ta question ciblée' : 'Ta question commune'}
            </p>
            <h2 id="waiting-title" className="mt-2 font-display text-2xl font-bold">
              {pending.text}
            </h2>
            <p className="mt-3 text-sm text-ink-400">
              Réponses reçues : {Object.keys(pending.answers ?? {}).length} /{' '}
              {pending.expectedUids.length}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {pending.expectedUids.map((eid) => {
                const answered = Boolean(pending.answers?.[eid]);
                return (
                  <span
                    key={eid}
                    className={`chip ${answered ? 'border-emerald-400/40 text-emerald-300' : ''}`}
                  >
                    {room.players[eid]?.name ?? 'Joueur'} : {answered ? 'Répondu' : 'En attente…'}
                  </span>
                );
              })}
            </div>
            <div className="mt-6">
              <NeonButton variant="ghost" onClick={() => onCancel()} className="w-full">
                Annuler la question
              </NeonButton>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(guessChar && activeTarget)} labelledBy="guess-title" onClose={() => setGuessId(null)}>
        {guessChar && activeTarget && (
          <div>
            <p className="text-xs uppercase tracking-widest text-ink-400">Devinette Battle Royale</p>
            <h2 id="guess-title" className="mt-2 font-display text-2xl font-bold">
              Le secret de {activeTarget.name} est-il{' '}
              <span className="text-gradient">{guessChar.name}</span> ?
            </h2>
            <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-200">
              Si tu as juste, {activeTarget.name} est éliminé. Si tu te trompes, tu es éliminé !
            </p>
            <div className="mt-6 flex gap-3">
              <NeonButton
                className="flex-1"
                onClick={() => {
                  onGuess(activeTarget.uid, guessChar.id);
                  setGuessId(null);
                }}
              >
                Oui, je devine
              </NeonButton>
              <NeonButton variant="ghost" onClick={() => setGuessId(null)}>
                Annuler
              </NeonButton>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function OnlineResult({
  room,
  deck,
  characters,
  uid,
  onRematch,
}: {
  room: OnlineRoom;
  deck: Deck;
  characters: Character[];
  uid: string;
  onRematch: () => void;
}) {
  const meWon = room.winnerUid === uid;
  const winnerName = room.winnerUid ? room.players[room.winnerUid]?.name ?? 'Joueur' : '—';
  const myAskedRematch = Boolean(room.rematchVotes?.[uid]);
  const votesCount = Object.values(room.rematchVotes ?? {}).filter(Boolean).length;
  const totalPlayers = Object.keys(room.players).length;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="glass relative overflow-hidden p-6 text-center sm:p-10">
        <div
          className={`absolute left-1/2 top-0 h-56 w-56 -translate-x-1/2 rounded-full blur-3xl ${
            meWon ? 'bg-neon-cyan/25' : 'bg-rose-500/20'
          }`}
          aria-hidden
        />
        <div className="relative">
          <p className="text-xs uppercase tracking-[0.3em] text-ink-400">Partie terminée</p>
          <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            {meWon ? '🏆 ' : '💥 '}
            <span className="text-gradient">{meWon ? 'Tu as gagné !' : `${winnerName} gagne`}</span>
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {room.finishReason === 'correct-guess'
              ? 'Le dernier adversaire a été démasqué.'
              : 'Mauvaise devinette : le dernier survivant l’emporte.'}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {Object.keys(room.players).map((playerId) => {
              const secretId = room.revealedSecrets?.[playerId];
              const char =
                characters.find((c) => c.id === secretId) ??
                deck.characters.find((c) => c.id === secretId);
              const playerName = room.players[playerId]?.name ?? 'Joueur';
              const isWinner = room.winnerUid === playerId;
              return (
                <div
                  key={playerId}
                  className={`rounded-2xl border p-4 ${
                    isWinner ? 'border-neon-cyan/40 bg-neon-cyan/10' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <p className="text-xs uppercase tracking-widest text-ink-400">{playerName}</p>
                  {char ? (
                    <>
                      <img
                        src={deckAssetUrl(deck.id, char.image)}
                        alt={char.name}
                        className="mx-auto mt-3 h-24 w-24 rounded-2xl bg-night-900/60 object-contain p-2"
                      />
                      <p className="mt-2 font-display text-sm font-bold">{char.name}</p>
                    </>
                  ) : (
                    <p className="mt-6 text-xs text-ink-400">Secret masqué…</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-400">
            <span className="chip">{room.log.length} question(s) posée(s)</span>
            <span className="chip">Salon {room.code}</span>
            <span className="chip">{deck.name}</span>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <NeonButton onClick={onRematch} disabled={myAskedRematch}>
              {myAskedRematch ? `En attente (${votesCount}/${totalPlayers})…` : 'Revanche'}
            </NeonButton>
            <Link to="/" className="btn btn-ghost">
              Retour aux decks
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function RoomChat({ code, uid, myName }: { code: string; uid: string; myName: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  useEffect(() => subscribeChat(code, setMessages), [code]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendChatMessage(code, uid, myName, text);
  }

  return (
    <section className="glass p-4">
      <h2 className="font-display text-lg font-bold">Chat</h2>
      <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1 text-xs">
        {messages.length === 0 ? (
          <p className="text-ink-400">Aucun message.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="rounded-xl bg-white/5 px-3 py-2">
              <span className="font-semibold text-neon-cyan">{m.name} : </span>
              <span className="text-ink-100">{m.text}</span>
            </div>
          ))
        )}
      </div>
      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          placeholder="Message…"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-950/60 px-3 py-2 text-xs text-ink-100 outline-none focus:border-neon-cyan/60"
        />
        <NeonButton type="submit" variant="ghost" className="px-3 py-1.5 text-xs" disabled={!draft.trim()}>
          Envoyer
        </NeonButton>
      </form>
    </section>
  );
}