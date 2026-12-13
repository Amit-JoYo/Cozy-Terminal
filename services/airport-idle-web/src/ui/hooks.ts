import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { GameStore } from '../state/store';
import type { GameScene } from '../game/scene';

export const StoreCtx = createContext<GameStore>(null as unknown as GameStore);
export const sceneRef: { current: GameScene | null } = { current: null };

/** Re-renders the component whenever the game store publishes (about four times a second). */
export function useStore(): GameStore {
  const s = useContext(StoreCtx);
  useSyncExternalStore(s.subscribe, s.getVersion);
  return s;
}
export function useIsMobile(): boolean {
  const q = '(max-width: 860px)', [m, set] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q), f = () => set(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  return m;
}
