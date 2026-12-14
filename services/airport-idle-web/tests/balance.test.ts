import { describe, expect, it } from 'vitest';
import { AIRPORTS, CHAN_IDS, UPGRADES, maxLevel, upCost, upgradesFor } from '../src/sim/config';
import { PLANE_SCALE, derive, planeKind } from '../src/sim/stats';
import { doorPt, inboundPath, outboundPath, standC } from '../src/sim/planes';
import { ringToHall } from '../src/sim/ring';
import { World } from '../src/sim/world';
import type { Hooks } from '../src/sim/world';
import { freshAirport } from '../src/state/save';
import { GameStore } from '../src/state/store';
import { ACHIEVEMENTS as ACH } from '../src/state/achievements';
import { arrivalRows, departureRows } from '../src/sim/boards';
import { DECOR, decorRoom } from '../src/sim/decor';
import { pierCount } from '../src/sim/plans';
import { mulberry32 } from '../src/sim/util';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };
function mk(idx: number, up: Record<string, number>, seed = 3) {
  const ap = freshAirport(true); ap.up = { ...up }; const hooks: Hooks = { earn() {}, served() {}, toast() {}, sfx() {}, dayEnd() {}, track() {} };
  return new World(AIRPORTS[idx], ap, hooks, mulberry32(seed));
}
const run = (w: World, secs: number, each?: () => void) => { for (let i = 0; i < secs * 20; i++) { w.step(.05); each?.(); } };

describe('50-level speed and instant tracks', () => {
  const tracks = [['speedc', 'chkQuick'], ['scan', 'secQuick'], ['shopSpeed', 'shopQuick'], ['board', 'boardQuick']];
  it('every station has both tracks, each 50 levels', () => {
    for (const [a, b] of tracks) { expect(UPGRADES.find(u => u.id === a)!.max).toBe(50); expect(UPGRADES.find(u => u.id === b)!.max).toBe(50); }
  });
  it('speed shortens service steadily and instant caps at 50%', () => {
    const base = derive({}, AIRPORTS[0]), top = derive({ speedc: 50, chkQuick: 50 }, AIRPORTS[0]);
    expect(top.checkT / base.checkT).toBeCloseTo(Math.pow(.96, 50), 3); expect(top.checkT / base.checkT).toBeGreaterThan(.1);
    expect(derive({ chkQuick: 10 }, AIRPORTS[0]).inst.chk).toBeCloseTo(.1); expect(top.inst.chk).toBe(.5);
  });
  it('instant service finishes some customers at once and speeds up the line', () => {
    const done = (up: Record<string, number>) => { const w = mk(0, { desk: 1, lane: 1, gate: 4, taxiRate: 12, taxiSize: 10, ...up }); let served = 0; const h = w.hooks; w.hooks = { ...h, served() { served++; } }; run(w, 500); return served; };
    expect(done({ chkQuick: 40, secQuick: 40, speedc: 15, scan: 15 })).toBeGreaterThan(done({}));
  });
  it('costs stay finite over 50 levels and grow', () => {
    const u = UPGRADES.find(x => x.id === 'speedc')!;
    expect(upCost(u, 49, AIRPORTS[0])).toBeGreaterThan(upCost(u, 0, AIRPORTS[0]) * 100); expect(Number.isFinite(upCost(u, 49, AIRPORTS[7]))).toBe(true);
  });
});

describe('aircraft sizes', () => {
  it('maps cabin rows to regional, narrow and wide bodies', () => {
    expect(planeKind(3)).toBe('regional'); expect(planeKind(4)).toBe('regional'); expect(planeKind(5)).toBe('narrow'); expect(planeKind(7)).toBe('narrow'); expect(planeKind(8)).toBe('wide');
    expect(PLANE_SCALE.wide).toBeGreaterThan(PLANE_SCALE.narrow); expect(PLANE_SCALE.regional).toBeLessThan(PLANE_SCALE.narrow);
  });
  it('a bigger aircraft arrives after Larger Aircraft upgrades and still parks nose-in at the same point', () => {
    const noseOf = (rows: number) => {
      const w = mk(0, { rows, gate: 0 }); let kind = '', nose = 0, seen = 0;
      run(w, 120, () => { const g = w.gates[0]; if (g.plane && !g.plane.moving && g.state === 'boarding' && !seen++) { kind = g.plane.kind; nose = g.plane.y + 70 * PLANE_SCALE[g.plane.kind]; } });
      return { kind, nose, cap: w.st.cap };
    };
    const a = noseOf(0), b = noseOf(2), c = noseOf(6);
    expect([a.kind, b.kind, c.kind]).toEqual(['regional', 'narrow', 'wide']); expect(c.cap).toBeGreaterThan(a.cap);
    expect(Math.abs(a.nose - c.nose)).toBeLessThan(6);
  });
  it('moves the cabin door with the aircraft', () => {
    const lay = mk(0, {}).lay, s = lay.stands[0];
    const small = { ...s, scale: .8 }, big = { ...s, scale: 1.22 };
    expect(standC(lay, big).y).toBeLessThan(standC(lay, small).y); expect(Math.abs(doorPt(lay, big).y - doorPt(lay, small).y)).toBeLessThan(40);
  });
});

