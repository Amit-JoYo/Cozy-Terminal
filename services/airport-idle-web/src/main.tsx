import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GameStore } from './state/store';
import { installDiagnostics } from './state/diagnostics';
import '@fontsource/noto-sans-hebrew/hebrew-400.css';
import '@fontsource/noto-sans-hebrew/hebrew-700.css';
import '@fontsource/noto-sans-hebrew/hebrew-800.css';
import './styles.css';

installDiagnostics();
const store = new GameStore();
declare global { interface Window { __game: GameStore } }
window.__game = store; // handy for debugging and automated checks
createRoot(document.getElementById('root')!).render(<StrictMode><App store={store} /></StrictMode>);
