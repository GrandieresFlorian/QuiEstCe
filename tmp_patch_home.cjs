const fs = require('fs');
const p = 'src/features/home/HomePage.tsx';
let s = fs.readFileSync(p, 'utf8');
const marker = "        </section>\n\n        <section id=\"decks\"";
if (!s.includes(marker)) { console.log('NO'); process.exit(1); }
const block = `        </section>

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

        <section id="decks"`;
s = s.replace(marker, block);
fs.writeFileSync(p, s);
console.log('ok');
