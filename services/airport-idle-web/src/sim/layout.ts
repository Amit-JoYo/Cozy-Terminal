import { AirportDef, ShopDef, SHOPS } from './config';
import { DECOR_PATTERN } from './decor';
import type { DecorArea, DecorId, DecorSpot } from './decor';
import { pierCount } from './plans';
import { makeRing, makeRingStands, Ring } from './ring';

/** A parking stand hangs off one pier: `py` is that pier's centre line, `lane` and `outer` are how far the in/out taxi lanes lie from it. */
/** ox, oy and ang give the stand's frame: x runs along the pier, y away from the aircraft (so the aircraft parks at negative y). Straight piers use angle 0 for the north side and PI for the south side; a round concourse turns every stand to face outwards. */
export interface Stand { i: number; name: string; gx: number; top: boolean; transfer: boolean; py: number; lane: number; outer: number; intl?: boolean; ox: number; oy: number; ang: number }
export interface ShopSlot { def: ShopDef; x: number; fy: number; by: number; top: boolean }
export interface Pt { x: number; y: number }
export interface Rect { x0: number; y0: number; x1: number; y1: number }
/** A self-service kiosk sits on a wall; dir is the way its queue grows (1 = down from the north wall, -1 = up from the south wall). */
export interface KioskSpot { x: number; y: number; dir: 1 | -1 }
export interface Layout {
  /** PC is the vertical middle of the terminal (and where the runway exit joins the taxiways). */
  W: number; H: number; PC: number;
  term: { x0: number; x1: number; y0: number; y1: number };
  zone: { chk: number; sec: number };
  road: { thru: number; curb: number };
  bays: number[]; doors: number[];
  pier: { x0: number; x1: number; y0: number; y1: number };
  piers: { y: number; x0: number; x1: number }[];
  /** Desks, kiosks and lanes are free positions, so a bank can be split into several islands around one shared queue. */
  desks: Pt[]; chkIsles: Rect[]; chkHead: Pt;
  kiosks: KioskSpot[];
  /** Baggage drop: counters in an island, its own queue, and the point everyone passes on the way (clear of the desk islands). */
  bags: Pt[]; bagIsles: Rect[]; bagHead: Pt; bagVia: Pt; bagWest: Pt;
  /** Baggage claim: belts south of the last security lane, the opening that lets arrivals in from the plaza, and the south exit corridor. */
  claims: Pt[]; claimY: number; exitY: number;
  /** Wall-mounted flight boards: departures over the check-in hall, arrivals over the security zone. */
  boards: { dep: Rect; arr: Rect };
  /** Decorations bought in the Decor tab (plants, fountains, statues, aquariums) and the spots they stand on. */
  decor: DecorSpot[];
  secHead: Pt; lanes: Pt[]; priLane: Pt; secExit: number;
  shops: ShopSlot[];
  tables: number[];
  rail: { y: number; stopX: number; walkX: number };
  stands: Stand[];
  /** Set for the round and curved plans: the hub the stands sit on. */
  ring?: Ring;
  tw: { in: number; out: number; inX: number; outX: number; rx: number };
}

