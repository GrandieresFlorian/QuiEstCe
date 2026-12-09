import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

interface SettingsState {
  player1Name: string;
  player2Name: string;
  saveNames: (player1Name: string, player2Name: string) => void;
}

const memoryStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

/**
 * `window.localStorage` plutôt que le global `localStorage` : certains
 * environnements (SSR, tests, navigation privée stricte) n'en exposent pas.
 */
function getStorage(): StateStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Accès refusé (navigation privée) : on retombe sur la mémoire.
  }
  return memoryStorage;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      player1Name: 'Joueur 1',
      player2Name: 'Joueur 2',
      saveNames: (player1Name, player2Name) => set({ player1Name, player2Name }),
    }),
    {
      name: 'quiestce-settings',
      storage: createJSONStorage(getStorage),
    },
  ),
);
