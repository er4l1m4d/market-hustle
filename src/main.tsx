import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { createGameStore } from './store/gameStore';
import './index.css';

const store = createGameStore();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