/** Stands for one straight pier, or for `piers` parallel finger piers 680 apart (the aircraft rows between two piers share one taxi lane). */
function makeStands(gates: number, intl: number, x1: number, piers: number, pc: number): Stand[] {
  const out: Stand[] = [], count: number[] = Array(piers).fill(0), per = 2 * piers;
  for (let i = 0; i <= gates; i++) {
    const transfer = i === gates, isIntl = !transfer && i >= gates - intl, iname = 'I' + (i - (gates - intl) + 1);
    if (piers === 1) { out.push({ i, name: transfer ? 'A1' : isIntl ? iname : 'B' + (i + 1), gx: x1 + 160 + Math.floor(i / 2) * 240, top: i % 2 === 0, transfer, py: pc, lane: 340, outer: 500, intl: isIntl, ox: x1 + 160 + Math.floor(i / 2) * 240, oy: pc, ang: i % 2 === 0 ? 0 : Math.PI }); continue; }
    const pier = (i % per) >> 1, top = i % 2 === 0, n = ++count[pier];
    const inner = top ? pier > 0 : pier < piers - 1;
    out.push({ i, intl: isIntl, name: transfer ? 'A1' : isIntl ? iname : 'BCD'[pier] + n, gx: x1 + 160 + Math.floor(i / per) * 240, top, transfer, py: 750 + 680 * pier, lane: 340, outer: inner ? 340 : 500, ox: x1 + 160 + Math.floor(i / per) * 240, oy: 750 + 680 * pier, ang: top ? 0 : Math.PI });
  }
  return out;
}
/** Counter island: the grey bars a bank of desks stands on, with a margin of 40 above and below the outer desks. */
const isle = (x: number, ys: number[]): Rect => ({ x0: x + 4, x1: x + 34, y0: Math.min(...ys) - 40, y1: Math.max(...ys) + 40 });
/** `n` positions spread round a centre, `gap` apart. */
const around = (c: number, n: number, gap: number) => Array.from({ length: n }, (_, k) => c + (k - (n - 1) / 2) * gap);

interface Hall {
  desks: Pt[]; chkIsles: Rect[]; chkHead: Pt; kiosks: KioskSpot[]; lanes: Pt[]; priLane: Pt; secHead: Pt; bagYs: number[]; bagVia: Pt; claimY: number; fits: boolean;
}
const CX = 760, LX = 990, BX = 660;
/** Kiosks stand this far from the wall. The strip above them (where the wall boards hang) stays free of kiosks and of the people walking round them. */
const KIOSK_GAP = 92;

/** Check-in, bag drop, security and baggage claim for a terminal whose floor runs from y0 to y1; `fits` says whether everything has room. */
function hall(s: AirportDef['slots'], split: boolean, y0: number, y1: number, off: number): Hall {
  const PC = (y0 + y1) / 2;
  let desks: Pt[], chkIsles: Rect[], chkHead: Pt, kiosks: KioskSpot[], lanes: Pt[], priLane: Pt, secHead: Pt;
  if (!split) {
    const deskY = around(PC, s.desks, 58), laneY = around(PC, s.lanes, 84), priY = laneY[0] - 84;
    desks = deskY.map(y => ({ x: CX, y })); chkIsles = [isle(CX, deskY)]; chkHead = { x: 715, y: deskY[0] };
    kiosks = Array.from({ length: s.kiosks }, (_, i) => ({ x: 520 + i * 52, y: y0 + KIOSK_GAP, dir: 1 as const }));
    lanes = laneY.map(y => ({ x: LX, y })); priLane = { x: LX, y: priY }; secHead = { x: 950, y: priY + 50 };
  } else {
    // two islands north and south of one shared queue in the middle: the next free desk or lane is picked from either
    const nN = Math.ceil(s.desks / 2), north = around(PC - off, nN, 58), south = around(PC + off, s.desks - nN, 58);
    desks = Array.from({ length: s.desks }, (_, i) => ({ x: CX, y: i % 2 ? south[i >> 1] : north[i >> 1] }));
    chkIsles = [isle(CX, north), isle(CX, south)]; chkHead = { x: 715, y: PC - 60 };
    kiosks = Array.from({ length: s.kiosks }, (_, i) => i % 2 ? { x: 520 + (i >> 1) * 52, y: y1 - KIOSK_GAP, dir: -1 as const } : { x: 520 + (i >> 1) * 52, y: y0 + KIOSK_GAP, dir: 1 as const });
    lanes = Array.from({ length: s.lanes }, (_, i) => ({ x: LX, y: PC + (i % 2 ? 1 : -1) * (190 + (i >> 1) * 84) }));
    priLane = { x: LX, y: PC - 70 }; secHead = { x: 950, y: PC - 20 };
  }
  const chkEnd = Math.max(...chkIsles.map(r => r.y1)), bagVia = { x: Math.max(...chkIsles.map(r => r.x1)) + 14, y: chkEnd + 36 };
  const bagYs = Array.from({ length: s.bags }, (_, k) => chkEnd + 105 + k * 58);   // the bag drop sits south of every desk island
  const laneYs = [...lanes.map(p => p.y), priLane.y], claimY = Math.max(...laneYs) + 110;
  const bagBottom = bagYs[bagYs.length - 1] + 40, kioskSouth = split && s.kiosks > 1;
  const fits = bagBottom + 16 <= y1 - 70 && claimY + 56 <= y1 - 46
    && Math.min(...laneYs) - 22 >= y0 + 112 && Math.max(...laneYs) + 48 <= y1 - 40
    && Math.min(...chkIsles.map(r => r.y0)) >= y0 + 240 && (!kioskSouth || bagYs[0] + 76 <= y1 - 265);
  return { desks, chkIsles, chkHead, kiosks, lanes, priLane, secHead, bagYs, bagVia, claimY, fits };
}

