import { Link } from 'react-router-dom';
import { SiteHeader } from '../../components/SiteHeader';
import { decks } from '../../decks';

const sections = [
  {
    title: 'Le but',
    paragraphs: [
      "Chaque joueur possède le même plateau de personnages. L'un d'eux est ton personnage secret, choisi au début de la partie. Ton objectif : deviner le personnage secret de ton adversaire avant qu'il ne devine le tien.",
    ],
  },
  {
    title: 'Le déroulement',
    bullets: [
      'Chaque joueur choisit un personnage secret, à l’abri des regards.',
      'À tour de rôle, le joueur actif pose une question fermée (réponse Oui ou Non).',
      'L’adversaire répond honnêtement par Oui ou Non.',
      'Le joueur actif élimine ensuite les personnages qui ne peuvent plus être le secret.',
      'Le tour passe à l’adversaire. Une question par tour.',
    ],
  },
  {
    title: 'Les questions',
    paragraphs: [
      "Le jeu propose des questions prédéfinies générées depuis les attributs du deck (élément, chapeau, ailes, cornes…). Quand la réponse est Oui, tous les personnages qui ne correspondent pas sont automatiquement éliminés, et inversement. Tu peux aussi rétablir un personnage éliminé par erreur d'un simple clic.",
    ],
  },
  {
    title: 'Deviner le secret',
    paragraphs: [
      "À tout moment pendant ton tour, tu peux utiliser le mode « Deviner » et cliquer sur le personnage que tu penses être le secret adverse.",
    ],
    bullets: [
      'Bonne réponse : tu remportes immédiatement la partie.',
      'Mauvaise réponse : tu perds immédiatement la partie.',
    ],
  },
  {
    title: 'En mode local',
    paragraphs: [
      "Les deux joueurs partagent le même écran. Un écran de confidentialité masque le plateau pendant que chacun choisit son personnage secret. Ensuite, le plateau affiché est celui du joueur dont c'est le tour : les déductions de chaque joueur restent séparées.",
    ],
  },
  {
    title: 'Et en ligne ?',
    paragraphs: [
      "Crée un salon privé depuis n'importe quel deck et partage le code à 5 caractères avec ton adversaire (ou invite directement un ami depuis ton profil). Les plateaux, questions et réponses sont synchronisés en temps réel.",
    ],
  },
];

export default function RulesPage() {
  const deck = decks[0];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neon-cyan">Règles</p>
        <h1 className="mt-3 font-display text-4xl font-bold">Comment jouer</h1>
        <p className="mt-3 text-ink-400">
          Une partie oppose deux joueurs autour du même plateau. Simple à apprendre, tendu à
          jouer.
        </p>

        <div className="mt-10 space-y-4">
          {sections.map((section) => (
            <section key={section.title} className="glass p-6">
              <h2 className="font-display text-xl font-bold">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-sm leading-relaxed text-ink-300">
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-300">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-neon-cyan" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          {deck && (
            <Link to={`/local/${deck.id}`} className="btn btn-primary">
              Lancer une partie locale
            </Link>
          )}
          <Link to="/" className="btn btn-ghost">
            Retour aux decks
          </Link>
        </div>
      </main>
    </>
  );
}
