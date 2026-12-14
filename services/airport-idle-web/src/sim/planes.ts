import { clamp, dist, wrapA } from './util';
import type { Layout, Pt, Stand } from './layout';
import { angleOf, arcPts, ringPt, sideOf } from './ring';
import type { Path, PathPt, Plane } from './types';
import type { PlaneKind } from './stats';

/* Stand geometry is defined for a top-side stand and point-mirrored around the pier centre line for bottom stands. */
/** A point in a stand's own frame (see Stand): dx along the pier, dy away from the aircraft. */
export const P = (_l: Layout, g: Stand, dx: number, dy: number): Pt => {
  const c = Math.abs(Math.cos(g.ang)) < 1e-9 ? 0 : Math.cos(g.ang), s = Math.abs(Math.sin(g.ang)) < 1e-9 ? 0 : Math.sin(g.ang);
  return { x: g.ox + dx * c - dy * s, y: g.oy + dx * s + dy * c };
};
const sc = (g: Stand) => (g as { scale?: number }).scale ?? 1;
const HOLD_MAX = 4, GHOST_T = 5;
/** Y of a point `d` away from the pier centre line, on the side where this stand's aircraft park. */
export const yAt = (g: Stand, d: number) => g.top ? g.py - d : g.py + d;
export const standC = (l: Layout, g: Stand) => P(l, g, 0, -(120 + 70 * sc(g)));   // aircraft centre, nose toward the pier
/** Cabin door and bridge end move with the size of the parked aircraft: a bigger plane's nose reaches further toward the pier. */
export const doorPt = (l: Layout, g: Stand) => { const s = sc(g); return P(l, g, 13 * s, -120 - 35 * s); };
export const bridgeEnd = (l: Layout, g: Stand) => { const s = sc(g); return P(l, g, 13 * s + 9, -118 - 35 * s); };
export const rotPt = (l: Layout, g: Stand) => P(l, g, 60, -98);    // jet bridge rotunda on the pier wall
export const hallSlot = (l: Layout, g: Stand, i: number) =>
  i < 30 ? P(l, g, -112 + (i % 10) * 12.5, -74 + Math.floor(i / 10) * 16) : P(l, g, -112 + ((i - 30) % 16) * 9, -6);
export const gqSlot = (l: Layout, g: Stand, i: number) => P(l, g, 38 - Math.min(i, 5) * 13, -27);
export const seatX = (seat: number, rows = 6) => 330 + Math.floor(seat / 4) * Math.min(70, 440 / Math.max(1, rows));
export const seatY = (seat: number) => 90 + [-50, -26, 26, 50][seat % 4];

