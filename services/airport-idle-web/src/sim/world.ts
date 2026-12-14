import { AirportDef, DAY_LEN, SHOPS, Station } from './config';
import { buildLayout, Layout, Pt, Rect } from './layout';
import { derive, lv, Stats, termLevel, BAG_CHANCE, CLAIM_SPOTS, SHOP_CHANCE } from './stats';
import { clamp, dist, intIn, Rng, rndIn } from './util';
import type { ActiveEvent, AirportSave, EventKind, Train, DayReport, Floater, Gate, Party, Pax, Plane, Pool, PoolKind, SfxName, Srv, Vehicle } from './types';
import { gqSlot, hallSlot, stepPlanes } from './planes';
import { ringFromGate, ringToHall } from './ring';
import { runArrival, runGates } from './flights';
import { t } from '../i18n';

export interface Hooks {
  earn(n: number, st: Station): void;
  served(): void;
  toast(msg: string): void;
  sfx(n: SfxName): void;
  dayEnd(r: DayReport): void;
  track(metric: string, n?: number): void;
}
export const noHooks: Hooks = { earn() {}, served() {}, toast() {}, sfx() {}, dayEnd() {}, track() {} };

export const PCOLS = ['#E07A5F', '#3D405B', '#81B29A', '#E9A23B', '#6A4C93', '#1982C4', '#7BA428', '#D1495B', '#4D908E'];
const VT = {
  car: { w: 24, h: 44, min: 1, max: 3, cols: ['#c8472f', '#3d405b', '#2f6f8f', '#6b8e5a', '#8c8c8c', '#a0522d'] },
  taxi: { w: 24, h: 44, min: 1, max: 2, cols: ['#f2c230'] },
  van: { w: 28, h: 60, min: 3, max: 6, cols: ['#f4f4f0'] },
  bus: { w: 32, h: 96, min: 7, max: 12, cols: ['#1F7A8C'] },
};
/** One literal key per vehicle and number so each language can word them properly. */
function dropOff(type: keyof typeof VT, n: number): string {
  if (n === 1) {
    switch (type) {
      case 'car': return t('A car dropped off 1 passenger');
      case 'taxi': return t('A taxi dropped off 1 passenger');
      case 'van': return t('A minibus dropped off 1 passenger');
      default: return t('An airport bus dropped off 1 passenger');
    }
  }
  switch (type) {
    case 'car': return t('A car dropped off {n} passengers', { n });
    case 'taxi': return t('A taxi dropped off {n} passengers', { n });
    case 'van': return t('A minibus dropped off {n} passengers', { n });
    default: return t('An airport bus dropped off {n} passengers', { n });
  }
}
const EVENT_DUR: Record<EventKind, number> = { storm: 25, rush: 30, strike: 25 };
const eventText = (kind: EventKind) => kind === 'storm' ? t('Storm warning: the runway is closed for a while')
  : kind === 'rush' ? t('Rush hour: lots of passengers are arriving') : t('Staff break: one desk or lane is closed for a while');

/** Snake queue slot: rows of `len` people that alternate direction, starting at head `h`. */
export const serp = (h: Pt, len: number, sp: number, rsp: number, max: number) => (i: number, p?: Pax): Pt => {
  i = Math.min(i, max - 1); const r = Math.floor(i / len), k = i % len;
  return { x: h.x - (r % 2 ? len - 1 - k : k) * sp, y: h.y + r * rsp + (p ? p.j * .25 : 0) };
};
const mkSrv = (x: number, y: number, spot: Pt): Srv => ({ x, y, spot, cur: null, inb: null, t: 0, dur: 1, down: 0 });
const active = (pl: Pool) => pl.srv.filter(s => s.down <= 0).length;
export const busy = (pl: Pool) => pl.srv.reduce((a, s) => a + (s.cur || s.inb ? 1 : 0), 0);
export const load = (pl: Pool) => pl.q.length + busy(pl);
export const estWait = (pl: Pool) => (load(pl) + 1) / Math.max(1, active(pl)) * pl.svc(pl.srv[0]);

