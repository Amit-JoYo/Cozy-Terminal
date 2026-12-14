import { clamp, dist, intIn } from './util';
import { doorPt, follow, gqSlot, inboundPath, newPlane, outboundPath, P, pushbackPath, rotPt, seatX, seatY, standC } from './planes';
import { ARRIVAL_LOAD, INTL_CAP_MUL, INTL_FARE_MUL, INTL_WAIT_MUL, PLANE_SCALE, TERMINATE_CHANCE, seatMul, lv } from './stats';
import { newFlight } from './flightdata';
import type { Gate, Pax } from './types';
import type { World } from './world';
import { t } from '../i18n';

export const LIVERY = ['#1F7A8C', '#F2A541', '#C8472F', '#6A4C93', '#2E8B57', '#1982C4'];

function makeOrder(w: World, cap: number): number[] {
  const a = [...Array(cap).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = intIn(w.rng, 0, i);[a[i], a[j]] = [a[j], a[i]]; }
  if (lv(w.ap.up, 'zones')) a.sort((x, y) => Math.floor(y / 4) - Math.floor(x / 4));
  return a;
}
function depart(w: World, g: Gate, after: () => void) {
  w.hooks.sfx('jet');
  follow(g.plane!, pushbackPath(w.lay, g), { rev: true, done: pl => {
    g.plane = null; after();
    follow(pl, outboundPath(w.lay, g), { free: true, done: q => { q.dead = true; } });
  } });
}
function pay(w: World, p: Pax, g: Gate) {
  const q = clamp(1 - Math.max(0, p.age - 80) / 200, .5, 1), c = standC(w.lay, g);
  const lucky = w.rng() < w.st.lucky, fare = w.st.fare * seatMul(w.st, p.seat) * q * (p.transfer ? 1.15 : 1) * (lucky ? 5 : 1) * (g.intl ? INTL_FARE_MUL : 1);
  w.pay(fare, 'gate', c.x, c.y, lucky ? '#d4a017' : seatMul(w.st, p.seat) > 1 ? '#6a4c93' : '#9a5b00'); if (p.transfer) w.hooks.track('transfer');
  w.hooks.sfx('coin'); w.served(p.age, q);
}
function enterCabin(p: Pax, g: Gate) { p.dead = true; p.boarding = null; g.walking--; Object.assign(p, { cs: 'aisle', cx: 250, cy: 90 }); g.cab.push(p); }
function cabinStep(w: World, g: Gate, dt: number) {
  let ahead: Pax | null = null;
  for (const c of g.cab) {
    c.age += dt;
    if (c.cs === 'aisle') {
      const tx = seatX(c.seat, g.cap / 4), maxX = ahead ? ahead.cx! - 15 : 1e9, nx = Math.min(tx, c.cx! + 60 * dt, maxX);
      if (nx > c.cx!) c.cx = nx;
      if (c.cx! >= tx - .5) { c.cs = 'stow'; c.ts = .9; }
      ahead = c;
    } else if (c.cs === 'stow') { c.ts! -= dt; if (c.ts! <= 0) c.cs = 'seatin'; ahead = c; }
    else if (c.cs === 'seatin') {
      const ty = seatY(c.seat), d = ty - c.cy!, stp = 55 * dt;
      if (Math.abs(d) <= stp) { c.cy = ty; c.cs = 'seated'; g.seated++; pay(w, c, g); } else c.cy! += Math.sign(d) * stp;
    }
  }
}

const seatsFor = (w: World, g: Gate) => g.intl ? w.st.cap * INTL_CAP_MUL : w.st.cap;
/** The aircraft is empty of arrivals: the next flight starts boarding. */
function startBoarding(w: World, g: Gate) {
  const cap = seatsFor(w, g);
  Object.assign(g, { state: 'boarding', t: 8 + cap, called: 0, seated: 0, cap, call: 0, cab: [], scanning: null }); g.order = makeOrder(w, cap);
}
/** Everyone on a landing flight gets off first: they use the baggage claim when there is one, otherwise they just walk out. */
function startDeplaning(w: World, g: Gate) {
  const n = Math.max(1, Math.round(seatsFor(w, g) * ARRIVAL_LOAD)), f = g.flight!;
  Object.assign(g, { state: 'deplane', n, arrived: n, emit: .3, party: w.newParty(n) });
  w.say(n === 1 ? t('Flight {no} from {city} landed with 1 passenger', { no: f.no, city: t(f.city) }) : t('Flight {no} from {city} landed with {n} passengers', { no: f.no, city: t(f.city), n }));
}