/** Spots for the Decor tab, spread over the whole airport: the shop plaza, the check-in hall between its doors, the entrance of every straight pier,
 *  and the garden inside a round hub. Zones are interleaved so the first pieces bought land in different places. */
function placeDecor(o: { x1: number; y0: number; y1: number; shopsPerRow: number; pierYs: number[]; doors: number[]; ring?: Ring }): DecorSpot[] {
  interface Cand { x: number; y: number; area: DecorArea; allow?: DecorId[] }
  const zones: Cand[][] = [[], [], [], []], cols = Math.floor((o.x1 - 30 - 1185) / 70) + 1;
  for (const py of o.pierYs) {
    for (let k = 0; k < cols; k++) for (const dy of [-62, 62]) zones[0].push({ x: 1185 + k * 70, y: py + dy, area: 'plaza' });
    if (!o.ring) for (const dy of [-62, 62]) zones[2].push({ x: o.x1 + 22, y: py + dy, area: 'gate', allow: ['plants', 'statue'] });   // between the plaza and the first holdroom
  }
  for (let i = 0; i + 1 < o.doors.length; i++) {   // halfway between two entrance doors, clear of the walk from each door to the check-in queue
    const y = (o.doors[i] + o.doors[i + 1]) / 2; if (y > o.y0 + 150 && y < o.y1 - 150) zones[1].push({ x: 468, y, area: 'hall' });
  }
  if (o.ring?.full) for (const a of [-130, 130, -50, 50, -90, 90]) {
    const r = o.ring, th = a * Math.PI / 180, rad = (r.Rm - 90) * .55; zones[3].push({ x: r.cx + rad * Math.cos(th), y: r.cy + rad * Math.sin(th), area: 'atrium' });
  }
  const order: Cand[] = []; for (let i = 0; zones.some(z => i < z.length); i++) for (const z of zones) if (i < z.length) order.push(z[i]);
  // each spot takes the allowed type that is furthest behind its share (plants 3 : fountain 1 : statue 1 : aquarium 1), so every type appears even in small airports
  const share: Record<DecorId, number> = { plants: 3, fountain: 1, statue: 1, aquarium: 1 }, made: Record<string, number> = {};
  return order.map(c => {
    const id = DECOR_PATTERN.filter(d => !c.allow || c.allow.includes(d)).reduce((a, b) => (made[b] ?? 0) / share[b] < (made[a] ?? 0) / share[a] ? b : a);
    return { id, x: c.x, y: c.y, area: c.area, n: (made[id] = (made[id] ?? 0) + 1) - 1 };
  });
}

