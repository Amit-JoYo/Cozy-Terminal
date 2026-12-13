import { describe, expect, it } from 'vitest';
import { OFFLINE_CAP_HOURS, SAVE_VERSION } from '../src/sim/config';
import { freshSave, offlineEarnings, parseSave } from '../src/state/save';
import { GameStore } from '../src/state/store';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, length: 0 } as unknown as Storage; };

describe('saves', () => {
  it('round-trips', () => {
    const s = freshSave(); s.coins = 123; s.airports.pinewood.up.desk = 2;
    const b = parseSave(JSON.stringify(s));
    expect(b.coins).toBe(123); expect(b.airports.pinewood.up.desk).toBe(2); expect(b.v).toBe(SAVE_VERSION);
  });
  it('rejects bad data with friendly messages', () => {
    expect(() => parseSave('nope')).toThrow(/not valid save JSON/);
    expect(() => parseSave('{"a":1}')).toThrow(/not a Cozy Terminal save/);
    expect(() => parseSave(JSON.stringify({ v: SAVE_VERSION + 1 }))).toThrow(/newer game version/);
  });
  it('repairs a partial save', () => {
    const b = parseSave(JSON.stringify({ v: SAVE_VERSION, coins: 5, active: 'sunport' }));
    expect(b.active).toBe('pinewood'); expect(b.airports.harbor.unlocked).toBe(false); expect(b.settings.autosave).toBe(30);
  });
});

describe('offline earnings', () => {
  it('multiplies the combined coins per minute by the time away', () => {
    const s = freshSave(1_000_000); s.airports.pinewood.rate = 120; s.airports.harbor.unlocked = true; s.airports.harbor.rate = 60;
    const o = offlineEarnings(s, 1_000_000 + 10 * 60_000);
    expect(o.secs).toBe(600); expect(o.coins).toBe(1800);
  });
  it('caps the time away', () => {
    const s = freshSave(0); s.airports.pinewood.rate = 60;
    expect(offlineEarnings(s, 1e12).secs).toBe(OFFLINE_CAP_HOURS * 3600);
  });
  it('ignores locked airports and the clock going backwards', () => {
    const s = freshSave(5000); s.airports.harbor.rate = 999;
    expect(offlineEarnings(s, 1000).coins).toBe(0);
  });
  it('is applied once when a game loads', () => {
    const st = mem(); const s = freshSave(Date.now() - 3600_000); s.airports.pinewood.rate = 60; s.coins = 10; st.setItem('cozy-terminal-save', JSON.stringify(s));
    const g = new GameStore(st);
    expect(g.away?.coins).toBeGreaterThan(3500); expect(g.save.coins).toBeGreaterThan(3500);
    g.dismissAway(); expect(g.away).toBeNull();
  });
});

describe('store', () => {
  it('buys upgrades only when affordable and unlocked', () => {
    const g = new GameStore(mem()); g.save.coins = 10;
    expect(g.buy('desk')).toBe(false);
    g.save.coins = 1000; expect(g.buy('desk')).toBe(true); expect(g.upLevel('desk')).toBe(1); expect(g.world.chk.srv.length).toBe(2);
    expect(g.buy('transfer')).toBe(false); // locked until terminal level 3
  });
  it('gates new airports behind coins and the previous airport level', () => {
    const g = new GameStore(mem()); g.save.coins = 1e9;
    expect(g.unlockAirport('harbor')).toBe(false);
    g.save.airports.pinewood.pax = 400; expect(g.unlockAirport('harbor')).toBe(true);
    expect(g.save.active).toBe('harbor'); expect(g.world.def.id).toBe('harbor');
  });
  it('shares coins across airports and lets idle airports keep earning', () => {
    const g = new GameStore(mem()); g.save.coins = 1e9; g.save.airports.pinewood.pax = 400; g.save.airports.pinewood.rate = 600;
    g.unlockAirport('harbor'); const c0 = g.save.coins;
    for (let i = 0; i < 100; i++) g.tick(.1);
    expect(g.save.coins).toBeGreaterThan(c0 + 50);
  });
});
