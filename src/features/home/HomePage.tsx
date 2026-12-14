import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { decks } from '../../decks';
import { DeckCard } from '../../components/DeckCard';
import { SiteHeader } from '../../components/SiteHeader';
import { deckAssetUrl } from '../../lib/assets';
import { useCurrentUser } from '../../lib/authStore';

import { deleteInvite, isFriendsAvailable, respondToInvite, subscribeInvites, type GameInvite } from '../../lib/friends';

const steps = [
  {
    number: '01',
    title: 'Choisis un deck',
    description:
      'Parcours le catalogue et sélectionne un univers : créatures, personnages, animaux… Chaque deck a sa propre grille.',
  },
  {
    number: '02',
    title: 'Garde ton secret',
    description:
      "Chaque joueur choisit un personnage en cachette. L'écran de confidentialité masque le plateau entre les deux sélections.",
  },
  {
    number: '03',
    title: 'Pose les bonnes questions',
    description:
      'Questions Oui/Non (prédéfinies ou libres), élimination manuelle des candidats, puis une réponse finale. Une mauvaise réponse coûte la partie.',
  },
];

export default function HomePage() {
  const firstDeck = decks[0];
  const totalCharacters = decks.reduce((sum, deck) => sum + deck.characters.length, 0);
  const showcaseCharacters = useMemo(() => {
    const all = decks.flatMap((deck) =>
      deck.characters.map((character) => ({
        deckId: deck.id,
        character,
      })),
    );
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all.slice(0, 4);
  }, []);
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState('');
  const user = useCurrentUser();
  const [invites, setInvites] = useState<GameInvite[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<string>('all');

  const themes = Array.from(new Set(decks.map((d) => d.theme)));
  const filteredDecks = decks.filter((deck) => {
    const matchesTheme = selectedTheme === 'all' || deck.theme === selectedTheme;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || deck.name.toLowerCase().includes(q) || deck.description.toLowerCase().includes(q);
    return matchesTheme && matchesSearch;
  });

  useEffect(() => {
    if (!user || !isFriendsAvailable()) {
      setInvites([]);
      return;
    }
    return subscribeInvites((list) => setInvites(list.filter((i) => i.status === 'pending')));
  }, [user]);

  function handleJoin(e: FormEvent) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length >= 4) navigate(`/online/${code}`);
  }

  async function handleAcceptInvite(invite: GameInvite) {
    await deleteInvite(invite.id);
    navigate(`/online/${invite.roomCode}`);
  }

  async function handleDeclineInvite(invite: GameInvite) {
    await respondToInvite(invite.id, 'declined');
    await deleteInvite(invite.id);
  }

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24">
          <div>
            <span className="chip border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan">
              ✦ Jouable en local & en ligne
            </span>
            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.05] sm:text-5xl lg:text-6xl">
              Devine qui se cache derrière le <span className="text-gradient">plateau</span>.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-400 sm:text-lg">
              Le Qui est-ce ? nouvelle génération. Choisis un deck thématique, pose les bonnes
              questions et démasque le personnage secret de ton adversaire.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {firstDeck && (
                <Link to={`/local/${firstDeck.id}`} className="btn btn-primary">
                  Jouer en local
                </Link>
              )}
              {firstDeck && (
                <Link to={`/online/new/${firstDeck.id}`} className="btn btn-ghost">
                  Créer une partie en ligne
                </Link>
              )}
              <Link to="/regles" className="btn btn-ghost">
                Comment jouer
              </Link>
            </div>
            <form onSubmit={handleJoin} className="mt-5 flex max-w-md flex-wrap gap-2">
              <label className="sr-only" htmlFor="join-code">Code de salon</label>
              <input
                id="join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Code salon (ex: ABC12)"
                maxLength={8}
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-950/60 px-4 py-3 text-sm text-ink-100 outline-none transition focus:border-neon-cyan/60"
              />
              <button type="submit" className="btn btn-subtle whitespace-nowrap" disabled={joinCode.trim().length < 4}>
                Rejoindre
              </button>
            </form>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                { label: 'Decks', value: String(decks.length) },
                { label: 'Personnages', value: String(totalCharacters) },
                { label: 'Compte requis', value: '0' },
              ].map((stat) => (
                <div key={stat.label} className="glass px-4 py-3">
                  <dt className="text-[11px] uppercase tracking-widest text-ink-400">{stat.label}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {showcaseCharacters.length > 0 && (
            <div className="relative pb-6">
              <div
                className="absolute inset-10 rounded-full bg-neon-violet/25 blur-3xl"
                aria-hidden
              />
              <div className="relative grid grid-cols-2 gap-4">
                {showcaseCharacters.map(({ deckId, character }, index) => (
                  <motion.div
                    key={`${deckId}-${character.id}`}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 * index, duration: 0.5, ease: 'easeOut' }}
                  >
                    <div className="glass overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-neon-cyan/40">
                      <div className="aspect-square w-full bg-night-900/50 p-2">
                        <img
                          src={deckAssetUrl(deckId, character.image)}
                          alt={character.name}
                          className="h-full w-full object-contain"
                          loading={index < 2 ? 'eager' : 'lazy'}
                        />
                      </div>
                      <p className="truncate px-3 py-2 text-sm font-semibold">{character.name}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
              <div className="glass absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs text-ink-300 shadow-xl shadow-black/40">
                <span className="h-2 w-2 animate-pulse rounded-full bg-neon-lime" />
                {totalCharacters} personnages prêts à jouer
              </div>
            </div>
          )}
        </section>

        {invites.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
            <div className="glass p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">Invitations</p>
                  <h2 className="mt-2 font-display text-2xl font-bold">On t'invite à jouer</h2>
                </div>
                <span className="chip">{invites.length}</span>
              </div>
              <ul className="mt-4 space-y-2">
                {invites.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{inv.fromPseudo} <span className="font-normal text-ink-400">t'invite à jouer</span></p>
                      <p className="text-xs text-ink-400">Deck : {inv.deckName} · Salon <span className="font-mono text-ink-200">{inv.roomCode}</span></p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" className="btn btn-primary px-3 py-2 text-sm" onClick={() => void handleAcceptInvite(inv)}>Rejoindre</button>
                      <button type="button" className="btn btn-subtle px-3 py-2 text-sm" onClick={() => void handleDeclineInvite(inv)}>Refuser</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section id="decks" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">
                Catalogue
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold">Choisis ton terrain de jeu</h2>
            </div>
            <p className="max-w-sm text-sm text-ink-400">
              Chaque deck définit ses personnages, sa grille et ses questions. De nouveaux decks
              sont ajoutés régulièrement par le créateur.
            </p>
          </div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTheme('all')}
                className={`chip ${selectedTheme === 'all' ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
              >
                Tous ({decks.length})
              </button>
              {themes.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  onClick={() => setSelectedTheme(theme)}
                  className={`chip capitalize ${selectedTheme === theme ? 'border-neon-cyan/60 bg-neon-cyan/15 text-ink-100' : ''}`}
                >
                  {theme}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un deck…"
              className="w-full rounded-xl border border-white/10 bg-night-950/60 px-4 py-2 text-sm text-ink-100 outline-none transition focus:border-neon-cyan/60 sm:w-64"
            />
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {filteredDecks.map((deck) => (
              <DeckCard key={deck.id} deck={deck} />
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="glass overflow-hidden p-6 sm:p-10">
            <div className="grid gap-8 md:grid-cols-3">
              {steps.map((step) => (
                <div key={step.number}>
                  <span className="font-display text-3xl font-bold text-gradient">{step.number}</span>
                  <h3 className="mt-3 font-display text-lg font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-400">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl border border-neon-violet/20 bg-gradient-to-r from-neon-violet/15 via-night-900/40 to-neon-cyan/10 p-8 sm:p-12">
            <div
              className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-neon-cyan/15 blur-3xl"
              aria-hidden
            />
            <div className="relative max-w-2xl">
              <span className="chip border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan">Mode en ligne</span>
              <h2 className="mt-4 font-display text-3xl font-bold">Joue à distance avec un code</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-400 sm:text-base">
                Crée un salon privé, partage le code à ton adversaire, puis jouez en temps réel.
                Le mode en ligne utilise Firebase (voir la configuration du projet).
              </p>
              <form onSubmit={handleJoin} className="mt-6 flex max-w-md flex-wrap gap-2">
                <label className="sr-only" htmlFor="join-code-bottom">Code de salon</label>
                <input
                  id="join-code-bottom"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Code salon (ex: ABC12)"
                  maxLength={8}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-950/60 px-4 py-3 text-sm text-ink-100 outline-none transition focus:border-neon-cyan/60"
                />
                <button type="submit" className="btn btn-primary whitespace-nowrap" disabled={joinCode.trim().length < 4}>
                  Rejoindre
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-ink-400 sm:flex-row sm:px-6">
          <p>
            <span className="font-display font-semibold text-ink-300">QuiEstCe</span> · jeu de
            devinettes multijoueur
          </p>
          <p>Decks gérés par le créateur · aucune donnée personnelle collectée</p>
        </div>
      </footer>
    </>
  );
}