/** All coordinates of an airport, generated from its slot counts and floor plan. Everything is a pure function of the definition. */
export function buildLayout(def: AirportDef): Layout {
  const s = def.slots, np = pierCount(def), round = def.plan === 'ring' || def.plan === 'arc', multi = np > 1 || round, split = def.halls === 'split', y0 = 330, off = multi ? 240 : 170;
  const plazaW = s.shopsPerRow * 90 + 20, x1 = 1110 + plazaW;
  const ring = round ? makeRing(s.gates + 1, def.hub ?? 0, def.plan === 'ring', x1) : undefined;
  // a bigger hall (more desks, bag counters, lanes) simply gets a taller terminal: the smallest one in which everything fits
  let y1 = ring ? 2 * ring.cy - y0 : multi ? 1170 + 680 * (np - 1) : 1170, h = hall(s, split, y0, y1, off);
  if (!multi) while (!h.fits && y1 < 3600) { y1 += 2; h = hall(s, split, y0, y1, off); }
  const H = y1 + 330, PC = (y0 + y1) / 2, nDoors = Math.round((y1 - y0) / 300);
  const stands: Stand[] = ring ? makeRingStands(s.gates, s.intl, ring) : makeStands(s.gates, s.intl, x1, np, PC);
  const lastGx = Math.max(...stands.map(t => t.gx)), pierEnd = ring ? ring.cx - ring.Rm : lastGx + 210;
  const inX = ring ? ring.cx + ring.Ro + 90 : pierEnd + 110, outX = inX + (ring ? 60 : 160), rx = outX + 160;
  const pierYs = [...new Set(stands.map(t => t.py))];
  const doors = multi ? Array.from({ length: nDoors }, (_, i) => Math.round(y0 + 190 + i * (y1 - y0 - 380) / (nDoors - 1))) : [PC - 230, PC, PC + 230];
  const { desks, chkIsles, chkHead, kiosks, lanes, priLane, secHead, bagYs, bagVia, claimY } = h;
  const shops: ShopSlot[] = SHOPS.filter(d => d.slot < s.shopsPerRow)
    .map(d => ({ def: d, x: 1165 + d.slot * 90, fy: d.top ? y0 + 82 : y1 - 82, by: d.top ? y0 + 6 : y1 - 70, top: d.top }));
  return {
    W: rx + 120, H, PC, term: { x0: 420, x1, y0, y1 }, zone: { chk: 820, sec: 1110 },
    road: { thru: 270, curb: 340 }, bays: Array.from({ length: Math.floor((y1 - 120 - 450) / 200) + 1 }, (_, i) => 450 + i * 200), doors,
    pier: ring ? { x0: x1, x1: ring.cx + ring.Ro, y0: ring.cy - ring.Ro, y1: ring.cy + ring.Ro } : { x0: x1, x1: pierEnd, y0: Math.min(...pierYs) - 90, y1: Math.max(...pierYs) + 90 }, piers: pierYs.map(y => ({ y, x0: x1, x1: pierEnd })), ring,
    desks, chkIsles, chkHead, kiosks, bags: bagYs.map(y => ({ x: BX, y })), bagIsles: [isle(BX, bagYs)], bagHead: { x: BX - 45, y: bagYs[0] }, bagVia, bagWest: { x: BX - 20, y: bagYs[0] - 70 }, claims: Array.from({ length: s.claims }, (_, k) => ({ x: 960 + k * 70, y: claimY })), claimY, exitY: y1 - 36, boards: { dep: { x0: 436, y0: y0 + 2, x1: 640, y1: y0 + 44 }, arr: { x0: 850, y0: y0 + 44, x1: 1100, y1: y0 + 108 } }, secHead, lanes, priLane, secExit: 1104,
    shops, decor: placeDecor({ x1, y0, y1, shopsPerRow: s.shopsPerRow, pierYs, doors, ring }), tables: pierYs.flatMap(y => [y - 175, y - 110, y + 110, y + 175]), stands, tw: { in: 410, out: 250, inX, outX, rx }, rail: { y: 70, stopX: 1030, walkX: 845 },
  };
}