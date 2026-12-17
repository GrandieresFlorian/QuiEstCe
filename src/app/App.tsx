import { Route, Routes } from 'react-router-dom';
import AccountPage from '../features/account/AccountPage';
import CataloguePage from '../features/catalogue/CataloguePage';
import HomePage from '../features/home/HomePage';
import LocalGamePage from '../features/local/LocalGamePage';
import CreateOnlinePage from '../features/online/CreateOnlinePage';
import OnlineRoomPage from '../features/online/OnlineRoomPage';
import RulesPage from '../features/rules/RulesPage';
import MyDecksPage from '../features/customDecks/MyDecksPage';

export default function App() {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-neon-violet/20 blur-[130px]" />
        <div className="absolute -right-40 top-24 h-[30rem] w-[30rem] rounded-full bg-neon-cyan/15 blur-[130px]" />
        <div className="absolute -bottom-48 left-1/3 h-[32rem] w-[32rem] rounded-full bg-neon-pink/10 blur-[130px]" />
        <div className="app-grid absolute inset-0" />
      </div>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/mes-decks" element={<MyDecksPage />} />
        <Route path="/catalogue" element={<CataloguePage />} />
        <Route path="/local/:deckId" element={<LocalGamePage />} />
        <Route path="/online/new/:deckId" element={<CreateOnlinePage />} />
        <Route path="/online/:code" element={<OnlineRoomPage />} />
        <Route path="/regles" element={<RulesPage />} />
        <Route path="/compte" element={<AccountPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </div>
  );
}