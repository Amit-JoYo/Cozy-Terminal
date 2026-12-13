import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/sim/config';
import { derive } from '../src/sim/stats';
import { SPEEDS } from '../src/sim/perks';
import { DAILY_COUNT, TRIALS, bonusGems, dailyProgress, dateKey, generateDaily, prevDate, trialProgress } from '../src/state/challenges';
import { freshSave, offlineEarnings } from '../src/state/save';
import { GameStore } from '../src/state/store';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
const play = (g: GameStore, secs: number) => { for (let i = 0; i < secs * 20; i++) g.world.step(.05); };

describe('daily challenges', () => {
  it('offers three different challenges and keeps them for the day', () => {
    const g = new GameStore(mem()); g.clock = () => day(2026, 3, 10); g.save.daily.date = ''; g.rollDaily();
    const items = g.save.daily.items; expect(items).toHaveLength(DAILY_COUNT); expect(new Set(items.map(i => i.metric)).size).toBe(DAILY_COUNT);
    const same = generateDaily(freshSave(), '2026-03-10'); expect(generateDaily(freshSave(), '2026-03-10').map(i => i.metric)).toEqual(same.map(i => i.metric));
    g.rollDaily(); expect(g.save.daily.items).toBe(items);
  });
  it('scales targets to the player income', () => {
    const rich = freshSave(); rich.airports.pinewood.rate = 3000; rich.lifePax = 20000;
    const poor = freshSave();
    const get = (s: typeof rich, m: string) => { for (let i = 0; i < 30; i++) { const it = generateDaily(s, `2026-01-${String(i + 1).padStart(2, '0')}`).find(x => x.metric === m); if (it) return it.target; } return 0; };
    expect(get(rich, 'coins')).toBeGreaterThan(get(poor, 'coins') * 10);
  });
  it('tracks play, pays diamonds once and only when complete', () => {
    const g = new GameStore(mem()); g.save.daily.items = [{ id: 'a', metric: 'pax', target: 5, base: 0, reward: 4, claimed: false }, { id: 'b', metric: 'flight', target: 2, base: 0, reward: 3, claimed: false }, { id: 'c', metric: 'buys', target: 1, base: 0, reward: 3, claimed: false }];
    expect(g.claimDaily(0)).toBe(false);
    for (let i = 0; i < 5; i++) g.track('pax');
    expect(dailyProgress(g.save, g.save.daily.items[0])).toBe(5);
    expect(g.claimDaily(0)).toBe(true); expect(g.save.gems).toBe(4); expect(g.claimDaily(0)).toBe(false); expect(g.save.gems).toBe(4);
  });
  it('counts real play: passengers, flights, shop sales and coins', () => {
    const g = new GameStore(mem()); g.world.ap.up = { desk: 1, lane: 1, coffee: 1, news: 1 }; g.world.sync(); play(g, 700);
    for (const m of ['pax', 'flight', 'shop', 'coins']) expect(g.save.counters[m], m).toBeGreaterThan(0);
    expect(g.save.counters['pax@pinewood']).toBe(g.save.counters.pax);
  });
  it('pays a streak bonus that resets after a missed day', () => {
    const g = new GameStore(mem());
    const finish = (d: number) => { g.clock = () => day(2026, 3, d); g.rollDaily(); g.save.daily.items.forEach((_, i) => { g.save.daily.items[i].target = 0; g.claimDaily(i); }); const b = g.claimBonus(); return { b, gems: g.save.gems }; };
    const a = finish(10); expect(a.b).toBe(true); expect(g.save.daily.streak).toBe(1);
    finish(11); expect(g.save.daily.streak).toBe(2);
    finish(13); expect(g.save.daily.streak).toBe(1); // day 12 was skipped
    expect(bonusGems(1)).toBeLessThan(bonusGems(4)); expect(bonusGems(40)).toBe(bonusGems(7));
  });
  it('needs every challenge claimed before the bonus', () => {
    const g = new GameStore(mem()); expect(g.claimBonus()).toBe(false);
  });
  it('knows the date helpers', () => { expect(prevDate('2026-03-01')).toBe('2026-02-28'); expect(dateKey(day(2026, 12, 5))).toBe('2026-12-05'); });
});

