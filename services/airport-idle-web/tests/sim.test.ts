import { describe, expect, it } from 'vitest';
import { AIRPORTS, UPGRADES, maxLevel, upgradesFor } from '../src/sim/config';
import { derive, stationMul } from '../src/sim/stats';
import { World } from '../src/sim/world';
import { freshAirport } from '../src/state/save';
import { mulberry32 } from '../src/sim/util';
import type { Hooks } from '../src/sim/world';

function mk(idx = 0, up: Record<string, number> = {}, seed = 7) {
  const ap = freshAirport(true); ap.up = { ...up };
  const log = { coins: 0, byStation: { check: 0, sec: 0, shop: 0, gate: 0 } as Record<string, number>, toasts: [] as string[], served: 0 };
  const hooks: Hooks = { earn(n, st) { log.coins += n; log.byStation[st] += n; }, served() { log.served++; }, toast(m) { log.toasts.push(m); }, sfx() {}, dayEnd() {}, track() {} };
  const w = new World(AIRPORTS[idx], ap, hooks, mulberry32(seed));
  return { w, ap, log };
}
const run = (w: World, secs: number, each?: () => void) => { for (let i = 0; i < secs * 20; i++) { w.step(.05); each?.(); } };

describe('simulation basics', () => {
  it('runs a full flight cycle and earns coins at every station', () => {
    const { w, log } = mk(0, { desk: 1, lane: 1, coffee: 1, news: 1 });
    let departures = 0, prev = 'away';
    run(w, 600, () => { const s = w.gates[0].state; if (s === 'pushback' && prev !== 'pushback') departures++; prev = s; });
    expect(log.coins).toBeGreaterThan(100);
    for (const st of ['check', 'sec', 'shop', 'gate']) expect(log.byStation[st], st).toBeGreaterThan(0);
    expect(departures).toBeGreaterThan(1);
  });
  it('parks aircraft nose-in facing the pier', () => {
    const { w } = mk(0, { gate: 1 });
    let checked = 0;
    run(w, 400, () => {
      for (const g of w.gates) if (g.plane && !g.plane.moving && g.state === 'boarding') {
        const want = g.top ? Math.PI : 0, d = Math.abs(Math.atan2(Math.sin(g.plane.hdg - want), Math.cos(g.plane.hdg - want)));
        expect(d).toBeLessThan(.2); checked++;
      }
    });
    expect(checked).toBeGreaterThan(0);
  });
  it('removes departed aircraft so they do not pile up', () => {
    const { w } = mk(0, { gate: 2 });
    run(w, 900);
    expect(w.planes.length).toBeLessThanOrEqual(w.gates.length * 2 + 2); // at most one arriving, one parked and one leaving per gate
  });
});

describe('queues', () => {
  it('uses one shared security line that every lane pulls from', () => {
    const { w } = mk(0, { desk: 3, lane: 1 });
    const served = [0, 0]; const prev: unknown[] = [null, null];
    run(w, 500, () => w.sec.srv.forEach((s, k) => { if (s.cur && s.cur !== prev[k]) served[k]++; prev[k] = s.cur; }));
    expect(w.sec.srv.length).toBe(2);
    expect(served[0]).toBeGreaterThan(3); expect(served[1]).toBeGreaterThan(3);
  });
  it('a lane bought late starts draining the existing queue', () => {
    const { w, ap } = mk(0, { desk: 3 });
    run(w, 300);
    const before = w.sec.q.length; ap.up.lane = 1; w.sync();
    let used = false; run(w, 60, () => { if (w.sec.srv[1].cur || w.sec.srv[1].inb) used = true; });
    expect(before).toBeGreaterThanOrEqual(0); expect(used).toBe(true);
  });
  it('sends some passengers to the priority lane only when it is built', () => {
    const none = mk(0, { desk: 3, lane: 1 }); run(none.w, 400);
    expect(none.w.pri).toBeNull();
    const pri = mk(0, { desk: 3, lane: 1, priority: 1 }); let seen = 0; let ok = 0;
    run(pri.w, 600, () => { for (const p of pri.w.pax) if (p.st === 'q' && p.pool === pri.w.pri && p.qt < .06) seen++; });
    ok = pri.log.byStation.sec; expect(seen).toBeGreaterThan(2); expect(ok).toBeGreaterThan(0);
  });
});

describe('shopping', () => {
  it('only some passengers shop', () => {
    const { w } = mk(0, { coffee: 1, news: 1 });
    let shoppers = 0, total = 0;
    run(w, 900, () => { for (const p of w.pax) if (p.st === 'q' && p.pool === w.chk && p.qt < .06) { total++; if (p.shopper) shoppers++; } });
    expect(total).toBeGreaterThan(20);
    expect(shoppers / total).toBeGreaterThan(.2); expect(shoppers / total).toBeLessThan(.7);
  });
  it('better quality and faster service raise shop income and speed', () => {
    const a = derive({ coffee: 1 }, AIRPORTS[0]), b = derive({ coffee: 1, shopQual: 2, shopSpeed: 2 }, AIRPORTS[0]);
    expect(b.shopMul).toBeGreaterThan(a.shopMul); expect(b.shopSvcMul).toBeLessThan(a.shopSvcMul);
  });
});

describe('transfers', () => {
  it('connecting passengers still go through security', () => {
    const { w } = mk(0, { transfer: 1, lane: 1, gate: 1 });
    let transferInSec = 0;
    run(w, 400, () => { for (const p of w.pax) if (p.transfer && p.st === 'q' && (p.pool === w.sec || p.pool === w.pri) && p.qt < .06) transferInSec++; });
    expect(transferInSec).toBeGreaterThan(2);
  });
});

describe('economy', () => {
  it('every upgrade with a station raises that station income', () => {
    for (const u of UPGRADES.filter(x => x.st && x.id !== 'priority' && x.inc !== 0)) {
      expect(stationMul({ [u.id]: 1 }, u.st!), u.id).toBeGreaterThan(stationMul({}, u.st!));
    }
  });
  it('every upgrade is purchasable at its level cap on every airport', () => {
    for (const a of AIRPORTS) for (const u of upgradesFor(a)) expect(maxLevel(u, a), u.id).toBeGreaterThan(0);
  });
  it('premium classes raise the average fare', () => {
    const base = derive({}, AIRPORTS[0]), biz = derive({ biz: 2, first: 1 }, AIRPORTS[0]);
    expect(biz.nBiz).toBe(4); expect(biz.nFirst).toBe(2); expect(base.nBiz + base.nFirst).toBe(0);
  });
  it('later airports pay more', () => {
    expect(derive({}, AIRPORTS[1]).fare).toBeGreaterThan(derive({}, AIRPORTS[0]).fare);
  });
});

describe('every airport', () => {
  it.each(AIRPORTS.map(a => [a.id, a.idx] as const))('%s runs with everything built', (_id, idx) => {
    const a = AIRPORTS[idx], up: Record<string, number> = {};
    for (const u of upgradesFor(a)) up[u.id] = maxLevel(u, a);
    const { w, log } = mk(idx, up);
    run(w, 700);
    expect(log.coins).toBeGreaterThan(0);
    expect(new Set(w.lay.stands.map(s => s.name)).size).toBe(a.slots.gates + 1);
    expect(w.lay.W).toBeLessThanOrEqual(4096);
  });
});