export class World {
  lay: Layout; st: Stats;
  pax: Pax[] = []; gates: Gate[] = []; vehicles: Vehicle[] = []; floaters: Floater[] = []; planes: Plane[] = [];
  feed: { d: number; t: number; msg: string }[] = []; feedVer = 0;
  chk: Pool; kiosks: Pool[] = []; bag: Pool | null = null; claim: Pool | null = null; sec: Pool; pri: Pool | null = null; shops: Pool[] = [];
  arrival: Gate | null = null; event: ActiveEvent | null = null; boost = 1; // boost: temporary income multiplier from the Double Income consumable
  bays: { y: number; veh: Vehicle | null }[];
  trains: Train[] = []; private chT: Record<string, number> = { taxi: 1, van: 6, bus: 12, train: 20 }; private rateAcc = 0; private rateT = 0; private pid = 0; private partyId = 0;

  constructor(public def: AirportDef, public ap: AirportSave, public hooks: Hooks = noHooks, public rng: Rng = Math.random, public perks: Record<string, number> = {}) {
    this.lay = buildLayout(def); this.st = derive(ap.up, def, perks);
    this.bays = this.lay.bays.map(y => ({ y, veh: null }));
    this.chk = this.mkPool('chk', 'check', { slot: serp(this.lay.chkHead, 8, 16, 17, 120), svc: () => this.st.checkT, inst: () => this.st.inst.chk, next: p => this.afterCheck(p, this.st.feeCheck) });
    this.sec = this.mkPool('sec', 'sec', { slot: serp(this.lay.secHead, 8, 15, 17, 240), svc: () => this.st.scanT, inst: () => this.st.inst.sec, next: (p, s) => this.afterScan(p, s, this.st.feeSec) });
    this.sync();
  }
  get level() { return termLevel(this.ap.pax, this.def); }
  get storm() { return this.event?.kind === 'storm'; }

  private mkPool(kind: PoolKind, station: Station, o: Pick<Pool, 'slot' | 'svc' | 'next'> & Partial<Pool>): Pool {
    return { kind, station, q: [], srv: [], pat: kind !== 'shop', ...o };
  }
  /** Re-derive stats and build any station the upgrades now allow. Call after every purchase. */
  sync() {
    const { lay, ap, def } = this; this.st = derive(ap.up, def, this.perks); const st = this.st;
    while (this.chk.srv.length < st.nDesks) { const d = lay.desks[this.chk.srv.length]; this.chk.srv.push(mkSrv(d.x, d.y, { x: d.x - 17, y: d.y })); }
    while (this.kiosks.length < st.nKiosks) {
      const { x, y, dir } = lay.kiosks[this.kiosks.length];
      const k = this.mkPool('kiosk', 'check', { slot: (i, p) => ({ x: x + (p ? p.j * .4 : 0), y: y + dir * (34 + Math.min(i, 9) * 15) }),
        svc: () => this.st.kioskT, inst: () => this.st.inst.chk, next: p => this.afterCheck(p, this.st.feeCheck) });
      k.srv.push(mkSrv(x, y, { x, y: y + 18 * dir })); this.kiosks.push(k);
    }
    if (st.nBags > 0 && !this.bag) this.bag = this.mkPool('bag', 'check', { slot: serp(lay.bagHead, 8, 16, 17, 40), svc: () => this.st.bagT, inst: () => this.st.inst.bag, next: (p, s) => this.afterBag(p, s) });
    if (st.nClaims > 0 && !this.claim) {
      const y = lay.claimY;
      this.claim = this.mkPool('claim', 'gate', { pat: false, slot: (i, p) => ({ x: 1096 - (i % 3) * 14 + (p ? p.j * .3 : 0), y: y - 44 + Math.floor(Math.min(i, 23) / 3) * 16 }),
        svc: () => this.st.claimT, inst: () => this.st.inst.claim, next: (p, s) => this.afterClaim(p, s) });
    }
    // everyone waits at the belt at the same time, on both sides of it: only the bag has to arrive
    while (this.claim && this.claim.srv.length < st.nClaims * CLAIM_SPOTS) {
      const i = this.claim.srv.length, c = lay.claims[Math.floor(i / CLAIM_SPOTS)], j = i % CLAIM_SPOTS, x = c.x + (j < CLAIM_SPOTS / 2 ? 26 : -26), y = c.y + (j % (CLAIM_SPOTS / 2) - 1.5) * 24;
      this.claim.srv.push(mkSrv(x, y, { x, y }));
    }
    while (this.bag && this.bag.srv.length < st.nBags) { const d = lay.bags[this.bag.srv.length]; this.bag.srv.push(mkSrv(d.x, d.y, { x: d.x - 17, y: d.y })); }
    while (this.sec.srv.length < st.nLanes) { const ln = lay.lanes[this.sec.srv.length]; this.sec.srv.push(mkSrv(ln.x, ln.y, { x: ln.x - 8, y: ln.y + 12 })); }
    if (st.priority && !this.pri) {
      const { x: lx, y } = lay.priLane;
      this.pri = this.mkPool('pri', 'sec', { slot: (i, p) => ({ x: lx - 22 - Math.min(i, 8) * 15, y: y + 12 + (p ? p.j * .25 : 0) }),
        svc: () => this.st.priT, inst: () => this.st.inst.sec, next: (p, s) => this.afterScan(p, s, this.st.feePri) });
      this.pri.srv.push(mkSrv(lx, y, { x: lx - 8, y: y + 12 }));
    }
    for (const sl of lay.shops) if (lv(ap.up, sl.def.id) > 0 && !this.shops.some(s => s.def === sl.def)) {
      const dir = sl.top ? 1 : -1;
      const sp = this.mkPool('shop', 'shop', { def: sl.def, pat: false, slot: (i, p) => ({ x: sl.x + (p ? p.j * .5 : 0), y: sl.fy + dir * (12 + Math.min(i, 7) * 15) }),
        svc: () => sl.def.svc * this.st.shopSvcMul, inst: () => this.st.inst.shop, next: p => this.shopDone(p) });
      sp.srv.push(mkSrv(sl.x, sl.fy, { x: sl.x, y: sl.fy })); this.shops.push(sp);
    }
    while (this.gates.length < st.nGates) {
      const i = this.gates.length;
      this.gates.push(this.mkGate(lay.stands[i], 1 + i * 5));
    }
    const ts = lay.stands.find(s => s.transfer);
    if (lv(ap.up, 'transfer') > 0 && !this.arrival && ts) this.arrival = this.mkGate(ts, 20);
  }
  private mkGate(s: Pick<Gate, 'i' | 'name' | 'gx' | 'top' | 'transfer' | 'py' | 'lane' | 'outer' | 'intl' | 'ox' | 'oy' | 'ang'>, t: number): Gate {
    return { ...s, hall: [], gq: [], cab: [], coming: 0, state: 'away', t, plane: null, br: 0, called: 0, seated: 0, cap: 12, order: [], call: 0, scanning: null, scan: 0, n: 0, emit: 0, party: null, kind: 'narrow', scale: 1, walking: 0, flight: null, outbound: null, arrived: 0 };
  }