const ACC = 170;
/** Round the corners of a polyline into bezier arcs and cap the speed through each corner. */
export function smooth(pts: PathPt[], r = 70): PathPt[] {
  const out: PathPt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const A = pts[i - 1], B = pts[i], C = pts[i + 1], d1 = dist(A, B), d2 = dist(B, C), rr = Math.min(r, d1 / 2, d2 / 2);
    const p1 = { x: B.x + (A.x - B.x) / d1 * rr, y: B.y + (A.y - B.y) / d1 * rr, v: B.v, a: B.a };
    const p2 = { x: B.x + (C.x - B.x) / d2 * rr, y: B.y + (C.y - B.y) / d2 * rr };
    const ang = Math.abs(wrapA(Math.atan2(C.y - B.y, C.x - B.x) - Math.atan2(B.y - A.y, B.x - A.x)));
    const cv = Math.min(B.v || 120, C.v || 120, ang > .3 ? 140 - ang * 30 : 999);
    out.push(p1);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push({ x: u * u * p1.x + 2 * u * t * B.x + t * t * p2.x, y: u * u * p1.y + 2 * u * t * B.y + t * t * p2.y, v: cv, a: B.a });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export function mkPath(pts: PathPt[], free?: boolean): Path {
  let len = 0; const seg = [0];
  for (let i = 1; i < pts.length; i++) { len += dist(pts[i], pts[i - 1]); seg.push(len); }
  return { pts, seg, len, free };
}
export function posAt(pa: Path, s: number) {
  s = clamp(s, 0, pa.len); let i = 1;
  while (i < pa.pts.length - 1 && pa.seg[i] < s) i++;
  const a = pa.pts[i - 1], b = pa.pts[i], f = (s - pa.seg[i - 1]) / ((pa.seg[i] - pa.seg[i - 1]) || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, alt: (a.a || 0) + ((b.a || 0) - (a.a || 0)) * f, i };
}
export function follow(pl: Plane, pts: PathPt[], o: { free?: boolean; rev?: boolean; done?: (pl: Plane) => void } = {}) {
  pl.pa = mkPath(pts, o.free); pl.s = 0; pl.rev = !!o.rev; pl.done = o.done || null; pl.moving = true;
}
export function newPlane(col: string, pts: PathPt[], done: (pl: Plane) => void, kind: PlaneKind = 'narrow'): Plane {
  const pl: Plane = { col, v: pts[1].v || 100, hdg: Math.atan2(pts[1].x - pts[0].x, -(pts[1].y - pts[0].y)), alt: pts[0].a || 0,
    x: pts[0].x, y: pts[0].y, kind, pa: mkPath(pts), s: 0, rev: false, moving: true, done: null };
  follow(pl, pts, { done }); return pl;
}
/** Accelerate, brake for corners and the stand, hold behind slower traffic, and turn toward the path tangent. */
export function stepPlanes(planes: Plane[], dt: number) {
  for (const [pi, pl] of planes.entries()) {
    if (!pl.moving) continue;
    const pa = pl.pa, i = posAt(pa, pl.s).i;
    const segV = pa.pts[i].v || 120, nextV = i + 1 < pa.pts.length ? (pa.pts[i + 1].v || 120) : (pa.free ? segV : 0);
    let tgt = Math.min(segV, Math.sqrt(nextV * nextV + 2 * ACC * Math.max(0, pa.seg[i] - pl.s)));
    const mv = pl.rev ? pl.hdg + Math.PI : pl.hdg, hx = Math.sin(mv), hy = -Math.cos(mv);
    let held = false;
    if (pl.alt < .2 && !(pl.ghost! > 0)) for (const [oi, o] of planes.entries()) {
      if (o === pl || o.alt > .2) continue;
      const d = dist(o, pl); if (d > 185 || d < 1) continue;
      const ahead = ((o.x - pl.x) * hx + (o.y - pl.y) * hy) / d, omv = o.rev ? o.hdg + Math.PI : o.hdg, cosv = Math.cos(omv - mv);
      if (cosv < -.3 && pl.v < 1 && o.v < 1 && pi < oi) continue;   // nose to nose and both stopped: the earlier aircraft goes first
      if (ahead > .8 && (cosv > .3 || !o.moving || o.v < 60)) { tgt = Math.min(tgt, d < 165 ? 0 : o.v); held = true; }
    }
    // Two aircraft can hold for each other forever (head-on, or in a ring of queues). A plane held for too long ignores traffic until it is clear.
    if (pl.ghost! > 0) pl.ghost! -= dt;
    else if (held && pl.v < 1) { pl.hold = (pl.hold ?? 0) + dt; if (pl.hold > HOLD_MAX) { pl.ghost = GHOST_T; pl.hold = 0; } } else pl.hold = 0;
    pl.v = pl.v < tgt ? Math.min(tgt, pl.v + ACC * dt) : tgt;
    if (tgt > 0) pl.v = Math.max(pl.v, 6);
    pl.s = Math.min(pa.len, pl.s + pl.v * dt);
    const p = posAt(pa, pl.s), a = posAt(pa, pl.s - 6), b = posAt(pa, pl.s + 12);
    pl.x = p.x; pl.y = p.y; pl.alt = p.alt;
    if (dist(a, b) > 2) {
      const th = Math.atan2(b.x - a.x, -(b.y - a.y)) + (pl.rev ? Math.PI : 0);
      pl.hdg += clamp(wrapA(th - pl.hdg), -4 * dt, 4 * dt);
    }
    if (pl.s >= pa.len) { pl.moving = false; pl.v = 0; const d = pl.done; pl.done = null; if (d) d(pl); }
  }
}
/** Land on the runway, vacate by the high-speed exit, taxi in and park nose-in at the stand. */
export const inboundPath = (l: Layout, g: Stand): PathPt[] => {
  const ti = yAt(g, g.lane), R = l.tw.rx, PC = l.PC, r = l.ring;
  const pts: PathPt[] = r
    ? [{ x: R, y: -320, a: 1 }, { x: R, y: 170, v: 430, a: 0 }, { x: R, y: 620, v: 320 }, { x: R - 110, y: 740, v: 150 }, { x: R - 110, y: r.cy - 100, v: 220 }, { x: R - 170, y: r.cy, v: 200 },
      ...arcPts(r, r.Rt, 0, angleOf(r, g), 240), Object.assign(standC(l, g), { v: 60 })]
    : [{ x: R, y: -320, a: 1 }, { x: R, y: 170, v: 430, a: 0 }, { x: R, y: 620, v: 320 }, { x: R - 80, y: PC, v: 150 }, { x: l.tw.inX, y: PC, v: 160 },
      { x: l.tw.inX, y: ti, v: 240 }, { x: g.gx, y: ti, v: 240 }, Object.assign(standC(l, g), { v: 60 })];
  return smooth(pts.filter((p, i) => !i || dist(p, pts[i - 1]) > 1));
};
/** A tug pushes the aircraft tail-first onto the outer taxiway. Stands whose outer lane is the shared inner one just back onto that lane. */
export const pushbackPath = (l: Layout, g: Stand): PathPt[] => {
  const r = l.ring;
  if (r) {
    const th = angleOf(r, g), d = sideOf(r, g);
    return smooth([standC(l, g), Object.assign(P(l, g, 0, -350), { v: 50 }), { ...ringPt(r, r.Rm + 450, th + d * 40 / (r.Rm + 450)), v: 50 }, { ...ringPt(r, r.Ro, th + d * 70 / r.Ro), v: 40 }]);
  }
  return g.outer === g.lane
    ? smooth([standC(l, g), { x: g.gx, y: yAt(g, g.lane - 10), v: 50 }, { x: g.gx - 70, y: yAt(g, g.lane), v: 40 }])
    : smooth([standC(l, g), { x: g.gx, y: yAt(g, 350), v: 50 }, { x: g.gx - 40, y: yAt(g, 450), v: 50 }, { x: g.gx - 70, y: yAt(g, g.outer), v: 40 }]);
};
export const outboundPath = (l: Layout, g: Stand): PathPt[] => {
  const R = l.tw.rx, r = l.ring;
  if (r) {
    // along the departure lane to its end, round the hub's north or south end, then take off away from the hook (north stands run south, south stands run north)
    const d = sideOf(r, g), th = angleOf(r, g), e = ringPt(r, r.Ro, d * r.thEnd), y = d < 0 ? r.yN : r.yS, hx = e.x - 200;
    const tail: PathPt[] = d < 0
      ? [{ x: R, y: y + 40, v: 80 }, { x: R, y: 1000, v: 560, a: 0 }, { x: R, y: l.H + 450, v: 660, a: 1 }]
      : [{ x: R, y: y - 40, v: 80 }, { x: R, y: l.H - 1000, v: 560, a: 0 }, { x: R, y: -450, v: 660, a: 1 }];
    return smooth([...arcPts(r, r.Ro, th + d * 70 / r.Ro, d * r.thEnd, 240), { x: hx, y: e.y, v: 200 }, { x: hx, y, v: 200 }, { x: R - 60, y, v: 90 }, ...tail]);
  }
  const to = yAt(g, g.outer);
  return smooth([{ x: g.gx - 70, y: to }, { x: l.tw.outX, y: to, v: 240 }, { x: l.tw.outX, y: 150, v: 240 }, { x: R - 50, y: 105, v: 90 }, { x: R, y: 150, v: 80 },
    { x: R, y: 1000, v: 560, a: 0 }, { x: R, y: l.H + 450, v: 660, a: 1 }]);
};