describe('floor plans', () => {
  it('every airport runs flights from every one of its stands', () => {
    for (const [idx, a] of AIRPORTS.entries()) {
      const flights = new Set<string>(); const w = mk(idx, { gate: a.slots.gates - 1, desk: 3, lane: 2, kiosk: 2, van: 1, bus: 1, vanRate: 8, busRate: 8, taxiRate: 12, taxiSize: 5 });
      let departed = 0; w.hooks = { ...w.hooks, track(m: string) { if (m === 'flight') departed++; }, sfx() {} };
      run(w, 1200, () => { for (const g of w.gates) if (g.state === 'boarding') flights.add(g.name); });
      expect(w.gates.length, a.id).toBe(a.slots.gates);
      expect(flights.size, `${a.id} boarded at ${[...flights]}`).toBe(a.slots.gates);
      expect(departed, a.id).toBeGreaterThan(a.slots.gates);
    }
  }, 120000);
  it('a busy comb or hub airport never gridlocks on the shared taxi lanes', () => {
    for (const id of ['dragon', 'sunport', 'lagoon']) {
      const a = AIRPORTS.find(x => x.id === id)!;
      const up = { gate: a.slots.gates - 1, sched: 4, desk: Math.min(7, a.slots.desks - 1), lane: Math.min(6, a.slots.lanes - 1), kiosk: Math.min(4, a.slots.kiosks), taxiRate: 20, taxiSize: 20, van: 1, vanRate: 20, vanSize: 20, bus: 1, busRate: 20, busSize: 20, rows: 7, speedc: 30, scan: 30, board: 30, chkQuick: 30, secQuick: 30, boardQuick: 30 };
      for (const seed of id === 'dragon' ? [6, 7, 8] : [6, 7]) {   // seed 6 used to leave two aircraft nose to nose for ever
        const w = mk(a.idx, up, seed); let departed = 0, last = 0, t = 0;
        w.hooks = { ...w.hooks, track(m: string) { if (m === 'flight') { departed++; last = t; } } };
        for (; t < 3000; t += .05) { w.step(.05); expect(t - last, `${id} seed ${seed} stalled at ${Math.round(t)}s`).toBeLessThan(400); }
        expect(departed, `${id} seed ${seed}`).toBeGreaterThan(id === 'lagoon' ? 100 : 200);
      }
    }
  }, 300000);

  it('airports with several piers name their gates B, C and D and share the lanes between the piers', () => {
    const multi = AIRPORTS.filter(a => pierCount(a) > 1); expect(multi.length).toBeGreaterThan(1);
    for (const a of multi) {
      const l = mk(a.idx, {}).lay, n = pierCount(a); expect(new Set(l.piers.map(p => p.y)).size, a.id).toBe(n);
      const names = new Set(l.stands.filter(s => !s.transfer && !s.intl).map(s => s.name[0])); for (const letter of 'BCD'.slice(0, n)) expect(names.has(letter), `${a.id} has ${letter}`).toBe(true);
      for (const s of l.stands) expect(Number.isFinite(s.py + s.lane + s.outer), s.name).toBe(true);
      expect(l.stands.some(s => s.outer === s.lane)).toBe(true); expect(l.H).toBeGreaterThan(2000);
    }
    expect(Math.max(...AIRPORTS.map(a => pierCount(a)))).toBe(3);
  });
  it('on a round plan passengers only walk on the spoke and the rim, never across the apron', () => {
    for (const id of ['sunport', 'lagoon']) {
      const a = AIRPORTS.find(x => x.id === id)!, w = mk(a.idx, { gate: a.slots.gates - 1, desk: 3, lane: 2, kiosk: 2, taxiRate: 12, taxiSize: 5, claim: 1, transfer: 1, xferRate: 15, xferSize: 10 }), l = w.lay, r = l.ring!;
      let seen = 0, bad = '';
      run(w, 900, () => {
        for (const p of w.pax) {
          if (p.x < l.term.x1 + 4) continue;
          seen++;
          const d = Math.hypot(p.x - r.cx, p.y - r.cy), onSpoke = Math.abs(p.y - r.cy) < 70 && p.x <= r.cx + r.Rm + 20, onRim = d > r.Rm - 100 && d < r.Rm + 200;   // the rim, its holdrooms and the jet bridges
          if (!onSpoke && !onRim && !bad) bad = `${id} passenger at ${Math.round(p.x)},${Math.round(p.y)} is ${Math.round(d)} from the hub centre`;
        }
      });
      expect(seen, id).toBeGreaterThan(20); expect(bad).toBe('');
    }
  }, 120000);
  it('round plans put every stand on the rim facing outwards, and the walks and taxi paths reach it', () => {
    const round = AIRPORTS.filter(a => a.plan === 'ring' || a.plan === 'arc'); expect(round.map(a => a.id)).toEqual(['sunport', 'lagoon']);
    for (const a of round) {
      const w = mk(a.idx, { gate: a.slots.gates - 1 }), l = w.lay, r = l.ring!; expect(r, a.id).toBeTruthy();
      expect(new Set(l.stands.map(s => s.name)).size, a.id).toBe(l.stands.length);
      for (const s of l.stands) {
        expect(Math.abs(Math.hypot(s.ox - r.cx, s.oy - r.cy) - r.Rm), `${a.id} ${s.name} on the rim`).toBeLessThan(1);
        const c = standC(l, s); expect(Math.hypot(c.x - r.cx, c.y - r.cy), `${a.id} ${s.name} aircraft outside the rim`).toBeCloseTo(r.Rm + 190, 0);
        const inb = inboundPath(l, s), last = inb[inb.length - 1]; expect(Math.hypot(last.x - c.x, last.y - c.y), `${a.id} ${s.name} parks at the stand`).toBeLessThan(1);
        const out = outboundPath(l, s); expect(out[out.length - 1].y, `${a.id} ${s.name} leaves the map`).toSatisfy((y: number) => y < -400 || y > l.H + 400);
        const g = w.gates.find(x => x.name === s.name) ?? w.gates[0], walk = ringToHall(l, g, 0), end = walk[walk.length - 1];
        expect(Math.hypot(end.x - g.ox, end.y - g.oy), `${a.id} ${s.name} holdroom near the stand`).toBeLessThan(150);
      }
      for (let i = 0; i < l.stands.length; i++) for (let k = i + 1; k < l.stands.length; k++) { const p = standC(l, l.stands[i]), q = standC(l, l.stands[k]); expect(Math.hypot(p.x - q.x, p.y - q.y), `${a.id} aircraft ${i} and ${k} apart`).toBeGreaterThan(235); }
      expect(l.W, a.id).toBeLessThanOrEqual(4096);
    }
  });
});