  /* ----- helpers shared with flights.ts ----- */
  say(msg: string) { this.feed.unshift({ d: this.ap.day, t: Math.floor(this.ap.dayT), msg }); this.feed.length = Math.min(this.feed.length, 8); this.feedVer++; }
  floater(x: number, y: number, txt: string, col: string) { if (this.floaters.length < 40) this.floaters.push({ x, y, txt, col, life: 1.3 }); }
  newParty(size: number): Party { return { id: this.partyId++, size, col: PCOLS[intIn(this.rng, 0, PCOLS.length - 1)], chk: null }; }
  newPax(x: number, y: number, party: Party, transfer: boolean): Pax {
    const r = this.rng;
    return { id: this.pid++, x, y, party, transfer, st: 'walk', route: [], done: null, qt: 0, age: 0, srv: null, pool: null, gate: null, j: rndIn(r, -5, 5), ph: rndIn(r, 0, 6),
      col: party.col, seat: 0, shopper: r() < SHOP_CHANCE * (transfer ? 1.5 : 1), vip: r() < this.st.priorityChance };
  }
  walk(p: Pax, pts: Pt[], done: ((p: Pax) => void) | null) { p.st = 'walk'; p.route = pts; p.done = done; }
  /** Pay a station fee for one passenger: global coins, airport stats and a little floating number. */
  pay(n: number, st: Station, x: number, y: number, col = '#9a5b00') {
    n *= this.st.perkMul * this.boost; const ap = this.ap; ap.coins += n; ap.today.coins += n; ap.byStation[st] = (ap.byStation[st] ?? 0) + n; this.rateAcc += n;
    this.hooks.earn(n, st); this.floater(x, y, '+' + (n >= 10 ? Math.round(n) : n.toFixed(1)), col);
  }
  /** One passenger finished the whole trip (seated on a plane). */
  served(age: number, fareQ: number) {
    const ap = this.ap, lvl = this.level;
    this.hooks.track('pax'); if (this.storm) this.hooks.track('stormPax'); if (this.event?.kind === 'rush') this.hooks.track('rushPax');
    ap.pax++; ap.today.pax++; ap.today.wait += age; ap.sat = clamp(ap.sat + (clamp(100 * fareQ + this.st.decorHappy, 0, 100) - ap.sat) * .04, 0, 100); this.hooks.served();
    if (this.level > lvl) { this.hooks.toast(t('{name} reached terminal level {level}! New builds unlocked.', { name: t(this.def.name), level: this.level })); this.hooks.sfx('levelup'); }
  }
  private enqueue(p: Pax, pl: Pool) { pl.q.push(p); p.pool = pl; p.qt = 0; p.st = 'q'; }
  private missed(p: Pax) { this.hooks.track('missed'); const ap = this.ap; ap.today.missed++; ap.sat = clamp(ap.sat - ap.sat * .08, 0, 100); this.floater(p.x, p.y - 10, '!', '#C8472F'); }
  private pierExit = (p: Pax): Pt[] => {
    const { lay } = this; if (p.x <= lay.pier.x0 + 4) return [];
    const py = lay.piers.reduce((a, b) => Math.abs(b.y - p.y) < Math.abs(a.y - p.y) ? b : a).y;
    return [{ x: p.x, y: py + p.j }, { x: lay.pier.x0 - 12, y: py + p.j }];
  };

