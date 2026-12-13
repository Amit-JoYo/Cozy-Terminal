import type { SaveData } from '../sim/types';

export interface Achievement { id: string; name: string; desc: string; reward: number; test: (s: SaveData) => boolean }
const ap = (s: SaveData, id: string) => s.airports[id];
const built = (s: SaveData) => Object.values(s.airports).reduce((a, x) => a + Object.values(x.up).reduce((b, n) => b + n, 0), 0);

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first100', name: 'Open for business', desc: 'Serve 100 passengers', reward: 100, test: s => s.lifePax >= 100 },
  { id: 'first1k', name: 'Busy terminal', desc: 'Serve 1,000 passengers', reward: 1500, test: s => s.lifePax >= 1000 },
  { id: 'first10k', name: 'Crowd pleaser', desc: 'Serve 10,000 passengers', reward: 25000, test: s => s.lifePax >= 10000 },
  { id: 'builder', name: 'Builder', desc: 'Buy 25 upgrades in total', reward: 600, test: s => built(s) >= 25 },
  { id: 'tycoon', name: 'Tycoon', desc: 'Buy 100 upgrades in total', reward: 20000, test: s => built(s) >= 100 },
  { id: 'rich', name: 'Cash flow', desc: 'Earn 100,000 coins in total', reward: 5000, test: s => s.lifeCoins >= 100000 },
  { id: 'second', name: 'Going global', desc: 'Unlock a second airport', reward: 8000, test: s => ap(s, 'harbor')?.unlocked },
  { id: 'third', name: 'Alpine adventure', desc: 'Unlock Summit Alpine', reward: 60000, test: s => ap(s, 'summit')?.unlocked },
  { id: 'fourth', name: 'Hub master', desc: 'Unlock Sunport Grand Hub', reward: 500000, test: s => ap(s, 'sunport')?.unlocked },
  { id: 'five', name: 'Globe trotter', desc: 'Own five airports', reward: 2000000, test: s => Object.values(s.airports).filter(a => a.unlocked).length >= 5 },
  { id: 'world', name: 'World tour', desc: 'Own every airport on the map', reward: 100000000, test: s => Object.values(s.airports).every(a => a.unlocked) },
  { id: 'happy', name: 'Happy travellers', desc: 'Reach 98% satisfaction at any airport', reward: 800, test: s => Object.values(s.airports).some(a => a.unlocked && a.sat >= 98 && a.pax > 50) },
];