describe('arrival channels', () => {
  it('start with taxis only and unlock the rest in order', () => {
    const base = derive({}, AIRPORTS[0]);
    expect(base.arr.taxi.on).toBe(true); expect(CHAN_IDS.filter(c => c !== 'taxi').every(c => !base.arr[c].on)).toBe(true);
    const all = derive({ van: 1, bus: 1, train: 1, transfer: 1 }, AIRPORTS[0]);
    expect(CHAN_IDS.every(c => all.arr[c].on)).toBe(true);
  });
  it('frequency and size levels shorten the wait and grow the groups', () => {
    const a = derive({ van: 1 }, AIRPORTS[0]), b = derive({ van: 1, vanRate: 10, vanSize: 10 }, AIRPORTS[0]);
    expect(b.arr.van.every).toBeLessThan(a.arr.van.every * .6); expect(b.arr.van.size).toBeGreaterThan(a.arr.van.size * 1.5);
  });
  it('only taxis arrive until a channel is built, and each channel brings its own groups', () => {
    const only = mk(0, {}); const types = new Set<string>(); run(only, 400, () => only.vehicles.forEach(v => types.add(v.type)));
    expect([...types].every(t => t === 'taxi' || t === 'car')).toBe(true); expect(only.trains).toHaveLength(0);
    const rich = mk(0, { van: 1, bus: 1, train: 1 }); const seen = new Set<string>(); let trainSeen = false;
    run(rich, 900, () => { rich.vehicles.forEach(v => seen.add(v.type)); if (rich.trains.length) trainSeen = true; });
    expect(seen.has('van')).toBe(true); expect(seen.has('bus')).toBe(true); expect(trainSeen).toBe(true);
  });
  it('a train stops at the platform, unloads its whole party into check-in and leaves', () => {
    const w = mk(0, { train: 1, desk: 2 }); let parked = 0, max = 0, unloaded = false;
    run(w, 600, () => { for (const t of w.trains) { if (t.state === 'unload') { parked++; max = Math.max(max, t.n); } if (t.state === 'unload' && t.k === 0) unloaded = true; } });
    expect(parked).toBeGreaterThan(0); expect(max).toBeGreaterThanOrEqual(15); expect(unloaded).toBe(true);
    expect(w.trains.length).toBeLessThanOrEqual(1);
  });
  it('airports without a train or bus never offer them', () => {
    const lagoon = AIRPORTS.find(a => a.id === 'lagoon')!, frost = AIRPORTS.find(a => a.id === 'frostgate')!;
    expect(upgradesFor(lagoon).some(u => u.chan === 'train')).toBe(false); expect(upgradesFor(frost).some(u => u.chan === 'bus')).toBe(false);
    expect(derive({ train: 1 }, lagoon).arr.train.on).toBe(false);
  });
  it('airports differ in what they can build', () => {
    const sig = AIRPORTS.map(a => `${a.slots.desks}-${a.slots.lanes}-${a.slots.gates}-${a.slots.shopsPerRow}`);
    expect(new Set(sig).size).toBeGreaterThan(AIRPORTS.length - 2);
    expect(AIRPORTS.find(a => a.id === 'summit')!.slots.lanes).toBeGreaterThan(AIRPORTS.find(a => a.id === 'lagoon')!.slots.lanes);
    for (const a of AIRPORTS) for (const u of upgradesFor(a)) expect(maxLevel(u, a), `${a.id}:${u.id}`).toBeGreaterThan(0);
  });
  it('channel upgrades wait for their channel to be built', () => {
    const g = new GameStore(mem()); g.save.coins = 1e9; g.save.airports.pinewood.pax = 2000;
    expect(g.upgradeState('vanRate').locked).toBe(true); expect(g.upgradeState('vanRate').need).toBe('Minibus Service');
    expect(g.buy('vanRate')).toBe(false); expect(g.buy('van')).toBe(true); expect(g.buy('vanRate')).toBe(true);
  });
  it('connecting flights obey the connection frequency and size', () => {
    const count = (up: Record<string, number>) => { const w = mk(0, { transfer: 1, ...up }); let flights = 0, prev = 'away'; run(w, 600, () => { const s = w.arrival!.state; if (s === 'deplane' && prev !== 'deplane') flights++; prev = s; }); return flights; };
    expect(count({ xferRate: 12 })).toBeGreaterThan(count({}));
  });
});

