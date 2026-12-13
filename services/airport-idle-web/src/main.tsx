import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GameStore } from './state/store';
import './styles.css';

const store = new GameStore();
declare global { interface Window { __game: GameStore } }
window.__game = store; // handy for debugging and automated checks
createRoot(document.getElementById('root')!).render(<StrictMode><App store={store} /></StrictMode>);
