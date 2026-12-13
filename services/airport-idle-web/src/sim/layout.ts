import { AirportDef, ShopDef, SHOPS } from './config';

export interface Stand { i: number; name: string; gx: number; top: boolean; transfer: boolean }
export interface ShopSlot { def: ShopDef; x: number; fy: number; top: boolean }
export interface Pt { x: number; y: number }
export interface Layout {
  W: number; H: number; PC: number;
  term: { x0: number; x1: number; y0: number; y1: number };
  zone: { chk: number; sec: number };
  road: { thru: number; curb: number };
  bays: number[]; doors: number[];
  pier: { x0: number; x1: number; y0: number; y1: number };
  chkX: number; deskY: number[]; chkHead: Pt;
  kioskX: number[]; kioskY: number;
  secHead: Pt; laneX: number; laneY: number[]; secExit: number;
  priY: number;
  shops: ShopSlot[];
  rail: { y: number; stopX: number; walkX: number };
  stands: Stand[];
  tw: { in: number; out: number; inX: number; outX: number; rx: number };
}

/** All coordinates of an airport, generated from its slot counts. Everything is a pure function of the definition. */
export function buildLayout(def: AirportDef): Layout {
  const s = def.slots, PC = 750, H = 1500;
  const plazaW = s.shopsPerRow * 90 + 20, x1 = 1110 + plazaW;
  const stands: Stand[] = [];
  for (let i = 0; i <= s.gates; i++)
    stands.push({ i, name: i === s.gates ? 'A1' : 'B' + (i + 1), gx: x1 + 160 + Math.floor(i / 2) * 240, top: i % 2 === 0, transfer: i === s.gates });
  const lastGx = Math.max(...stands.map(t => t.gx)), pierEnd = lastGx + 210;
  const inX = pierEnd + 110, outX = inX + 160, rx = outX + 160;
  const deskY = Array.from({ length: s.desks }, (_, i) => PC + (i - (s.desks - 1) / 2) * 58);
  const laneY = Array.from({ length: s.lanes }, (_, i) => PC + (i - (s.lanes - 1) / 2) * 84);
  const priY = laneY[0] - 84;
  const shops: ShopSlot[] = SHOPS.filter(d => d.slot < s.shopsPerRow)
    .map(d => ({ def: d, x: 1165 + d.slot * 90, fy: d.top ? 412 : 1088, top: d.top }));
  return {
    W: rx + 120, H, PC, term: { x0: 420, x1, y0: 330, y1: 1170 }, zone: { chk: 820, sec: 1110 },
    road: { thru: 270, curb: 340 }, bays: [450, 650, 850, 1050], doors: [520, 750, 980],
    pier: { x0: x1, x1: pierEnd, y0: 660, y1: 840 },
    chkX: 760, deskY, chkHead: { x: 715, y: deskY[0] },
    kioskX: Array.from({ length: s.kiosks }, (_, i) => 520 + i * 52), kioskY: 392,
    secHead: { x: 950, y: priY + 50 }, laneX: 990, laneY, secExit: 1104, priY,
    shops, stands, tw: { in: 410, out: 250, inX, outX, rx }, rail: { y: 70, stopX: 1030, walkX: 845 },
  };
}