describe('check-in load balancing', () => {
  it('never leaves a desk or kiosk idle while another check-in line has a queue', () => {
    const w = mk(0, { desk: 1, kiosk: 3, van: 1, bus: 1, vanRate: 6, busRate: 6, taxiRate: 6 }); let bad = 0, ticks = 0, kioskUse = 0, deskUse = 0;
    const idle = (p: { q: unknown[]; srv: { cur: unknown; inb: unknown }[] }) => p.q.length === 0 && p.srv.some(s => !s.cur && !s.inb);
    run(w, 600, () => {
      ticks++; const all = [w.chk, ...w.kiosks];
      if (all.some(idle) && all.some(p => p.q.length >= 3)) bad++;
      kioskUse += w.kiosks.filter(k => k.srv[0].cur).length; deskUse += w.chk.srv.filter(s => s.cur).length;
    });
    expect(bad / ticks).toBeLessThan(.03); expect(kioskUse).toBeGreaterThan(ticks * .3); expect(deskUse).toBeGreaterThan(0);
  });
  it('splits a big group across the options instead of sending everyone to the desks', () => {
    const w = mk(0, { desk: 1, kiosk: 3 }); const party = w.newParty(12);
    for (let i = 0; i < 12; i++) { const p = w.newPax(0, 0, party, false); w.pax.push(p); w.joinChk(p); }
    expect(w.kiosks.every(k => k.q.length >= 1)).toBe(true); expect(w.chk.q.length).toBeLessThan(12);
  });
});

