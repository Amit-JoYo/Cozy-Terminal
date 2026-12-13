import { Suspense, lazy, useEffect } from 'react';
import { FluentProvider } from '@fluentui/react-components';
import type { GameStore, PanelName } from './state/store';

import { BuildPanel } from './ui/BuildPanel';
import { GoalsPanel } from './ui/GoalsPanel';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Header } from './ui/Header';
import { SettingsPanel } from './ui/SettingsPanel';

import { StatsPanel } from './ui/StatsPanel';
import { StatusPanel } from './ui/StatusPanel';
import { Icon } from './ui/icons';
import { StoreCtx, useIsMobile, useStore } from './ui/hooks';
import { t } from './i18n';
import { theme } from './ui/theme';

const NAV: [PanelName, string, string][] = [['status', 'Airport', 'map'], ['build', 'Build', 'build'], ['goals', 'Goals', 'goals'], ['stats', 'Stats', 'chart'], ['settings', 'Settings', 'gear']];

// Phaser (about 1.2 MB) and the world map load after the interface, so the first screen appears quickly.
const Stage = lazy(() => import('./ui/Stage').then(m => ({ default: m.Stage })));
const WorldMap = lazy(() => import('./ui/WorldMap').then(m => ({ default: m.WorldMap })));
const Loading = ({ text }: { text: string }) => <div className="loading" role="status"><span className="spin" />{text}</div>;

function PanelContent({ name }: { name: PanelName }) {
  return name === 'status' ? <StatusPanel /> : name === 'build' ? <BuildPanel /> : name === 'goals' ? <GoalsPanel /> : name === 'stats' ? <StatsPanel /> : <SettingsPanel />;
}

function Shell() {
  const store = useStore(), mobile = useIsMobile();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); store.setPaused(!store.paused); }
      if (e.key === '1') store.setSpeed(1); if (e.key === '2') store.setSpeed(2); if (e.key === '3') store.setSpeed(4);
    };
    const vis = () => store.onVisibility(document.hidden), hide = () => store.persist();
    const wake = () => { if (!store.audio.started) { store.audio.start(); store.publish(); } };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    addEventListener('keydown', key); document.addEventListener('visibilitychange', vis); addEventListener('pagehide', hide);
    return () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', hide); };
  }, [store]);
  const nav = (
    <nav className="nav" aria-label={t('Game menu')}>
      {NAV.map(([id, label, icon]) => (
        <button key={id} className={`navbtn ${store.panel === id && (!mobile || store.sheetOpen) ? 'on' : ''}`}
          onClick={() => mobile && store.panel === id && store.sheetOpen ? store.closeSheet() : store.setPanel(id)} aria-pressed={store.panel === id}>
          <Icon n={icon} size={22} /><span>{t(label)}</span>{id === 'goals' && store.claimable() > 0 && <i className="dot" aria-label={t('Rewards to claim')} />}
        </button>
      ))}
      <button className={`navbtn ${store.worldOpen ? 'on' : ''}`} onClick={() => store.openWorld(!store.worldOpen)} aria-pressed={store.worldOpen}>
        <Icon n="globe" size={22} /><span>{t('World')}</span>
      </button>
    </nav>
  );
  return (
    <div className={`app ${mobile ? 'mobile' : 'desktop'} ${mobile && store.sheetOpen ? 'sheeted' : ''}`}>
      <Header />
      <main>
        <ErrorBoundary label="airport view"><Suspense fallback={<div className="stage"><Loading text={t('Loading the airport...')} /></div>}><Stage /></Suspense></ErrorBoundary>
        {!mobile && <aside className="side">{nav}<div className="scroll"><PanelContent name={store.panel} /></div></aside>}
        {mobile && store.sheetOpen && (
          <section className="sheet"           aria-label={t(NAV.find(n => n[0] === store.panel)![1])}>
                      <div className="sheethead"><b>{t(NAV.find(n => n[0] === store.panel)![1])}</b><button className="x" aria-label={t('Close')} onClick={() => store.closeSheet()}><Icon n="close" size={20} /></button></div>
            <div className="scroll"><PanelContent name={store.panel} /></div>
          </section>
        )}
        {store.worldOpen && <ErrorBoundary label="world map"><Suspense fallback={<div className="worldmap"><Loading text={t('Opening the world map...')} /></div>}><WorldMap /></Suspense></ErrorBoundary>}
      </main>
      {mobile && nav}
    </div>
  );
}

export function App({ store }: { store: GameStore }) {
  return <ErrorBoundary><FluentProvider theme={theme} className="fluent-root"><StoreCtx.Provider value={store}><Shell /></StoreCtx.Provider></FluentProvider></ErrorBoundary>;
}