  /* ----- routing: check-in -> security -> (shop) -> gate ----- */
  /** Each passenger picks the quickest check-in option right now (groups may split up rather than all queue at one place). */
  joinChk = (p: Pax) => {
    const opts = [this.chk, ...this.kiosks];
    this.enqueue(p, opts.reduce((a, b) => estWait(a) <= estWait(b) ? a : b));
  };
  /** A free desk or kiosk takes someone from the back of the longest other line, so no check-in option sits idle while another has a queue. */
  private rebalanceCheckin() {
    const opts = [this.chk, ...this.kiosks];
    for (const idle of opts) {
      if (idle.q.length || !idle.srv.some(s => !s.cur && !s.inb && s.down <= 0)) continue;
      let donor: Pool | null = null;
      for (const o of opts) if (o !== idle && o.q.length >= 2 && (!donor || o.q.length > donor.q.length)) donor = o;
      if (!donor) continue;
      const p = donor.q.pop()!; idle.q.push(p); p.pool = idle;
    }
  }  /** After check-in, walk around the desks or kiosks (never through them) before joining the security line. */
  private afterCheck(p: Pax, fee: number) {
    this.pay(fee, 'check', p.x, p.y - 8);
    const l = this.lay, srv = p.srv, j = p.j * .6;
    let path: Pt[] | null = null;
    if (p.pool?.kind === 'kiosk' && srv) {
      const x = srv.x + 26, dir = srv.spot.y > srv.y ? 1 : -1, up = srv.y - 32 * dir;   // the gap between two kiosks, then along the wall side
      const east = Math.max(...l.chkIsles.map(r => r.x1)) + 14, down = dir > 0 ? l.term.y0 + 160 : l.term.y1 - 160;   // and past the east side of every desk island
      path = [{ x, y: srv.spot.y + 2 * dir }, { x, y: up + j }, { x: east, y: up + j }, { x: east, y: down }];
    } else if (srv) path = this.islandExit(srv, l.chkIsles, j);   // out by the nearer end of the desk island
    if (!path) { this.joinSec(p); return; }
    if (this.bag && this.rng() < BAG_CHANCE) { path.push(l.bagVia, l.bagWest); this.walk(p, path, this.joinBag); } else this.walk(p, path, this.joinSec);
  }
  /** Leave a counter island by its nearer end and come round to its east side, so nobody walks through the counters. */
  private islandExit(srv: Srv, isles: Rect[], j: number): Pt[] {
    const isle = isles.reduce((a, b) => Math.abs(srv.y - (b.y0 + b.y1) / 2) < Math.abs(srv.y - (a.y0 + a.y1) / 2) ? b : a);
    const north = srv.y - isle.y0 <= isle.y1 - srv.y, ey = north ? isle.y0 - 16 : isle.y1 + 16;
    return [{ x: srv.x - 7, y: srv.y + (north ? -12 : 12) }, { x: srv.x - 7, y: ey + j }, { x: isle.x1 + 14, y: ey + j }];
  }
  joinBag = (p: Pax) => { if (this.bag) this.enqueue(p, this.bag); else this.joinSec(p); };
  private afterBag(p: Pax, s: Srv) {
    this.pay(this.st.feeBag, 'check', p.x, p.y - 8); this.hooks.track('bags');
    this.walk(p, [...this.islandExit(s, this.lay.bagIsles, p.j * .6), this.lay.bagVia], this.joinSec);
  }
  joinSec = (p: Pax) => { this.enqueue(p, this.pri && p.vip && this.pri.q.length < 8 ? this.pri : this.sec); };
  private afterScan(p: Pax, s: Srv, fee: number) {
    this.pay(fee, 'sec', p.x, p.y - 8); if (fee === this.st.feePri) this.hooks.track('priority');
    this.walk(p, [{ x: this.lay.secExit, y: s.y + 12 + p.j }], q => this.afterSecurity(q));
  }
  /** About 45% of passengers choose to shop, and pick a shop by popularity. */
  afterSecurity = (p: Pax) => {
    const open = this.shops.filter(s => s.q.length < 6);
    if (p.shopper && open.length) {
      let r = this.rng() * open.reduce((a, s) => a + s.def!.w, 0), pick = open[0];
      for (const s of open) { r -= s.def!.w; if (r <= 0) { pick = s; break; } }
      this.walk(p, this.pierExit(p), q => this.enqueue(q, pick));
    } else this.toHall(p);
  };
  private shopDone(p: Pax) {
    const s = p.pool!, sp = s.def!.spend * this.st.shopMul * rndIn(this.rng, .8, 1.25), ap = this.ap;
    this.pay(sp, 'shop', s.srv[0].x, s.srv[0].y + (s.def!.top ? 30 : -30), '#6a4c93');
    ap.sat = clamp(ap.sat + 1.2, 0, 100); this.hooks.track('shop'); this.toHall(p);
  }
  toHall(p: Pax) {
    const { lay } = this, n = (g: Gate) => g.hall.length + g.gq.length + g.coming;
    const g = this.gates.reduce((a, b) => n(a) <= n(b) ? a : b);
    p.gate = g; g.coming++;
    const pts: Pt[] = lay.ring ? ringToHall(lay, g, p.j) : p.x < lay.pier.x0 ? [{ x: lay.pier.x0 + 10, y: g.py + p.j }] : [];
    if (!lay.ring) pts.push({ x: g.gx + (g.top ? -40 : 40), y: g.py + p.j });
    this.walk(p, pts, q => { g.coming--; g.hall.push(q); q.st = 'hall'; });
  }
  /** Where a gate's passengers enter the terminal: along the pier, or round the rim of a hub and down its spoke. */
  private pierWalk(g: Gate): Pt[] { return this.lay.ring ? ringFromGate(this.lay, g) : [{ x: this.lay.pier.x0 + 6, y: g.py }]; }
  /** Passengers who end their trip here walk from the pier into the baggage claim. */
  claimRoute(g: Gate): Pt[] {
    const { lay } = this;
    return [...this.pierWalk(g), { x: lay.zone.sec + 22, y: g.py }, { x: lay.zone.sec + 22, y: lay.claimY }, { x: lay.zone.sec - 14, y: lay.claimY }];
  }
  joinClaim = (p: Pax) => { if (this.claim) this.enqueue(p, this.claim); else this.joinSec(p); };
  /** Arriving passengers with no baggage claim: out through the claim hall's corridor and the arrivals door. */
  exitRoute(g: Gate): Pt[] {
    const { lay } = this;
    return [...this.claimRoute(g), { x: lay.zone.sec - 14, y: lay.exitY }, { x: lay.term.x0 + 20, y: lay.exitY }, { x: lay.term.x0 - 20, y: lay.exitY }, { x: lay.road.curb, y: lay.exitY + rndIn(this.rng, -20, 20) }, { x: 110, y: lay.exitY + rndIn(this.rng, -60, 60) }];
  }
  /** Bag collected: pay, then out along the south corridor to the arrivals door. */
  private afterClaim(p: Pax, s: Srv) {
    this.pay(this.st.feeClaim, 'gate', p.x, p.y - 8); this.hooks.track('claims');
    const { lay } = this;
    p.leaving = true; p.noPat = true;
    this.walk(p, [{ x: s.spot.x, y: lay.exitY }, { x: lay.term.x0 + 20, y: lay.exitY }, { x: lay.term.x0 - 20, y: lay.exitY }, { x: lay.road.curb, y: lay.exitY + rndIn(this.rng, -20, 20) }, { x: 110, y: lay.exitY + rndIn(this.rng, -60, 60) }], q => { q.dead = true; });
  }
  /** Connecting passengers walk back from the pier to the shared security line: they do not skip screening. */
  transferRoute(g: Gate): Pt[] {
    const { lay } = this, y = lay.priLane.y - 40;
    return [...this.pierWalk(g), { x: lay.zone.sec + 22, y: g.py }, { x: lay.zone.sec + 22, y }, { x: lay.secHead.x + 10, y }];
  }
  private leave(p: Pax) {
    const { lay } = this, dy = lay.doors.reduce((a, b) => Math.abs(b - p.y) < Math.abs(a - p.y) ? b : a);
    p.noPat = true; p.leaving = true;
    // someone east of the check-in counters goes round the nearest end of the islands (or the gap between them) before heading for the door
    const isl = [...lay.chkIsles].sort((a, b) => a.y0 - b.y0), gaps = [isl[0].y0 - 16, isl[isl.length - 1].y1 + 16];
    for (let i = 1; i < isl.length; i++) gaps.push((isl[i - 1].y1 + isl[i].y0) / 2);
    const gy = gaps.reduce((a, b) => Math.abs(b - p.y) < Math.abs(a - p.y) ? b : a), pre: Pt[] = p.x > isl[0].x1 ? [{ x: isl[0].x1 + 14, y: gy }, { x: isl[0].x0 - 40, y: gy }] : [];
    this.walk(p, [...pre, { x: lay.term.x0 + 20, y: dy }, { x: lay.term.x0 - 20, y: dy }, { x: lay.road.curb, y: dy + rndIn(this.rng, -20, 20) }, { x: 110, y: dy + rndIn(this.rng, -60, 60) }], q => { q.dead = true; });
  }

