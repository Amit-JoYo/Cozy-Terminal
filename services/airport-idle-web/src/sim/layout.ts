import { AirportDef, ShopDef, SHOPS } from './config';

/** A parking stand hangs off one pier: `py` is that pier's centre line, `lane` and `outer` are how far the in/out taxi lanes lie from it. */
export interface Stand { i: number; name: string; gx: number; top: boolean; transfer: boolean; py: number; lane: number; outer: number }
export interface ShopSlot { def: ShopDef; x: number; fy: number; by: number; top: boolean }
export interface Pt { x: number; y: number }
export interface Layout {
  /** PC is the vertical middle of the terminal (and where the runway exit joins the taxiways). */
  W: number; H: number; PC: number;
  term: { x0: number; x1: number; y0: number; y1: number };
  zone: { chk: number; sec: number };
  road: { thru: number; curb: number };
  bays: number[]; doors: number[];
  pier: { x0: number; x1: number; y0: number; y1: number };
  piers: { y: number; x0: number; x1: number }[];
  chkX: number; deskY: number[]; chkHead: Pt;
  kioskX: number[]; kioskY: number;
  secHead: Pt; laneX: number; laneY: number[]; secExit: number;
  priY: number;
  shops: ShopSlot[];
  tables: number[];
  rail: { y: number; stopX: number; walkX: number };
  stands: Stand[];
  tw: { in: number; out: number; inX: number; outX: number; rx: number };
}

/** Y of the first row of a stand column and the pier it hangs off, for the plans that have one or two piers. */
function makeStands(gates: number, x1: number, twin: boolean): Stand[] {
  const out: Stand[] = [], count = [0, 0];
  for (let i = 0; i <= gates; i++) {
    const transfer = i === gates;
    if (!twin) { out.push({ i, name: transfer ? 'A1' : 'B' + (i + 1), gx: x1 + 160 + Math.floor(i / 2) * 240, top: i % 2 === 0, transfer, py: 750, lane: 340, outer: 500 }); continue; }
    const pier = (i % 4) >> 1, top = i % 2 === 0, n = ++count[pier];
    // two piers 680 apart: the aircraft rows between them share one taxi lane
    const inner = pier === 0 ? !top : top;
    out.push({ i, name: transfer ? 'A1' : 'BC'[pier] + n, gx: x1 + 160 + Math.floor(i / 4) * 240, top, transfer, py: pier ? 1430 : 750, lane: 340, outer: inner ? 340 : 500 });
  }
  return out;
}

/** All coordinates of an airport, generated from its slot counts and floor plan. Everything is a pure function of the definition. */
export function buildLayout(def: AirportDef): Layout {
  const s = def.slots, twin = def.plan === 'twin', H = twin ? 2180 : 1500, y0 = 330, y1 = twin ? 1850 : 1170, PC = (y0 + y1) / 2;
  const plazaW = s.shopsPerRow * 90 + 20, x1 = 1110 + plazaW;
  const stands = makeStands(s.gates, x1, twin);
  const lastGx = Math.max(...stands.map(t => t.gx)), pierEnd = lastGx + 210;
  const inX = pierEnd + 110, outX = inX + 160, rx = outX + 160;
  const pierYs = [...new Set(stands.map(t => t.py))];
  const deskY = Array.from({ length: s.desks }, (_, i) => PC + (i - (s.desks - 1) / 2) * 58);
  const laneY = Array.from({ length: s.lanes }, (_, i) => PC + (i - (s.lanes - 1) / 2) * 84);
  const priY = laneY[0] - 84;
  const shops: ShopSlot[] = SHOPS.filter(d => d.slot < s.shopsPerRow)
    .map(d => ({ def: d, x: 1165 + d.slot * 90, fy: d.top ? y0 + 82 : y1 - 82, by: d.top ? y0 + 6 : y1 - 70, top: d.top }));
  return {
    W: rx + 120, H, PC, term: { x0: 420, x1, y0, y1 }, zone: { chk: 820, sec: 1110 },
    road: { thru: 270, curb: 340 }, bays: twin ? [450, 650, 850, 1050, 1250, 1450, 1650] : [450, 650, 850, 1050], doors: twin ? [520, 780, 1090, 1400, 1660] : [520, 750, 980],
    pier: { x0: x1, x1: pierEnd, y0: Math.min(...pierYs) - 90, y1: Math.max(...pierYs) + 90 }, piers: pierYs.map(y => ({ y, x0: x1, x1: pierEnd })),
    chkX: 760, deskY, chkHead: { x: 715, y: deskY[0] },
    kioskX: Array.from({ length: s.kiosks }, (_, i) => 520 + i * 52), kioskY: 392,
    secHead: { x: 950, y: priY + 50 }, laneX: 990, laneY, secExit: 1104, priY,
    shops, tables: pierYs.flatMap(y => [y - 175, y - 110, y + 110, y + 175]), stands, tw: { in: 410, out: 250, inX, outX, rx }, rail: { y: 70, stopX: 1030, walkX: 845 },
  };
}