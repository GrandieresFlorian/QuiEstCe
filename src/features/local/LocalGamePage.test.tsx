import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import LocalGamePage from './LocalGamePage';

function renderGame() {
  return render(
    <MemoryRouter initialEntries={['/local/demo-creatures']}>
      <Routes>
        <Route path="/local/:deckId" element={<LocalGamePage />} />
        <Route path="/" element={<p>Accueil</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('parcours de partie locale', () => {
  afterEach(() => {
    cleanup();
  });
  it("permet de changer de deck avant de démarrer", async () => {
    renderGame();

    expect(await screen.findByText('Choisis ton deck')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pokémon — Kanto/i }));
    expect(await screen.findByRole('heading', { name: 'Pokémon — Kanto (151)' })).toBeInTheDocument();
  });
  it('joue une partie complète jusqu’à la victoire', async () => {
    renderGame();

    fireEvent.change(screen.getByLabelText('Joueur 1'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Joueur 2'), { target: { value: 'Bo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Commencer la partie' }));

    // Ana choisit son secret.
    fireEvent.click(await screen.findByRole('button', { name: 'Flamillon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Valider mon secret' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Je suis Bo' }));

    // Bo choisit son secret.
    fireEvent.click(await screen.findByRole('button', { name: 'Ondine' }));
    fireEvent.click(screen.getByRole('button', { name: 'Valider mon secret' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Je suis Ana' }));

    expect(await screen.findByText('Au tour de')).toBeInTheDocument();

    // Ana demande si le personnage est de type Eau, Bo répond Oui.
    fireEvent.click(screen.getByRole('button', { name: 'Eau' }));
    expect(await screen.findByText('Question de Ana')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Oui' }));

    // Le tour est passé à Bo, qui affronte donc le secret d'Ana.
    expect(await screen.findByText(/Adversaire : Ana/)).toBeInTheDocument();

    // Bo devine le secret d'Ana : Flamillon.
    fireEvent.click(screen.getByRole('button', { name: 'Deviner' }));
    fireEvent.click(screen.getByRole('button', { name: 'Flamillon' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Oui, je devine' }));

    expect(await screen.findByRole('heading', { name: /gagne !/ })).toBeInTheDocument();
  });

  it('affiche un message si le deck n’existe pas', async () => {
    render(
      <MemoryRouter initialEntries={['/local/deck-inconnu']}>
        <Routes>
          <Route path="/local/:deckId" element={<LocalGamePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Deck introuvable')).toBeInTheDocument();
  });
});