  /* ----- arrivals: taxis, minibuses and buses at the curb, trains at the platform ----- */
  private spawnVehicle(chan: 'taxi' | 'van' | 'bus'): boolean {
    const free = this.bays.filter(b => !b.veh);
    if (!free.length || this.pax.length > 220) return false;
    const type = chan === 'taxi' ? (this.rng() < .35 ? 'car' : 'taxi') : chan, t = VT[type];
    const bay = free[intIn(this.rng, 0, free.length - 1)], n = this.partySize(chan);
    const v: Vehicle = { type, w: t.w, h: t.h, col: t.cols[intIn(this.rng, 0, t.cols.length - 1)], x: this.lay.road.thru, y: -120, bay, state: 'in', n, k: 0, tu: 0, party: this.newParty(n) };
    bay.veh = v; this.vehicles.push(v); return true;
  }
  private partySize(chan: 'taxi' | 'van' | 'bus' | 'train'): number {
    const a = this.st.arr[chan]; return Math.max(1, Math.round(intIn(this.rng, a.min, a.max) * a.size));
  }
  private spawnTrain(): boolean {
    if (this.trains.length || this.pax.length > 220) return false;
    const n = this.partySize('train');
    this.trains.push({ x: this.lay.W + 520, len: 420, state: 'in', n, k: 0, tu: 0, party: this.newParty(n) }); return true;
  }
  private stepTrains(dt: number) {
    const { lay } = this, stop = lay.rail.stopX;
    for (const tr of this.trains) {
      if (tr.state === 'in') {
        tr.x -= Math.min(340, Math.max(45, (tr.x - stop) * 1.1)) * dt;
        if (tr.x <= stop + 1) { tr.x = stop; tr.state = 'unload'; tr.k = tr.n; tr.tu = .6; this.say(t('A train arrived with {n} passengers', { n: tr.n })); this.hooks.sfx('horn'); }
      } else if (tr.state === 'unload') {
        tr.tu -= dt;
        if (tr.k > 0 && tr.tu <= 0) {
          const dx = tr.x + [-165, -55, 55, 165][intIn(this.rng, 0, 3)], p = this.newPax(dx, lay.rail.y + 40, tr.party, false), dy = lay.doors[intIn(this.rng, 0, lay.doors.length - 1)];
          this.walk(p, [{ x: dx, y: lay.rail.y + 52 }, { x: lay.rail.walkX + p.j, y: lay.rail.y + 52 }, { x: lay.rail.walkX + p.j, y: 300 }, { x: 400 + p.j, y: 300 }, { x: 400 + p.j, y: dy },
            { x: lay.term.x0 - 6, y: dy + p.j * 2 }, { x: lay.term.x0 + 24, y: dy + p.j * 2 }], this.joinChk);
          this.pax.push(p); tr.k--; tr.tu = .22;
        }
        if (tr.k === 0 && tr.tu < -1.2) tr.state = 'out';
      } else { tr.x -= Math.min(340, 40 + (stop - tr.x + 40) * 1.2 + 120) * dt; if (tr.x < -tr.len - 200) tr.dead = true; }
    }
    this.trains = this.trains.filter(t => !t.dead);
  }
  private stepArrivals(dt: number) {
    const rush = this.event?.kind === 'rush' ? 2.5 : 1;
    for (const c of ['taxi', 'van', 'bus', 'train'] as const) {
      const a = this.st.arr[c]; if (!a.on) continue;
      this.chT[c] -= dt;
      if (this.chT[c] <= 0) { const ok = c === 'train' ? this.spawnTrain() : this.spawnVehicle(c); this.chT[c] = ok ? a.every / rush * rndIn(this.rng, .7, 1.3) : 1; }
    }
  }
  private stepVehicles(dt: number) {
    const { lay } = this, dx = lay.road.curb - lay.road.thru;
    for (const v of this.vehicles) {
      if (v.state === 'in') {
        v.y += 150 * dt; v.x = lay.road.thru + dx * clamp((v.y - (v.bay.y - 170)) / 100, 0, 1);
        if (v.y >= v.bay.y) { v.y = v.bay.y; v.x = lay.road.curb; v.state = 'unload'; v.k = v.n; v.tu = .4; this.say(dropOff(v.type, v.n)); }
      } else if (v.state === 'unload') {
        v.tu -= dt;
        if (v.k > 0 && v.tu <= 0) {
          const p = this.newPax(v.x + v.w / 2 + 6, v.y + rndIn(this.rng, -v.h * .3, v.h * .3), v.party, false);
          const dy = lay.doors.reduce((a, b) => Math.abs(b - v.y) < Math.abs(a - v.y) ? b : a);
          this.walk(p, [{ x: 400, y: p.y }, { x: lay.term.x0 - 6, y: dy + p.j * 2 }, { x: lay.term.x0 + 24, y: dy + p.j * 2 }], this.joinChk);
          this.pax.push(p); v.k--; v.tu = .32;
        }
        if (v.k === 0 && v.tu < -.9) { v.state = 'out'; v.bay.veh = null; }
      } else {
        v.y += 150 * dt; v.x = lay.road.curb - dx * clamp((v.y - v.bay.y) / 100, 0, 1);
        if (v.y > lay.H + 150) v.dead = true;
      }
    }
    this.vehicles = this.vehicles.filter(v => !v.dead);
  }

