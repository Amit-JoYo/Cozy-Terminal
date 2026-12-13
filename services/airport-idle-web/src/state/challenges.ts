import { t } from '../i18n';
import { AIRPORTS, SHOPS, airportById } from '../sim/config';
import { termLevel } from '../sim/stats';
import { Rng, fmtShort, mulberry32 } from '../sim/util';
import type { DailyItem, SaveData } from '../sim/types';

export const DAILY_COUNT = 3;
export const bonusGems = (streak: number) => 5 + Math.min(Math.max(0, streak - 1), 5);

export interface TrialDef { id: string; airport: string; name: string; metric: string; target: number; gems: number }
const T = (airport: string, id: string, name: string, metric: string, target: number, gems: number): TrialDef => ({ id: `${airport}-${id}`, airport, name, metric, target, gems });
/** One-time airport trials: each airport asks for things that suit its challenge. Metrics are counted at that airport only. */
export const TRIALS: TrialDef[] = [
  T('pinewood', 'open', 'Open for business', 'pax', 100, 3), T('pinewood', 'lvl', 'Growing field', 'level', 10, 5), T('pinewood', 'clean', 'Spotless days', 'cleanDay', 3, 8),
  T('harbor', 'storm', 'Storm chaser', 'stormPax', 40, 6), T('harbor', 'cash', 'Seaside tycoon', 'coins', 200000, 6), T('harbor', 'lvl', 'Harbor master', 'level', 15, 10),
  T('lagoon', 'shop', 'Souvenir season', 'shop', 250, 8), T('lagoon', 'storm', 'Hurricane proof', 'stormPax', 50, 8), T('lagoon', 'fly', 'Island express', 'flight', 120, 10),
  T('summit', 'pax', 'Tour guide', 'pax', 600, 10), T('summit', 'rush', 'Ski rush', 'rushPax', 120, 10), T('summit', 'clean', 'Alpine ace', 'cleanDay', 5, 15),
  T('frostgate', 'storm', 'Whiteout', 'stormPax', 150, 12), T('frostgate', 'cash', 'Cold cash', 'coins', 3000000, 12), T('frostgate', 'lvl', 'Arctic master', 'level', 15, 15),
  T('sunport', 'pax', 'Mega hub', 'pax', 2000, 12), T('sunport', 'xfer', 'Transfer king', 'transfer', 200, 15), T('sunport', 'lvl', 'Sunport legend', 'level', 20, 15),
  T('dragon', 'rush', 'Neon nights', 'rushPax', 400, 15), T('dragon', 'cash', 'Megaport money', 'coins', 150000000, 15), T('dragon', 'clean', 'Zero queues', 'cleanDay', 5, 20),
  T('outback', 'fly', 'Long haul', 'flight', 300, 15), T('outback', 'cash', 'Red dust riches', 'coins', 400000000, 20), T('outback', 'lvl', 'Outback legend', 'level', 25, 25),
];

export function describe(metric: string, n: number): string {
  const f = fmtShort(n);
  switch (metric) {
    case 'pax': return t('Serve {n} passengers', { n: f });
    case 'coins': return t('Earn {n} coins', { n: f });
    case 'flight': return t('Send off {n} flights', { n: f });
    case 'shop': return t('Make {n} shop sales', { n: f });
    case 'buys': return t('Buy {n} upgrades', { n: f });
    case 'cleanDay': return n === 1 ? t('Finish a day with no missed passengers') : t('Finish {n} days with no missed passengers', { n: f });
    case 'priority': return t('Fast-track {n} passengers through the Priority Lane', { n: f });
    case 'transfer': return t('Process {n} connecting passengers', { n: f });
    case 'stormPax': return t('Serve {n} passengers during storms', { n: f });
    case 'rushPax': return t('Serve {n} passengers during rush hours', { n: f });
    case 'level': return t('Reach terminal level {n}', { n: f });
    default: return metric;
  }
}

export const dateKey = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const prevDate = (key: string) => { const [y, m, d] = key.split('-').map(Number); return dateKey(new Date(y, m - 1, d - 1, 12).getTime()); };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const sig2 = (n: number) => { if (n < 100) return Math.round(n / 5) * 5 || 5; const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };

export const counter = (s: SaveData, metric: string, airport?: string) => s.counters[airport ? `${metric}@${airport}` : metric] ?? 0;
export const dailyProgress = (s: SaveData, it: DailyItem) => Math.max(0, counter(s, it.metric) - it.base);
export function trialProgress(s: SaveData, t: TrialDef): number {
  if (t.metric === 'level') return termLevel(s.airports[t.airport]?.pax ?? 0, airportById(t.airport));
  return counter(s, t.metric, t.airport);
}

/** Three daily challenges, scaled to what the player earns now so each takes roughly ten minutes of play. */
export function generateDaily(s: SaveData, date: string, rng: Rng = mulberry32(hash(date + s.lifePax % 7))): DailyItem[] {
  let rate = 0, paxRate = 0, shops = false, priority = false, transfer = false;
  for (const a of AIRPORTS) {
    const ap = s.airports[a.id]; if (!ap?.unlocked) continue;
    rate += ap.rate; paxRate += ap.rate / (12 * a.incomeMul);
    if (SHOPS.some(x => (ap.up[x.id] ?? 0) > 0)) shops = true; if (ap.up.priority) priority = true; if (ap.up.transfer) transfer = true;
  }
  const w = 12, base = (m: string) => counter(s, m);
  const pool: { metric: string; target: number; reward: number }[] = [
    { metric: 'pax', target: sig2(Math.min(600, Math.max(20, paxRate * w))), reward: 4 },
    { metric: 'coins', target: sig2(Math.max(300, rate * w)), reward: 4 },
    { metric: 'flight', target: Math.max(3, Math.round(paxRate * w / 8)), reward: 4 },
    { metric: 'buys', target: 2 + Math.floor(Math.log10(1 + s.lifePax / 200)), reward: 3 },
    { metric: 'cleanDay', target: 1, reward: 8 },
  ];
  if (shops) pool.push({ metric: 'shop', target: sig2(Math.max(8, paxRate * w * .3)), reward: 5 });
  if (priority) pool.push({ metric: 'priority', target: sig2(Math.max(10, paxRate * w * .12)), reward: 5 });
  if (transfer) pool.push({ metric: 'transfer', target: sig2(Math.max(8, paxRate * w * .1)), reward: 5 });
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, DAILY_COUNT).map((p, i) => ({ id: `${date}#${i}`, metric: p.metric, target: p.target, base: base(p.metric), reward: p.reward, claimed: false }));
}