/** Gate cycle: away -> arriving -> deplane -> boarding -> closing -> pushback -> away. Storms hold landings and departures. */
export function runGates(w: World, dt: number) {
  const { lay, st } = w;
  for (const g of w.gates) {
    g.t -= dt;
    g.br = clamp(g.br + (g.state === 'boarding' || g.state === 'deplane' ? 1.2 : -1.2) * dt, 0, 1);
    if (g.state === 'away') {
      if (w.storm) { g.t = Math.max(g.t, 1 + g.i * 3); continue; }
      if (g.t <= 0) {
        const kind = g.intl ? 'wide' : st.kind;
        g.state = 'arriving'; g.kind = kind; g.scale = PLANE_SCALE[kind]; g.flight = newFlight(w.rng, !!g.intl); g.outbound = newFlight(w.rng, !!g.intl); w.hooks.sfx('jet');
        g.plane = newPlane(LIVERY[g.i % LIVERY.length], inboundPath(lay, g), () => startDeplaning(w, g), kind);
        w.planes.push(g.plane);
      }
    } else if (g.state === 'deplane') {
      if (g.br < 1) continue;
      g.emit -= dt;
      if (g.n > 0 && g.emit <= 0) {
        const d = doorPt(lay, g), p = w.newPax(d.x, d.y, g.party!, false), off = [rotPt(lay, g), P(lay, g, 60, -50), P(lay, g, 60, -8)];
        p.noPat = true;
        if (w.claim) w.walk(p, [...off, ...w.claimRoute(g)], w.joinClaim); else w.walk(p, [...off, ...w.exitRoute(g)], q => { q.dead = true; });
        w.pax.push(p); g.n--; g.emit = .3;
      }
      if (g.n === 0 && g.emit < -1.2) startBoarding(w, g);
    } else if (g.state === 'boarding') {
      if (g.br < 1) continue;
      g.call -= dt;
      const open = g.t > 0 || (g.called === 0 && g.t > -20); // an empty gate waits a little longer for passengers
      if (open && g.called < g.cap && g.hall.length && g.gq.length < 5 && g.call <= 0) {
        const p = g.hall.shift()!; p.st = 'gq'; p.seat = g.order[g.called++]; g.gq.push(p); g.call = .35;
      }
      if (!g.scanning && g.gq.length && dist(g.gq[0], gqSlot(lay, g, 0)) < 5) { g.scanning = g.gq[0]; g.scan = w.rng() < st.inst.gate ? .05 : st.agentT; if (g.scan < .1) w.floater(g.gq[0].x, g.gq[0].y - 14, t('zip'), '#2e8b57'); }
      if (g.scanning) {
        g.scan -= dt;
        if (g.scan <= 0) {
          const p = g.scanning; g.scanning = null; g.gq.shift(); p.boarding = g; g.walking++;
          w.walk(p, [P(lay, g, 60, -50), rotPt(lay, g), doorPt(lay, g)], q => enterCabin(q, g));
        }
      }
      cabinStep(w, g, dt);
      const busy = g.gq.length || g.walking > 0 || g.cab.some(c => c.cs !== 'seated');
      if ((!open || g.seated >= g.cap) && !busy) { g.state = 'closing'; w.hooks.track('flight'); { const f = g.outbound; w.say(f ? (g.seated === 1 ? t('Flight {no} to {city} is departing with 1 passenger', { no: f.no, city: t(f.city) }) : t('Flight {no} to {city} is departing with {n} passengers', { no: f.no, city: t(f.city), n: g.seated })) : t('Flight from {name} departing with {n} passengers', { name: g.name, n: g.seated })); } w.hooks.sfx('chime'); }
    } else if (g.state === 'closing') {
      if (g.br <= 0 && !w.storm) { g.state = 'pushback'; depart(w, g, () => { g.state = 'away'; g.t = st.gateWait * (g.intl ? INTL_WAIT_MUL : 1); }); }
    }
  }
}

/** Connecting flights at the transfer stand: passengers skip check-in but still go through security. */
export function runArrival(w: World, dt: number) {
  const a = w.arrival; if (!a) return;
  const { lay } = w;
  a.t -= dt; a.br = clamp(a.br + (a.state === 'deplane' ? 1.2 : -1.2) * dt, 0, 1);
  if (a.state === 'away') {
    if (w.storm) { a.t = Math.max(a.t, 1 + a.i * 3); return; }
    if (a.t <= 0) {
      a.state = 'arriving'; a.kind = w.st.kind; a.scale = PLANE_SCALE[a.kind]; w.hooks.sfx('jet');
      a.flight = newFlight(w.rng, true);
      a.plane = newPlane(LIVERY[5], inboundPath(lay, a), () => {
        const ar = w.st.arr.xfer; a.state = 'deplane'; a.n = Math.max(1, Math.round(intIn(w.rng, ar.min, ar.max) * ar.size)); a.emit = .3; a.party = w.newParty(a.n);
        w.say(t('Connecting flight parked at A1: {n} transfer passengers', { n: a.n })); w.hooks.toast(t('Connecting flight arrived with {n} passengers', { n: a.n })); w.hooks.sfx('chime');
      }, a.kind);
      w.planes.push(a.plane);
    }
  } else if (a.state === 'deplane') {
    if (a.br < 1) return;
    a.emit -= dt;
    if (a.n > 0 && a.emit <= 0) {
      const d = doorPt(lay, a), p = w.newPax(d.x, d.y, a.party!, true);
      const off = [rotPt(lay, a), P(lay, a, 60, -50), P(lay, a, 60, -8)];
      if (w.claim && w.rng() < TERMINATE_CHANCE) { p.noPat = true; w.walk(p, [...off, ...w.claimRoute(a)], w.joinClaim); }   // this trip ends here: collect the bag and go home
      else w.walk(p, [...off, ...w.transferRoute(a)], w.joinSec);
      w.pax.push(p); a.n--; a.emit = .45;
    }
    if (a.n === 0 && a.emit < -1.2) a.state = 'closing';
  } else if (a.state === 'closing') {
    if (a.br <= 0 && !w.storm) { a.state = 'pushback'; depart(w, a, () => { a.state = 'away'; a.t = w.st.arr.xfer.every * (.9 + w.rng() * .2); }); }
  }
}
