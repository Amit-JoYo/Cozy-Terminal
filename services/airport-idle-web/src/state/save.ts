import { detectLang, t } from '../i18n';
import { AIRPORTS, OFFLINE_CAP_HOURS, SAVE_KEY, SAVE_VERSION } from '../sim/config';
import type { AirportSave, SaveData, Settings } from '../sim/types';

export const defaultSettings = (): Settings => ({ autosave: 30, reduced: false, offline: true, music: .5, sfx: .7, manager: true, hiDpi: true, lang: detectLang(), showFps: false, muted: false });
export const freshAirport = (unlocked = false): AirportSave => ({
  unlocked, up: {}, pax: 0, coins: 0, day: 1, dayT: 0, sat: 90, rate: 0,
  today: { pax: 0, coins: 0, wait: 0, missed: 0 }, reports: [], byStation: { check: 0, sec: 0, shop: 0, gate: 0 },
});
export function freshSave(now = Date.now()): SaveData {
  const airports: Record<string, AirportSave> = {};
  for (const a of AIRPORTS) airports[a.id] = freshAirport(a.idx === 0);
  return { v: SAVE_VERSION, coins: 40, lifeCoins: 0, lifePax: 0, active: AIRPORTS[0].id, airports, settings: defaultSettings(), achievements: [], hints: [], savedAt: now, backupAt: 0,
    gems: 0, lifeGems: 0, perks: {}, counters: {}, daily: { date: '', items: [], bonusClaimed: false, streak: 0, lastFull: '' }, trials: [], boostT: 0 };
}

/** Older save versions are upgraded step by step. Add one function per version bump. */
const MIGRATIONS: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {};

/** Validates and normalises save data from storage or an imported file. Throws an Error with a player-friendly message. */
export function parseSave(text: string): SaveData {
  let d: Record<string, unknown>;
  try { d = JSON.parse(text); } catch {   throw new Error(t('The text is not valid save JSON.')); }
    if (typeof d !== 'object' || d === null || typeof d.v !== 'number') throw new Error(t('This file is not a Cozy Terminal save.'));
    if (d.v > SAVE_VERSION) throw new Error(t('This save is from a newer game version (v{v}). This build supports up to v{max}.', { v: d.v, max: SAVE_VERSION }));
    while ((d.v as number) < SAVE_VERSION) { const m = MIGRATIONS[d.v as number]; if (!m) throw new Error(t('Save version v{v} is no longer supported.', { v: d.v as number })); d = m(d); d.v = (d.v as number) + 1; }
  const base = freshSave(), src = d as Partial<SaveData>;
  const out: SaveData = { ...base, ...src, v: SAVE_VERSION, settings: { ...base.settings, ...(src.settings ?? {}) }, achievements: Array.isArray(src.achievements) ? src.achievements : [], hints: Array.isArray(src.hints) ? src.hints : [],
    perks: { ...(src.perks ?? {}) }, counters: { ...(src.counters ?? {}) }, trials: Array.isArray(src.trials) ? src.trials : [], daily: { ...base.daily, ...(src.daily ?? {}) } };
  if (!Array.isArray(src.hints) && (src.lifePax ?? 0) > 20) out.hints = ['controls', 'arrive', 'checkin', 'security', 'gate', 'buy']; // veterans skip the guided tour
  out.airports = {};
  for (const a of AIRPORTS) {
    const s = (src.airports ?? {})[a.id] as Partial<AirportSave> | undefined, f = freshAirport(a.idx === 0);
    out.airports[a.id] = { ...f, ...(s ?? {}), today: { ...f.today, ...(s?.today ?? {}) }, byStation: { ...f.byStation, ...(s?.byStation ?? {}) }, up: { ...(s?.up ?? {}) } };
  }
  out.airports[AIRPORTS[0].id].unlocked = true;
  if (!out.airports[out.active]?.unlocked) out.active = AIRPORTS[0].id;
  for (const k of ['coins', 'lifeCoins', 'lifePax', 'savedAt', 'gems', 'lifeGems', 'boostT', 'backupAt'] as const) if (typeof out[k] !== 'number' || !isFinite(out[k])) out[k] = base[k];
  return out;
}

export function loadSave(storage: Pick<Storage, 'getItem'> = localStorage): SaveData {
  try { const t = storage.getItem(SAVE_KEY); if (t) return parseSave(t); } catch { /* fall through to a fresh game */ }
  return freshSave();
}
export function persist(s: SaveData, storage: Pick<Storage, 'setItem'> = localStorage) {
  s.savedAt = Date.now();
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
}

/** Coins earned while away: every unlocked airport keeps earning at its last measured coins/min, as if you were playing. */
export function offlineEarnings(s: SaveData, now: number) {
  const night = s.perks.night ?? 0, secs = Math.max(0, Math.min((now - s.savedAt) / 1000, (OFFLINE_CAP_HOURS + 3 * night) * 3600));
  let perMin = 0;
  for (const a of AIRPORTS) { const ap = s.airports[a.id]; if (ap?.unlocked) perMin += ap.rate; }
  return { secs, coins: Math.floor(perMin / 60 * secs * (1 + .25 * night)) };
}