describe('passenger routes', () => {
  it.each(AIRPORTS.map(a => [a.id, a.idx] as const))('nobody walks through the check-in desks, kiosks or bag counters at %s', (_id, idx) => {
    const a = AIRPORTS[idx], w = mk(idx, { desk: a.slots.desks - 1, kiosk: Math.min(3, a.slots.kiosks), bag: Math.min(2, a.slots.bags), lane: 2, van: 1, vanRate: 6, taxiRate: 8 }), l = w.lay; let inside = 0, seen = 0;
    run(w, 500, () => {
      for (const p of w.pax) {
        seen++;
        for (const r of [...l.chkIsles, ...l.bagIsles]) if (p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1) inside++;                    // a counter island
        for (const k of l.kiosks.slice(0, w.kiosks.length)) if (Math.abs(p.x - k.x) < 9 && p.y * k.dir > (k.y - 14 * k.dir) * k.dir && p.y * k.dir < (k.y + 12 * k.dir) * k.dir) inside++; // a kiosk body
      }
    });
    expect(seen).toBeGreaterThan(800); expect(inside).toBe(0);
  });
});

describe('baggage drop', () => {
  it('is unused until built, then about half of the passengers check a bag and pay for it', () => {
    const count = (up: Record<string, number>) => {
      const w = mk(0, { desk: 4, kiosk: 2, lane: 3, gate: 3, van: 1, vanRate: 6, taxiRate: 8, ...up }); let joined = 0, checked = 0;
      const join = w.joinBag; w.joinBag = p => { joined++; join(p); };
      w.hooks = { ...w.hooks, earn(n, st) { if (st === 'check' && Math.abs(n - w.st.feeCheck) < 1e-9) checked++; } }; run(w, 900);
      return { joined, checked, bag: w.bag };
    };
    const none = count({}), some = count({ bag: 2 });
    expect(none.joined).toBe(0); expect(none.bag).toBeNull();
    expect(some.checked).toBeGreaterThan(50); expect(some.joined / some.checked).toBeGreaterThan(.35); expect(some.joined / some.checked).toBeLessThan(.75);
  });
  it('speed and instant levels shorten the service and the counters are capped by the airport', () => {
    const a = derive({ bag: 1 }, AIRPORTS[0]), b = derive({ bag: 1, bagSpeed: 20, bagQuick: 20 }, AIRPORTS[0]);
    expect(b.bagT).toBeLessThan(a.bagT * .5); expect(b.inst.bag).toBeCloseTo(.2);
    for (const air of AIRPORTS) expect(maxLevel(UPGRADES.find(u => u.id === 'bag')!, air), air.id).toBe(air.slots.bags);
  });
  it('bag upgrades wait for the first counter', () => {
    const g = new GameStore(mem()); g.save.coins = 1e9; g.save.airports.pinewood.pax = 2000;
    expect(g.upgradeState('bagSpeed').locked).toBe(true); expect(g.buy('bagSpeed')).toBe(false); expect(g.buy('bag')).toBe(true); expect(g.buy('bagSpeed')).toBe(true);
  });
  it('every hall has room for its bag drop under the desks and inside the terminal', () => {
    for (const a of AIRPORTS) {
      const l = mk(a.idx, {}).lay, deskEnd = Math.max(...l.chkIsles.map(r => r.y1)), bag = l.bagIsles[0];
      expect(bag.y0, a.id).toBeGreaterThan(deskEnd + 60); expect(bag.y1 + 20, a.id).toBeLessThanOrEqual(l.term.y1); expect(l.bags.length, a.id).toBe(a.slots.bags);
    }
  });
});
describe('baggage claim', () => {
  const claimUp = { transfer: 1, xferRate: 15, xferSize: 10, desk: 2, lane: 2, gate: 2 };
  it('about 40% of connecting passengers end their trip at the belt, pay, and leave', () => {
    const w = mk(0, { ...claimUp, claim: 1 }); let toClaim = 0, toSec = 0, claims = 0;
    const jc = w.joinClaim, js = w.joinSec; w.joinClaim = p => { if (p.transfer) toClaim++; jc(p); }; w.joinSec = p => { if (p.transfer) toSec++; js(p); };
    let most = 0; w.hooks = { ...w.hooks, track(m: string) { if (m === 'claims') claims++; } }; run(w, 1500, () => { most = Math.max(most, w.claim?.srv.filter(s => s.cur).length ?? 0); });
    expect(most, 'passengers collecting at the same belt').toBeGreaterThanOrEqual(3);
    expect(toClaim + toSec).toBeGreaterThan(30); expect(toClaim / (toClaim + toSec)).toBeGreaterThan(.2); expect(toClaim / (toClaim + toSec)).toBeLessThan(.6);
    expect(claims).toBeGreaterThan(toClaim * .6); expect(w.ap.byStation.gate).toBeGreaterThan(0);
  });
  it('without a belt everyone still goes back through security', () => {
    const w = mk(0, claimUp); let toClaim = 0; const jc = w.joinClaim; w.joinClaim = p => { if (p.transfer) toClaim++; jc(p); }; run(w, 900);
    expect(toClaim).toBe(0); expect(w.claim).toBeNull();
  });
  it('nobody on the way to or from the belt walks through the lanes, desks or bag counters', () => {
    for (const idx of [0, 1, 3]) {
      const a = AIRPORTS[idx], w = mk(idx, { ...claimUp, claim: 1, lane: Math.min(3, a.slots.lanes - 1), kiosk: 1 }), l = w.lay; let inside = 0, seen = 0;
      run(w, 1500, () => {
        for (const p of w.pax) {
          if (!(p.transfer && p.noPat)) continue; seen++;
          for (const r of [...l.chkIsles, ...l.bagIsles]) if (p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1) inside++;
          for (const ln of l.lanes.slice(0, w.sec.srv.length)) if (p.x > ln.x - 4 && p.x < ln.x + 104 && p.y > ln.y - 22 && p.y < ln.y + 26) inside++;
        }
      });
      expect(seen, a.id).toBeGreaterThan(100); expect(inside, a.id).toBe(0);
    }
  });
  it('every hall puts the belts below the last lane and above the exit corridor', () => {
    for (const a of AIRPORTS) {
      const l = mk(a.idx, {}).lay, lastLane = Math.max(...l.lanes.map(p => p.y), l.priLane.y);
      expect(l.claims.length, a.id).toBe(a.slots.claims); expect(l.claimY - lastLane, a.id).toBeGreaterThanOrEqual(100); expect(l.claimY + 56, a.id).toBeLessThan(l.exitY - 10); expect(l.exitY, a.id).toBeLessThan(l.term.y1);
    }
  });
  it('claim upgrades wait for the first belt, but not for the transfer hub', () => {
    const g = new GameStore(mem()); g.save.coins = 1e12; g.save.airports.pinewood.pax = 5000;
    expect(g.upgradeState('claimSpeed').locked).toBe(true); expect(g.buy('claimSpeed')).toBe(false);
    expect(g.upgradeState('claim').locked).toBe(false); expect(g.buy('claim')).toBe(true);
    expect(g.upgradeState('claimSpeed').locked).toBe(false); expect(g.buy('claimSpeed')).toBe(true);
  });
});
describe('arrivals on every flight', () => {
  it('every landing deplanes before it boards, and the arrivals walk out when there is no claim', () => {
    const w = mk(0, { gate: 2, desk: 2, lane: 2, taxiRate: 8, taxiSize: 6 }); const order = new Map<string, string[]>(); let out = 0;
    w.hooks = { ...w.hooks, track() {} };
    run(w, 1500, () => { for (const g of w.gates) { const s = order.get(g.name) ?? []; if (s[s.length - 1] !== g.state) { s.push(g.state); order.set(g.name, s); } } for (const p of w.pax) if (p.leaving === undefined && p.noPat && !p.transfer && p.y > w.lay.exitY - 60) out++; });
    for (const [name, seq] of order) { const i = seq.indexOf('deplane'); expect(i, name).toBeGreaterThan(0); expect(seq[i - 1], name).toBe('arriving'); expect(seq[i + 1], name).toBe('boarding'); }
    expect(w.gates.reduce((a, g) => a + g.arrived, 0)).toBeGreaterThan(10); expect(out).toBeGreaterThan(0);
  });
  it('with a baggage claim they collect a bag and pay for it', () => {
    const w = mk(0, { gate: 2, desk: 2, lane: 2, taxiRate: 8, taxiSize: 6, transfer: 1, claim: 1 }); let fromGates = 0, claims = 0;
    const jc = w.joinClaim; w.joinClaim = p => { if (!p.transfer) fromGates++; jc(p); };
    w.hooks = { ...w.hooks, track(m: string) { if (m === 'claims') claims++; } }; run(w, 1500);
    expect(fromGates).toBeGreaterThan(10); expect(claims).toBeGreaterThan(fromGates * .6);
  });
});

