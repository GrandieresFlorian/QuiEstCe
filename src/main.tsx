import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './app/App';
import { initAuth } from './lib/authStore';
import './styles/index.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error("Élément #root introuvable dans index.html");
}

void initAuth();

createRoot(container).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
