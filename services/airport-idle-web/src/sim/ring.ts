import type { Layout, Pt, Stand } from './layout';
import type { PathPt } from './types';

/**
 * A round concourse ("ring" is the full circle, "arc" only the stretch the stands use) east of the terminal.
 * A straight spoke along y = cy joins the terminal to the rim at angle 0; the aircraft park round the outside, nose to the rim.
 * Aircraft arrive straight down the middle (angle 0) and fork north or south along the inner lane (Rt). After pushback they take the outer lane (Ro)
 * the same way round, then loop out of the hub's north or south end to the matching end of the runway.
 */
export interface Ring {
  cx: number; cy: number;
  /** Radius of the concourse centre line, of the arrival lane and of the departure lane. */
  Rm: number; Rt: number; Ro: number;
  /** Largest stand angle, and where the departure lane ends (angles are in radians, 0 = east, negative = north). */
  thMax: number; thEnd: number;
  full: boolean;
  /** y of the taxiways that bring departing aircraft round the north and south ends of the hub to the runway. */
  yN: number; yS: number;
}

export const STAND_STEP = 250;
const MAX_SPAN = 1.75;

export const ringRadius = (stands: number, min: number) => Math.max(min, Math.ceil(STAND_STEP * (Math.ceil(stands / 2) - 1 + .9) / MAX_SPAN - 190));
/** Stand `i` alternates north and south of the middle and moves outwards, so gates open from the centre of the arc. */
export const standAngle = (i: number, Rm: number) => (i % 2 ? 1 : -1) * (.9 + (i >> 1)) * STAND_STEP / (Rm + 190);

export function makeRing(stands: number, min: number, full: boolean, x1: number): Ring {
  const Rm = ringRadius(stands, min), Ro = Rm + 500, cy = Ro + 340;
  const thMax = Math.max(...Array.from({ length: stands }, (_, i) => Math.abs(standAngle(i, Rm))));
  return { cx: x1 + 210 + Rm, cy, Rm, Rt: Rm + 340, Ro, thMax, thEnd: thMax + .2, full, yN: cy - Ro - 130, yS: cy + Ro + 130 };
}
export const ringPt = (r: Ring, rad: number, th: number): Pt => ({ x: r.cx + rad * Math.cos(th), y: r.cy + rad * Math.sin(th) });
export const angleOf = (r: Ring, g: Stand) => Math.atan2(g.oy - r.cy, g.ox - r.cx);
/** +1 for stands south of the middle, -1 for the north: the way their aircraft travel round the lanes. */
export const sideOf = (r: Ring, g: Stand) => g.oy < r.cy ? -1 : 1;

/** Points along an arc from angle a to b (either way), about 90 px apart, both ends included. */
export function arcPts(r: Ring, rad: number, a: number, b: number, v?: number): PathPt[] {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) * rad / 90));
  return Array.from({ length: n + 1 }, (_, k) => v === undefined ? ringPt(r, rad, a + (b - a) * k / n) : { ...ringPt(r, rad, a + (b - a) * k / n), v });
}

export interface RingStand { i: number; name: string; gx: number; top: boolean; transfer: boolean; py: number; lane: number; outer: number; intl: boolean; ox: number; oy: number; ang: number }
export function makeRingStands(gates: number, intl: number, r: Ring): RingStand[] {
  const out: RingStand[] = [];
  for (let i = 0; i <= gates; i++) {
    const th = standAngle(i, r.Rm), o = ringPt(r, r.Rm, th), transfer = i === gates;
    out.push({ i, name: '', gx: o.x, top: th < 0, transfer, py: r.cy, lane: 340, outer: 500, intl: !transfer && i >= gates - intl, ox: o.x, oy: o.y, ang: th + Math.PI / 2 });
  }
  // gates are named along the arc from north to south, however they are opened
  for (const [intlGroup, prefix] of [[false, 'B'], [true, 'I']] as const) {
    out.filter(s => !s.transfer && s.intl === intlGroup).sort((a, b) => a.oy - b.oy).forEach((s, k) => { s.name = prefix + (k + 1); });
  }
  out[gates].name = 'A1';
  return out;
}

const frame = (g: Stand, dx: number, dy: number): Pt => ({ x: g.ox + dx * Math.cos(g.ang) - dy * Math.sin(g.ang), y: g.oy + dx * Math.sin(g.ang) + dy * Math.cos(g.ang) });
/** From the terminal end of the spoke, through the hub, along the rim to a gate's holdroom. */
export function ringToHall(l: Layout, g: Stand, j: number): Pt[] {
  const r = l.ring!;
  return [{ x: l.pier.x0 + 10, y: r.cy + j }, ...arcPts(r, r.Rm + j, 0, angleOf(r, g)), frame(g, -40, j)];
}
/** The other way: from a gate along the rim to the spoke and back to the terminal. */
export function ringFromGate(l: Layout, g: Stand): Pt[] {
  const r = l.ring!;
  return [...arcPts(r, r.Rm, angleOf(r, g), 0), { x: l.pier.x0 + 6, y: r.cy }];
}

/** Everything a plane needs from the runway to the hook ends of the hub, shared by the painter and the plane paths. */
export function ringTaxiways(l: Layout): { lane: Pt[]; out: Pt[]; link: Pt[]; hookN: Pt[]; hookS: Pt[] } {
  const r = l.ring!, R = l.tw.rx;
  const lane = arcPts(r, r.Rt, -r.thMax - .1, r.thMax + .1), out = arcPts(r, r.Ro, -r.thEnd, r.thEnd);
  const link = [{ x: R, y: 620 }, { x: R - 110, y: 740 }, { x: R - 110, y: r.cy - 100 }, { x: R - 170, y: r.cy }, { x: r.cx + r.Rt, y: r.cy }];
  const hook = (d: -1 | 1) => { const e = ringPt(r, r.Ro, d * r.thEnd), y = d < 0 ? r.yN : r.yS; return [e, { x: e.x - 200, y: e.y }, { x: e.x - 200, y }, { x: R - 60, y }, { x: R, y: y - d * 40 }]; };
  return { lane, out, link, hookN: hook(-1), hookS: hook(1) };
}