describe('international flights', () => {
  it('need every regular gate, the terminal and a level, then open wide-body gates', () => {
    const g = new GameStore(mem()); g.save.coins = 1e13; g.save.achievements = ACH.map(a => a.id); g.save.airports.harbor.unlocked = true; g.save.airports.harbor.pax = 99999; g.switchAirport('harbor');
    expect(g.upgradeState('customs').locked).toBe(true); expect(g.buy('customs')).toBe(false); expect(g.upgradeState('intlGate').locked).toBe(true);
    for (let i = 0; i < 40; i++) g.buy('gate', true);
    expect(g.buy('customs')).toBe(true); expect(g.upgradeState('intlGate').locked).toBe(false); expect(g.buy('intlGate')).toBe(true); expect(g.buy('intlGate')).toBe(false);
    expect(g.world.gates.map(x => x.name)).toContain('I1');
    expect(upgradesFor(AIRPORTS[0]).some(u => u.id === 'customs'), 'Pinewood has no international gates').toBe(false);
  });
  it('an international flight has twice the seats, a wide-body plane and pays much more per flight', () => {
    const idx = AIRPORTS.findIndex(a => a.id === 'harbor'), a = AIRPORTS[idx];
    const w = mk(idx, { gate: a.slots.gates - a.slots.intl - 1, customs: 1, intlGate: 1, desk: 3, lane: 3, kiosk: 2, taxiRate: 12, taxiSize: 10, van: 1, vanRate: 10, vanSize: 10, sched: 4 });
    const i1 = w.gates.find(g => g.name === 'I1')!; expect(i1.intl).toBe(true);
    let seats = 0, kind = '', flights = 0;
    w.hooks = { ...w.hooks, track(m: string) { if (m === 'flight') flights++; } };
    run(w, 2400, () => { if (i1.state === 'boarding' && i1.cap > seats) { seats = i1.cap; kind = i1.kind; } });
    expect(seats).toBe(w.st.cap * 2); expect(kind).toBe('wide'); expect(flights).toBeGreaterThan(3);
  });
});
describe('flight boards', () => {
  it('list boarding flights first and landings first, with a flight number, a city and a gate', () => {
    const w = mk(0, { gate: 3, desk: 2, lane: 2, taxiRate: 8, taxiSize: 6, transfer: 1 }); const dep = new Set<string>(), arr = new Set<string>(); let ordered = true;
    run(w, 1500, () => {
      const d = departureRows(w), a = arrivalRows(w);
      for (const r of d) { dep.add(r.status); expect(r.no).toMatch(/^[A-Z]{2} \d{3}$/); expect(r.city.length).toBeGreaterThan(2); expect(w.gates.some(g => g.name === r.gate)).toBe(true); }
      for (const r of a) arr.add(r.status);
      const boarding = d.findIndex(r => r.status === 'BOARDING'), gone = d.findIndex(r => r.status === 'DEPARTED');
      if (boarding >= 0 && gone >= 0 && boarding > gone) ordered = false;
    });
    expect(ordered).toBe(true); expect(dep.has('BOARDING')).toBe(true); expect(dep.has('DEPARTED')).toBe(true); expect(arr.has('LANDED')).toBe(true);
    expect(departureRows(w, 2).length).toBeLessThanOrEqual(2);
  }, 60000);
});
describe('decor', () => {
  it('every airport has room for every kind, on free plaza ground away from the walking lines', () => {
    for (const a of AIRPORTS) {
      const l = mk(a.idx, {}).lay;
      for (const d of DECOR) {
        const spots = l.decor.filter(s => s.id === d.id);
        expect(spots.length, `${a.id} ${d.id}`).toBeGreaterThan(0); expect(spots.length).toBe(decorRoom(a, d.id)); expect(maxLevel(UPGRADES.find(u => u.id === d.id)!, a)).toBe(spots.length);
        expect(spots.map(s => s.n)).toEqual(spots.map((_, i) => i));
      }
      for (const s of l.decor) {
        const rects = [l.boards.dep, l.boards.arr];
        expect(s.y, a.id).toBeGreaterThan(l.term.y0 + 100); expect(s.y, a.id).toBeLessThan(l.term.y1 - 100);
        if (s.area === 'plaza') { expect(s.x, a.id).toBeGreaterThan(l.zone.sec + 60); expect(s.x, a.id).toBeLessThan(l.term.x1); for (const pr of l.piers) expect(Math.abs(s.y - pr.y), `${a.id} clear of the pier corridor`).toBeGreaterThan(40); }
        if (s.area === 'hall') { expect(s.x, a.id).toBeGreaterThan(l.term.x0); expect(s.x, a.id).toBeLessThan(l.zone.chk); for (const d of l.doors) expect(Math.abs(s.y - d), `${a.id} hall piece clear of a door`).toBeGreaterThan(80); }
        if (s.area === 'gate') { expect(s.x, a.id).toBeGreaterThan(l.term.x1); expect(s.x, a.id).toBeLessThan(l.term.x1 + 45); }
        for (const r of rects) expect(s.x > r.x0 - 30 && s.x < r.x1 + 30 && s.y > r.y0 - 30 && s.y < r.y1 + 30, `${a.id} ${s.area} piece on a wall board`).toBe(false);
        for (const k of l.kiosks) expect(Math.hypot(s.x - k.x, s.y - k.y), `${a.id} piece beside a kiosk`).toBeGreaterThan(40);
      }
      const areas = new Set(l.decor.map(s => s.area)); expect(areas.has('plaza') && areas.has('hall'), `${a.id} spreads beyond the plaza`).toBe(true);
      if (a.plan === 'ring') expect(areas.has('atrium'), a.id).toBe(true);
      if (!a.plan || a.plan === 'linear' || a.plan === 'twin' || a.plan === 'comb') expect(areas.has('gate'), a.id).toBe(true);
    }
  });
  it('each piece adds income, patience and satisfaction; the bigger the piece the more it gives', () => {
    const base = derive({}, AIRPORTS[0]), some = derive({ plants: 2, fountain: 1, statue: 1, aquarium: 1 }, AIRPORTS[0]);
    expect(some.perkMul).toBeGreaterThan(base.perkMul * 1.08); expect(some.patience).toBeGreaterThan(base.patience * 1.06); expect(some.decorHappy).toBeGreaterThan(8); expect(base.decorHappy).toBe(0);
    expect(derive({ aquarium: 1 }, AIRPORTS[0]).perkMul).toBeGreaterThan(derive({ plants: 1 }, AIRPORTS[0]).perkMul);
  });
  it('passengers in a busy hall stay happier with decor, and the pieces can be bought only up to the room', () => {
    const sat = (up: Record<string, number>) => { const w = mk(0, { desk: 1, lane: 1, gate: 1, taxiRate: 12, taxiSize: 10, ...up }); run(w, 900); return w.ap.sat; };
    const room = decorRoom(AIRPORTS[0], 'plants'), all = { plants: room, fountain: decorRoom(AIRPORTS[0], 'fountain'), statue: decorRoom(AIRPORTS[0], 'statue'), aquarium: decorRoom(AIRPORTS[0], 'aquarium') };
    expect(sat(all)).toBeGreaterThan(sat({}));
    const g = new GameStore(mem()); g.save.coins = 1e12; g.save.airports.pinewood.pax = 99999;
    for (let i = 0; i < room; i++) expect(g.buy('plants', true)).toBe(true);
    expect(g.buy('plants', true)).toBe(false); expect(g.upLevel('plants')).toBe(room);
  });
});