  /* ----- random events ----- */
  private stepEvents(dt: number) {
    if (this.event) { this.event.t -= dt; if (this.event.t <= 0) { if (this.event.kind === 'storm') this.say(t('The storm has passed: flights resume')); this.event = null; } return; }
    for (const kind of ['storm', 'rush', 'strike'] as EventKind[]) {
      if (this.rng() >= this.def.events[kind] / DAY_LEN * dt) continue;
      const msg = eventText(kind), dur = EVENT_DUR[kind]; this.event = { kind, t: dur, dur };
      if (kind === 'strike') {
        const all = [...this.chk.srv, ...this.sec.srv];
        all[intIn(this.rng, 0, all.length - 1)].down = dur;
      }
      this.hooks.toast(msg); this.say(msg); this.hooks.sfx(kind === 'storm' ? 'storm' : 'bell'); return;
    }
  }

  private poolStep(pl: Pool, dt: number) {
    for (const s of pl.srv) {
      if (s.down > 0) s.down -= dt;
      if (s.cur) { s.t -= dt; if (s.t <= 0) { const p = s.cur; s.cur = null; pl.next(p, s); } }
      else if (s.inb) {
        const p = s.inb;
        if (p.dead) { s.inb = null; continue; }
        if (dist(p, s.spot) < 4) {
          s.inb = null; s.cur = p; p.st = 'svc';
          if (this.rng() < (pl.inst?.() ?? 0)) { s.dur = s.t = .05; this.floater(s.spot.x, s.spot.y - 14, t('zip'), '#2e8b57'); } else s.dur = s.t = pl.svc(s) * rndIn(this.rng, .85, 1.15);
        }
      } else if (pl.q.length && s.down <= 0) {
        const p = pl.q[0];
        if (dist(p, pl.slot(0, p)) < 30) { pl.q.shift(); s.inb = p; p.st = 'toSvc'; p.srv = s; }
      }
    }
  }