describe('airport trials', () => {
  it('has three trials per airport with unique ids', () => {
    expect(new Set(TRIALS.map(t => t.id)).size).toBe(TRIALS.length);
    for (const a of AIRPORTS) expect(TRIALS.filter(t => t.airport === a.id), a.id).toHaveLength(3);
  });
  it('measures level from the airport and counters per airport, and pays once', () => {
    const g = new GameStore(mem()); const lvl = TRIALS.find(t => t.id === 'pinewood-lvl')!, open = TRIALS.find(t => t.id === 'pinewood-open')!;
    expect(g.claimTrial(lvl.id)).toBe(false);
    g.save.airports.pinewood.pax = 10 * 80; expect(trialProgress(g.save, lvl)).toBeGreaterThanOrEqual(10);
    expect(g.claimTrial(lvl.id)).toBe(true); expect(g.save.gems).toBe(lvl.gems); expect(g.claimTrial(lvl.id)).toBe(false);
    g.track('pax', 100); expect(trialProgress(g.save, open)).toBe(100); expect(g.claimable()).toBeGreaterThan(0);
  });
  it('counts storm service at the airport where it happens', () => {
    const g = new GameStore(mem()); g.save.airports.harbor.unlocked = true; g.save.airports.pinewood.pax = 400; g.save.coins = 1e9;
    g.switchAirport('harbor'); g.world.event = { kind: 'storm', t: 30, dur: 30 }; g.world.served(10, 1);
    expect(g.save.counters['stormPax@harbor']).toBe(1); expect(g.save.counters['stormPax@pinewood'] ?? 0).toBe(0);
  });
});

describe('diamond shop', () => {
  it('sells perks only when affordable and stops at the maximum', () => {
    const g = new GameStore(mem()); expect(g.buyPerk('passport')).toBe(false);
    g.save.gems = 1000; for (let i = 0; i < 10; i++) expect(g.buyPerk('passport')).toBe(true); expect(g.buyPerk('passport')).toBe(false);
    expect(g.save.perks.passport).toBe(10); expect(g.save.gems).toBeLessThan(1000);
  });
  it('raises income with Golden Passport and VIP Shopping', () => {
    const base = derive({}, AIRPORTS[0]), perk = derive({}, AIRPORTS[0], { passport: 5, vip: 2, lucky: 3, express: 2, calm: 1 });
    expect(perk.perkMul).toBeCloseTo(1.5); expect(perk.shopMul).toBeGreaterThan(base.shopMul); expect(perk.lucky).toBeCloseTo(.09);
    expect(perk.priorityChance).toBeGreaterThan(base.priorityChance); expect(perk.patience).toBeGreaterThan(base.patience);
  });
  it('multiplies what a station pays', () => {
    const run = (perks: Record<string, number>) => { const g = new GameStore(mem()); Object.assign(g.save.perks, perks); g.world.sync(); g.world.pay(10, 'check', 0, 0); return g.save.coins - 40; };
    expect(run({ passport: 10 })).toBeCloseTo(20); expect(run({})).toBeCloseTo(10);
  });
  it('doubles income during a Double Income hour', () => {
    const g = new GameStore(mem()); g.save.gems = 50; expect(g.useDouble()).toBe(true); expect(g.save.boostT).toBeGreaterThan(3000);
    g.tick(.1); expect(g.world.boost).toBe(2); const c = g.save.coins; g.world.pay(10, 'check', 0, 0); expect(g.save.coins - c).toBeCloseTo(20);
  });
  it('Time Warp pays 30 minutes of income and needs some income', () => {
    const g = new GameStore(mem()); g.save.gems = 50; expect(g.useWarp()).toBe(false);
    g.save.airports.pinewood.rate = 100; const c = g.save.coins; expect(g.useWarp()).toBe(true); expect(g.save.coins - c).toBe(3000);
  });
  it('Turbo Clock unlocks 8x, Night Shift lengthens and boosts offline time, Seed Capital helps new airports', () => {
    const g = new GameStore(mem()); g.setSpeed(8); expect(g.speed).toBe(1); g.save.perks.turbo = 1; g.setSpeed(8); expect(g.speed).toBe(8); expect(SPEEDS(g.save.perks)).toContain(8);
    const s = freshSave(0); s.airports.pinewood.rate = 60; s.perks.night = 2;
    const o = offlineEarnings(s, 20 * 3600 * 1000); expect(o.secs).toBe(18 * 3600); expect(o.coins).toBe(Math.floor(60 / 60 * 18 * 3600 * 1.5));
    const h = new GameStore(mem()); h.save.coins = 1e9; h.save.perks.headstart = 2; h.save.airports.pinewood.pax = 400; h.unlockAirport('harbor');
    expect(h.world.level).toBe(1 + 6);
  });
  it('Airport Manager fixes a bottleneck by itself', () => {
    const g = new GameStore(mem()); g.save.perks.manager = 1; g.save.coins = 5000;
    for (let i = 0; i < 12; i++) g.world.chk.q.push({ x: 0, y: 0 } as never);
    expect(g.autoManage()).toBe('desk'); expect(g.upLevel('desk')).toBe(1);
  });
});
