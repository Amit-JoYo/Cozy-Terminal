import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/sim/config';
import { buildLayout } from '../src/sim/layout';
import { pickHint } from '../src/state/hints';
import { parseSave, freshSave } from '../src/state/save';
import { GameStore } from '../src/state/store';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };
const TOUR = ['controls', 'arrive', 'checkin', 'security', 'gate'];

describe('on-map hints', () => {
  it('walks a new player through the first airport in order', () => {
    const g = new GameStore(mem());
    for (const id of TOUR) { expect(pickHint(g)?.id).toBe(id); g.save.hints.push(id); }
    expect(pickHint(g)).toBeNull(); // not enough coins for an upgrade yet
    g.save.coins = 500; expect(pickHint(g)?.id).toBe('buy');
  });
  it('shows each hint once and remembers it in the save', () => {
    const g = new GameStore(mem()); g.hint = pickHint(g); g.dismissHint();
    expect(g.save.hints).toContain('controls'); expect(pickHint(g)?.id).toBe('arrive');
    const again = parseSave(g.exportText()); expect(again.hints).toContain('controls');
  });
  it('points at long lines once the tour is over', () => {
    const g = new GameStore(mem()); g.save.hints.push(...TOUR, 'buy');
    for (let i = 0; i < 12; i++) g.world.sec.q.push({ x: 0, y: 0 } as never);
    expect(pickHint(g)?.id).toBe('secLong'); expect(pickHint(g)?.anchor).not.toBeNull();
  });
  it('announces a storm and the world map', () => {
    const g = new GameStore(mem()); g.save.hints.push(...TOUR, 'buy');
    g.world.event = { kind: 'storm', t: 20, dur: 25 }; expect(pickHint(g)?.id).toBe('storm');
    g.world.event = null; g.save.hints.push('shops', 'priority', 'transfer', 'goals', 'arrivals'); g.save.airports.pinewood.pax = 400; g.save.coins = 1e6; expect(pickHint(g)?.action).toBe('world');
  });
  it('skips the tour for existing players', () => {
    const s = freshSave(); const raw = JSON.parse(JSON.stringify(s)); delete raw.hints; raw.lifePax = 500;
    expect(parseSave(JSON.stringify(raw)).hints).toContain('gate');
  });
});

describe('airport catalog', () => {
  it('has unique ids, valid map positions and a reachable unlock tree', () => {
    const ids = new Set(AIRPORTS.map(a => a.id)); expect(ids.size).toBe(AIRPORTS.length);
    for (const a of AIRPORTS) {
      expect(a.geo.x).toBeGreaterThan(0); expect(a.geo.x).toBeLessThan(1000); expect(a.geo.y).toBeGreaterThan(0); expect(a.geo.y).toBeLessThan(500);
      if (a.requires) expect(ids.has(a.requires.airport), a.id).toBe(true);
    }
    const open = new Set([AIRPORTS.find(a => !a.requires)!.id]);
    for (let i = 0; i < AIRPORTS.length; i++) for (const a of AIRPORTS) if (a.requires && open.has(a.requires.airport)) open.add(a.id);
    expect(open.size).toBe(AIRPORTS.length);
  });
  it('costs more the deeper an airport is in the tree', () => {
    for (const a of AIRPORTS) if (a.requires) expect(a.unlockCost, a.id).toBeGreaterThan(AIRPORTS.find(b => b.id === a.requires!.airport)!.unlockCost);
  });
  it('fits every airport in a texture the GPU can hold', () => {
    for (const a of AIRPORTS) expect(buildLayout(a).W, a.id).toBeLessThanOrEqual(4096);
  });
  it('can unlock the whole world one airport at a time', () => {
    const g = new GameStore(mem()); g.save.coins = 1e12;
    for (const b of AIRPORTS) if (b.requires) { g.save.airports[b.requires.airport].pax = 1e6; }
    for (let i = 0; i < AIRPORTS.length; i++) for (const a of AIRPORTS) if (!g.save.airports[a.id].unlocked) g.unlockAirport(a.id);
    expect(AIRPORTS.every(a => g.save.airports[a.id].unlocked)).toBe(true);
  });
});