  /** Advance the airport by dt seconds. Called with a fixed step. */
  step(dt: number) {
    const ap = this.ap;
    ap.dayT += dt;
    this.stepEvents(dt);
    this.stepArrivals(dt); this.stepVehicles(dt); this.stepTrains(dt); this.rebalanceCheckin();
    for (const pl of [this.chk, ...this.kiosks, ...(this.bag ? [this.bag] : []), ...(this.claim ? [this.claim] : []), this.sec, ...this.shops]) this.poolStep(pl, dt);
    if (this.pri) this.poolStep(this.pri, dt);
    runGates(this, dt); runArrival(this, dt); stepPlanes(this.planes, dt);
    this.planes = this.planes.filter(p => !p.dead);
    this.movePax(dt);
    for (const f of this.floaters) { f.life -= dt; f.y -= 16 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.rateT += dt;
    if (this.rateT >= 1) { ap.rate = ap.rate * .95 + this.rateAcc * 60 * .05; this.rateAcc = 0; this.rateT = 0; }
    if (ap.dayT >= DAY_LEN) this.endDay();
  }
  private movePax(dt: number) {
    this.indexQueues();
    const { lay } = this;
    for (const p of this.pax) {
      p.age += dt;
      let tg: Pt | null = null;
      if (p.st === 'walk') {
        tg = p.route[0] ?? null;
        if (!tg) { if (p.done) { const d = p.done; p.done = null; d(p); } else p.dead = true; continue; }
      } else if (p.st === 'q') {
        const pl = p.pool!, i = p.qi!; tg = pl.slot(i, p); p.qt += dt;
        if (pl.pat && !p.noPat && p.qt > this.st.patience) { pl.q.splice(pl.q.indexOf(p), 1); this.missed(p); this.leave(p); continue; }
      } else if (p.st === 'toSvc' || p.st === 'svc') tg = p.srv!.spot;
      else if (p.st === 'hall') tg = hallSlotOf(this, p, 'hall');
      else if (p.st === 'gq') tg = hallSlotOf(this, p, 'gq');
      if (!tg) continue;
      const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy), sp = (p.leaving ? 95 : p.st === 'toSvc' ? 85 : 75) * dt;
      if (d <= sp) { p.x = tg.x; p.y = tg.y; if (p.st === 'walk') p.route.shift(); }
      else { p.x += dx / d * sp; p.y += dy / d * sp; }
    }
    this.pax = this.pax.filter(p => !p.dead);
    void lay;
  }
  /** One pass that numbers everyone in every line, so a passenger can find its slot without searching the queue. */
  private indexQueues() {
    const num = (a: Pax[]) => { for (let i = 0; i < a.length; i++) a[i].qi = i; };
    num(this.chk.q); num(this.sec.q); if (this.pri) num(this.pri.q); if (this.bag) num(this.bag.q); if (this.claim) num(this.claim.q);
    for (const k of this.kiosks) num(k.q); for (const s of this.shops) num(s.q);
    for (const g of this.gates) { num(g.hall); num(g.gq); }
  }
  private endDay() {
    const ap = this.ap, t = ap.today;
    const r: DayReport = { day: ap.day, pax: t.pax, coins: Math.round(t.coins), wait: t.pax ? t.wait / t.pax : 0, missed: t.missed };
    ap.reports.unshift(r); ap.reports = ap.reports.slice(0, 30);
    ap.day++; ap.dayT = 0; ap.today = { pax: 0, coins: 0, wait: 0, missed: 0 };
    this.hooks.dayEnd(r);
  }
  /** Shop names for the UI (only the ones built). */
  shopDefs() { return SHOPS.filter(s => this.shops.some(p => p.def === s)); }
}
function hallSlotOf(w: World, p: Pax, kind: 'hall' | 'gq'): Pt {
  const g = p.gate!;
  return kind === 'hall' ? hallSlot(w.lay, g, p.qi ?? 0) : gqSlot(w.lay, g, p.qi ?? 0);
}
