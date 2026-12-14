import type { AirportDef } from '../sim/config';
import type { Layout } from '../sim/layout';
import { hallSlot, P, rotPt, yAt } from '../sim/planes';
import { ringTaxiways } from '../sim/ring';
import type { PlaneKind } from '../sim/stats';
import { getArt } from './art';
import { isRtl, t } from '../i18n';

export type Ctx = CanvasRenderingContext2D;
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Canvas text follows the language: Hebrew lays out right to left. Alignment stays physical (left/center), so signs keep their place. */
export const textDir = (): CanvasDirection => isRtl() ? 'rtl' : 'ltr';

export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function txt(c: Ctx, t: string, x: number, y: number, col: string, size: number, align: CanvasTextAlign = 'center', weight = 700) {
  c.fillStyle = col; c.font = `${weight} ${size}px "Noto Sans Hebrew",system-ui,"Segoe UI",sans-serif`; c.textAlign = align; c.direction = textDir(); c.fillText(t, x, y);
}
function sign(g: Ctx, x: number, y: number, t: string) {
  g.font = '800 13px "Noto Sans Hebrew",system-ui,sans-serif'; g.direction = textDir(); const tw = g.measureText(t).width + 26;
  g.fillStyle = 'rgba(0,0,0,.18)'; rr(g, x - tw / 2 + 2, y + 3, tw, 22, 5); g.fill();
  g.fillStyle = '#263544'; rr(g, x - tw / 2, y, tw, 22, 5); g.fill();
  g.fillStyle = '#f5c542'; g.textAlign = 'center'; g.fillText(t, x, y + 16);
}
function line(g: Ctx, pts: number[][], w: number, col: string, dash: number[] = []) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash);
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.setLineDash([]);
}
/** The round concourse: a ring (or just the arc the stands use) round a garden, with the spoke that joins it to the terminal. */
function hubShell(g: Ctx, l: Layout, floor: string) {
  const r = l.ring!, a0 = r.full ? 0 : -(r.thMax + .3), a1 = r.full ? Math.PI * 2 : r.thMax + .3, ro = r.Rm + 90, ri = r.Rm - 90;
  const band = (dx: number, dy: number, grow: number) => { g.beginPath(); g.arc(r.cx + dx, r.cy + dy, ro + grow, a0, a1); g.arc(r.cx + dx, r.cy + dy, ri - grow, a1, a0, true); g.closePath(); };
  const sx0 = l.pier.x0 - 4, sx1 = r.cx + r.Rm, sw = 60;
  g.fillStyle = 'rgba(0,0,0,.14)'; band(6, 8, 0); g.fill(); g.fillRect(sx0 + 4, r.cy - sw + 8, sx1 - sx0, sw * 2);
  if (r.full) { g.fillStyle = floor; g.beginPath(); g.arc(r.cx, r.cy, ri - 6, 0, 7); g.fill(); g.fillStyle = '#cfe0c2'; g.beginPath(); g.arc(r.cx, r.cy, ri - 26, 0, 7); g.fill(); line(g, Array.from({ length: 49 }, (_, k) => [r.cx + (ri - 70) * Math.cos(k / 48 * 6.2832), r.cy + (ri - 70) * Math.sin(k / 48 * 6.2832)]), 8, '#e9e1c8'); for (let k = 0; k < 9; k++) tree(g, r.cx + (ri - 130) * Math.cos(k * .698 + .3), r.cy + (ri - 130) * Math.sin(k * .698 + .3), 16, false); }
  if (!r.full) { g.fillStyle = '#7ec4d2'; g.beginPath(); g.arc(r.cx, r.cy, ri - 18, 0, 7); g.fill(); g.fillStyle = '#9ad7e0'; g.beginPath(); g.arc(r.cx, r.cy, ri - 52, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; for (const k of [.45, .7]) { g.beginPath(); g.arc(r.cx, r.cy, (ri - 18) * k, .3, 2.2); g.stroke(); } }
  g.fillStyle = '#dfe9e6'; band(0, 0, 0); g.fill();
  g.strokeStyle = 'rgba(150,204,220,.95)'; g.lineWidth = 6; g.beginPath(); g.arc(r.cx, r.cy, ro, a0, a1); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(r.cx, r.cy, ri, a0, a1); g.stroke();
  g.fillStyle = '#dfe9e6'; g.fillRect(sx0, r.cy - sw, sx1 - sx0, sw * 2);
  g.strokeStyle = 'rgba(150,204,220,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(sx0, r.cy - sw); g.lineTo(sx1, r.cy - sw); g.moveTo(sx0, r.cy + sw); g.lineTo(sx1, r.cy + sw); g.stroke();
  g.fillStyle = '#c9dbd6'; g.fillRect(sx0, r.cy - 12, sx1 - sx0, 24);
  for (const y of [r.cy - 9, r.cy + 3]) { g.fillStyle = '#9fb3ae'; g.fillRect(sx0 + 100, y, sx1 - sx0 - 200, 6); }
}
function tree(g: Ctx, x: number, y: number, r: number, light: boolean) {
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.arc(x + 4, y + 5, r, 0, 7); g.fill();
  g.fillStyle = light ? '#8fae8a' : '#6f9a5c'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = light ? '#b6cbb0' : '#86b070'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .55, 0, 7); g.fill();
}
function snakeTape(g: Ctx, h: { x: number; y: number }, len: number, sp: number, rows: number) {
  for (let r = 0; r < rows; r++) {
    const y = h.y + r * 17 + 8.5, x1 = h.x + 9, x0 = h.x - (len - 1) * sp - 9, gap = 22;
    const a = r % 2 ? x0 : x0 + gap, b = r % 2 ? x1 - gap : x1;
    line(g, [[a, y], [b, y]], 2, 'rgba(196,84,90,.55)');
    g.fillStyle = '#8a939a'; for (let x = a; x <= b + 1; x += (b - a) / 3) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  }
}

/** Top-down airliner, nose up at heading 0. Used both for the body textures and (via planeShadow) for ground shadows. */
export function drawPlaneBody(c: Ctx, col: string, kind: PlaneKind = 'narrow') {
  c.strokeStyle = '#8fa0a8'; c.lineWidth = 1.3; c.lineJoin = 'round';
  for (const m of [-1, 1]) {
    const wg = c.createLinearGradient(12 * m, 0, 74 * m, 0); wg.addColorStop(0, '#f4f7f8'); wg.addColorStop(1, '#cdd7db');
    c.fillStyle = wg; c.beginPath(); c.moveTo(12 * m, -12); c.lineTo(74 * m, 20); c.lineTo(74 * m, 32); c.lineTo(12 * m, 10); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(70 * m, 22); c.lineTo(76 * m, 20); c.lineTo(76 * m, 34); c.lineTo(72 * m, 33); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,140,150,.55)'; c.lineWidth = .9; c.beginPath(); c.moveTo(18 * m, 6); c.lineTo(70 * m, 28); c.moveTo(16 * m, -2); c.lineTo(52 * m, 14); c.stroke(); c.strokeStyle = '#8fa0a8'; c.lineWidth = 1.3;
    const tg = c.createLinearGradient(10 * m, 0, 34 * m, 0); tg.addColorStop(0, '#f4f7f8'); tg.addColorStop(1, '#cdd7db');
    c.fillStyle = tg; c.beginPath(); c.moveTo(10 * m, 50); c.lineTo(34 * m, 64); c.lineTo(34 * m, 70); c.lineTo(10 * m, 62); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#b9c5ca'; rr(c, m * 38 - 5.5, 6, 11, 28, 5.5); c.fill(); c.stroke();
    c.fillStyle = '#4d5a63'; c.beginPath(); c.ellipse(m * 38, 8, 4, 2.4, 0, 0, 7); c.fill();
    if (kind === 'wide') { c.fillStyle = '#b9c5ca'; rr(c, m * 56 - 5, 16, 10, 24, 5); c.fill(); c.stroke(); c.fillStyle = '#4d5a63'; c.beginPath(); c.ellipse(m * 56, 18, 3.6, 2.2, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#8fa0a8';
  }
  const fg = c.createLinearGradient(-13, 0, 13, 0); fg.addColorStop(0, '#ffffff'); fg.addColorStop(.55, '#f4f7f8'); fg.addColorStop(1, '#d3dde1');
  c.fillStyle = fg;
  c.beginPath(); c.moveTo(-13, -40); c.quadraticCurveTo(-13, -68, 0, -70); c.quadraticCurveTo(13, -68, 13, -40); c.lineTo(13, 52);
  c.quadraticCurveTo(13, 74, 0, 74); c.quadraticCurveTo(-13, 74, -13, 52); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(-13, 44); c.lineTo(13, 44); c.lineTo(13, 52); c.quadraticCurveTo(13, 74, 0, 74); c.quadraticCurveTo(-13, 74, -13, 52); c.closePath(); c.fill();
  c.fillRect(-2, -34, 4, 78);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-10, -36, 2, 78);
  c.fillStyle = '#35505e'; c.beginPath(); c.moveTo(-8, -54); c.quadraticCurveTo(0, -63, 8, -54); c.lineTo(6, -47); c.lineTo(-6, -47); c.fill();
  c.fillStyle = '#a8cdd7'; for (let y2 = -38; y2 < 42; y2 += 8) { c.fillRect(-10.5, y2, 3, 4); c.fillRect(7.5, y2, 3, 4); }
  c.fillStyle = '#F2A541'; c.fillRect(-15, -39, 4, 10);
}
export const PLANE_TEX = 200;
export function planeTexture(col: string, kind: PlaneKind = 'narrow'): HTMLCanvasElement {
  const cv = mk(PLANE_TEX, PLANE_TEX), c = cv.getContext('2d')!, art = getArt('plane_' + kind, 'plane');
  if (art) { c.imageSmoothingQuality = 'high'; c.drawImage(art, 26, 30, 148, 144); return cv; }   // hand-made art: nose up, fills about 148 x 144 of the 200 x 200 canvas
  c.translate(PLANE_TEX / 2, PLANE_TEX / 2); c.scale(kind === 'wide' ? 1.1 : kind === 'regional' ? .92 : 1, 1); drawPlaneBody(c, col, kind); return cv;
}
export function planeShadowTexture(): HTMLCanvasElement {
  const cv = mk(PLANE_TEX, PLANE_TEX), c = cv.getContext('2d')!; c.translate(PLANE_TEX / 2, PLANE_TEX / 2);
  c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 0, 13, 72, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(-74, 26); c.lineTo(0, -14); c.lineTo(74, 26); c.lineTo(0, 10); c.fill(); return cv;
}

function palm(g: Ctx, x: number, y: number, r: number) {
  g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.arc(x + 5, y + 6, r * .8, 0, 7); g.fill();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; g.fillStyle = i % 2 ? '#4f9a57' : '#3f8a4b';
    g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .62, r * .2, a, 0, 7); g.fill();
  }
  g.fillStyle = '#8a5a3c'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
}
function rock(g: Ctx, x: number, y: number, r: number, col: string) {
  g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r * .7, 0, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * .72, .3, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(x - r * .25, y - r * .25, r * .45, r * .25, .3, 0, 7); g.fill();
}
function cactus(g: Ctx, x: number, y: number, r: number) {
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(x + 3, y + 4, r * .5, r * .3, 0, 0, 7); g.fill();
  g.fillStyle = '#5e8f55'; rr(g, x - 2.5, y - r * .8, 5, r * 1.4, 2.5); g.fill(); rr(g, x - r * .6, y - r * .3, r * .6, 4, 2); g.fill(); rr(g, x, y - r * .1, r * .6, 4, 2); g.fill();
}
/** Biome scenery: trees, palms, cacti and rocks. */
function decor(g: Ctx, biome: AirportDef['biome'], x: number, y: number, r: number, k: number) {
  if (biome === 'tropic') palm(g, x, y, r);
  else if (biome === 'sand') { if (k < .5) rock(g, x, y, r * .8, '#c9b48f'); else cactus(g, x, y, r); }
  else if (biome === 'outback') { if (k < .6) rock(g, x, y, r * .9, '#b5694a'); else if (k < .8) cactus(g, x, y, r * .8); else tree(g, x, y, r * .6, false); }
  else tree(g, x, y, r, biome === 'snow');
}
/** Paints the whole static world for one airport. Everything that does not move lives in this one texture. */
export function paintBackground(def: AirportDef, l: Layout): HTMLCanvasElement {
  const { W, H, PC, term, zone, tw } = l, pal = def.palette, cv = mk(W, H), g = cv.getContext('2d')!;
  let seed = 11 + def.idx * 7; const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = pal.grass; g.fillRect(0, 0, W, H);
  for (let i = 0; i < Math.round(W / 3); i++) { g.fillStyle = srand() < .5 ? pal.grass2 : pal.grass; g.beginPath(); g.ellipse(srand() * W, srand() * H, 6 + srand() * 18, 3 + srand() * 8, 0, 0, 7); g.fill(); }

  // landside: parking, road, curb
  g.fillStyle = '#8e959b'; rr(g, 20, 110, 190, H - 200, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
  for (let y = 130; y < H - 110; y += 26) for (const x of [30, 130]) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y); g.stroke();
    if (srand() < .62) { g.fillStyle = ['#c8472f', '#3d405b', '#2f6f8f', '#e8e8e2', '#6b8e5a', '#8c8c8c'][Math.floor(srand() * 6)]; rr(g, x + 12, y + 4, 44, 18, 4); g.fill(); g.fillStyle = 'rgba(28,40,50,.6)'; g.fillRect(x + 18, y + 6, 8, 14); }
  }
  g.fillStyle = '#2f6fb0'; rr(g, 98, 70, 34, 34, 6); g.fill(); txt(g, 'P', 115, 96, '#fff', 24, 'center', 900);
  g.fillStyle = '#7b838b'; g.fillRect(228, 0, 154, H); g.fillStyle = '#6a7279'; g.fillRect(228, 0, 4, H); g.fillRect(378, 0, 4, H);
  line(g, [[305, 0], [305, H]], 2, '#e8e4d4', [16, 14]);
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2;
  for (const by of l.bays) { g.strokeRect(316, by - 60, 56, 120); txt(g, t('DROP-OFF'), 344, by + 74, 'rgba(255,255,255,.6)', 9); }
  for (const cy of [250, H - 250]) for (let x = 236; x < 376; x += 14) { g.fillStyle = '#e9e6da'; g.fillRect(x, cy - 16, 8, 32); }
  g.fillStyle = '#ddd5c2'; g.fillRect(382, 220, 38, H - 440); g.fillStyle = 'rgba(31,122,140,.22)'; g.fillRect(368, term.y0, 52, term.y1 - term.y0);
  g.fillStyle = '#8e959b'; rr(g, 450, 150, 360, 130, 10); g.fill(); txt(g, t('CAR RENTAL'), 630, 140, '#5b6a73', 12, 'center', 800);
  for (let x = 470; x < 790; x += 32) { g.fillStyle = ['#f4f4f0', '#3d405b', '#c8472f'][Math.floor(srand() * 3)]; rr(g, x, 175, 20, 38, 4); g.fill(); rr(g, x, 220, 20, 38, 4); g.fill(); }
  g.fillStyle = '#7b838b'; rr(g, 880, 160, 460, 110, 12); g.fill(); txt(g, t('BUS & SHUTTLE STATION'), 1110, 150, '#5b6a73', 12, 'center', 800);
  for (let x = 910; x < 1320; x += 100) { g.fillStyle = 'rgba(31,122,140,.5)'; g.fillRect(x, 240, 70, 14); g.fillStyle = '#1F7A8C'; rr(g, x + 4, 180, 30, 52, 5); g.fill(); }

  // airside pavement, taxiways, stands
  const ax0 = term.x1, ax1 = tw.inX + 70;
  g.fillStyle = pal.paving; g.fillRect(ax0, 190, ax1 - ax0, H - 380);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
  for (let x = ax0; x < ax1; x += 40) { g.beginPath(); g.moveTo(x, 190); g.lineTo(x, H - 190); g.stroke(); }
  for (let y = 190; y < H - 190; y += 40) { g.beginPath(); g.moveTo(ax0, y); g.lineTo(ax1, y); g.stroke(); }
  const T = tw, rg = l.ring, inY = [...new Set(l.stands.map(s => yAt(s, s.lane)))].sort((a, b) => a - b), outY = [...new Set(l.stands.map(s => yAt(s, s.outer)))].sort((a, b) => a - b);
  const taxi: number[][][] = rg ? Object.values(ringTaxiways(l)).map(pts => pts.map(p => [p.x, p.y])) : [
    ...outY.map(y => [[ax0 + 40, y], [T.outX, y]]), ...inY.filter(y => !outY.includes(y)).map(y => [[ax0 + 80, y], [T.inX, y]]),
    [[T.inX, Math.min(inY[0], PC)], [T.inX, Math.max(inY[inY.length - 1], PC)]],
    [[T.outX, outY[outY.length - 1]], [T.outX, 150], [T.outX + 110, 105], [T.rx, 150]], [[T.rx, 620], [T.rx - 80, PC], [T.inX, PC]],
  ];
  for (const pts of taxi) { line(g, pts, 66, '#646c73'); line(g, pts, 60, '#717980'); }
  for (const s of l.stands) {
    if (rg) {
      g.save(); g.translate(s.ox, s.oy); g.rotate(s.ang);
      g.fillStyle = '#b9c0c4'; g.fillRect(-105, -310, 210, 220);
      g.strokeStyle = '#c8472f'; g.lineWidth = 2; g.setLineDash([10, 6]); g.strokeRect(-102, -307, 204, 214); g.setLineDash([]);
      line(g, [[0, -340], [0, -118]], 2.5, '#e8c65a'); line(g, [[-10, -116], [10, -116]], 4, '#e8c65a');
      g.restore();
      const n = P(l, s, -70, -280); txt(g, s.name, n.x, n.y + 8, 'rgba(255,255,255,.85)', 22, 'center', 900);
      continue;
    }
    const sy = s.top ? s.py - 310 : s.py + 90;
    g.fillStyle = '#b9c0c4'; g.fillRect(s.gx - 115, sy, 230, 220);
    g.strokeStyle = '#c8472f'; g.lineWidth = 2; g.setLineDash([10, 6]); g.strokeRect(s.gx - 112, sy + 3, 224, 214); g.setLineDash([]);
    line(g, [[s.gx, yAt(s, 340)], [s.gx, yAt(s, 118)]], 2.5, '#e8c65a'); line(g, [[s.gx - 10, yAt(s, 116)], [s.gx + 10, yAt(s, 116)]], 4, '#e8c65a');
    line(g, [[s.gx, yAt(s, 340)], [s.gx - 40, yAt(s, 450)], [s.gx - 70, yAt(s, 500)]], 2, 'rgba(232,198,90,.5)', [8, 8]);
    txt(g, s.name, s.gx - 80, yAt(s, 280) + (s.top ? 8 : 4), 'rgba(255,255,255,.85)', 22, 'center', 900);
  }
  for (const pts of taxi) line(g, pts, 2.5, '#e8c65a');
  // runway 18/36
  const RX = T.rx;
  g.fillStyle = '#3b4249'; g.fillRect(RX - 40, 30, 80, H - 60);
  line(g, [[RX - 34, 30], [RX - 34, H - 30]], 2, '#e9e9e9'); line(g, [[RX + 34, 30], [RX + 34, H - 30]], 2, '#e9e9e9'); line(g, [[RX, 150], [RX, H - 150]], 3, '#eee', [30, 22]);
  for (const ty of [44, H - 88]) for (let k = 0; k < 8; k++) { g.fillStyle = '#e9e9e9'; g.fillRect(RX - 32 + k * 8.4, ty, 5, 44); }
  txt(g, '18', RX, 124, '#e9e9e9', 22, 'center', 900);
  g.save(); g.translate(RX, H - 124); g.rotate(Math.PI); txt(g, '36', 0, 0, '#e9e9e9', 22, 'center', 900); g.restore();
  for (const ty of [220, 290, H - 290, H - 220]) { g.fillStyle = '#e9e9e9'; g.fillRect(RX - 26, ty, 10, 36); g.fillRect(RX + 16, ty, 10, 36); }
  g.fillStyle = '#f5c542'; for (let y = 40; y < H - 30; y += 46) { g.beginPath(); g.arc(RX - 42, y, 2.2, 0, 7); g.fill(); g.beginPath(); g.arc(RX + 42, y, 2.2, 0, 7); g.fill(); }
  g.save(); g.translate(RX + 75, PC + 10); g.rotate(Math.PI / 2); txt(g, t('RUNWAY 18 / 36'), 0, 0, 'rgba(60,70,60,.45)', 26, 'center', 900); g.restore();

  // terminal building
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(420, term.y0 + 6, term.x1 - 406, term.y1 - term.y0 + 8);
  g.fillStyle = '#8f8572'; g.fillRect(412, term.y0 - 8, term.x1 - 404, term.y1 - term.y0 + 16);
  const zn = (x0: number, x1: number, col: string, ln: string) => {
    g.fillStyle = col; g.fillRect(x0, term.y0, x1 - x0, term.y1 - term.y0); g.strokeStyle = ln; g.lineWidth = 1;
    for (let x = x0; x <= x1; x += 40) { g.beginPath(); g.moveTo(x, term.y0); g.lineTo(x, term.y1); g.stroke(); }
    for (let y = term.y0; y <= term.y1; y += 40) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  };
  zn(420, zone.chk, pal.floor, '#d4dcdf'); zn(zone.chk, zone.sec, '#e6e3d8', '#d6d2c4'); zn(zone.sec, term.x1, pal.plaza, '#e5d9bb');
  g.fillStyle = '#8f8572'; g.fillRect(zone.chk - 3, term.y0, 6, 120); g.fillRect(zone.chk - 3, term.y1 - 120, 6, 50);
  g.fillStyle = 'rgba(150,204,220,.85)';
  const gaps = [l.priLane.y, ...l.lanes.map(p => p.y), l.claimY - 20, l.claimY + 20].sort((a, b) => a - b);
  for (let i = 0; i <= gaps.length; i++) { const y0 = i ? gaps[i - 1] + 28 : term.y0, y1 = i < gaps.length ? gaps[i] - 4 : term.y1; g.fillRect(zone.sec - 3, y0, 6, y1 - y0); }
  g.fillStyle = 'rgba(150,204,220,.9)'; g.fillRect(414, term.y0, 8, term.y1 - term.y0);
  for (const dy of l.doors) { g.fillStyle = '#f2f2ec'; g.fillRect(412, dy - 26, 12, 52); g.fillStyle = '#F2A541'; g.fillRect(412, dy - 28, 12, 3); g.fillRect(412, dy + 25, 12, 3); }
  g.fillStyle = '#f2f2ec'; g.fillRect(412, l.exitY - 26, 12, 52); g.fillStyle = '#2E8B57'; g.fillRect(412, l.exitY - 28, 12, 3); g.fillRect(412, l.exitY + 25, 12, 3);   // arrivals door
  g.fillStyle = '#c9d1d6'; g.fillRect(940, l.claimY - 56, 168, 112);   // the claim hall floor
  if (l.claims.length) sign(g, 995, l.claimY - 72, t('BAGGAGE CLAIM'));
  g.fillStyle = '#2E8B57'; rr(g, 386, l.exitY - 40, 18, 80, 4); g.fill();
  g.save(); g.translate(395, l.exitY); g.rotate(-Math.PI / 2); txt(g, t('ARRIVALS'), 0, 4, '#fff', 11, 'center', 800); g.restore();
  for (const [b, r, cities] of [['DEPARTURES', l.boards.dep, 'TO'], ['ARRIVALS', l.boards.arr, 'FROM']] as const) {
    g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, r.x0 + 2, r.y0 + 3, r.x1 - r.x0, r.y1 - r.y0, 5); g.fill();
    g.fillStyle = '#1d2a33'; rr(g, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, 5); g.fill();
    g.fillStyle = '#2c3f4c'; g.fillRect(r.x0 + 3, r.y0 + 11, r.x1 - r.x0 - 6, 1);
    txt(g, t(b), r.x0 + 6, r.y0 + 9, '#f2a541', 8, 'left', 900);
    for (const [lab, dx] of [[t('FLIGHT'), 6], [t(cities), 50], [t('GATE'), r.x1 - r.x0 - 82], [t('STATUS'), r.x1 - r.x0 - 52]] as const) txt(g, lab, r.x0 + dx, r.y0 + 9, '#8fa3b0', 5, 'left', 800);
  }
  for (const r of l.chkIsles) {
    g.fillStyle = '#9aa5ab'; rr(g, r.x0 + 18, r.y0, 12, r.y1 - r.y0, 4); g.fill(); g.fillStyle = '#c9d1d6'; rr(g, r.x0, r.y0, 16, r.y1 - r.y0, 4); g.fill();
  }
  for (const r of l.bagIsles) {
    g.fillStyle = '#b0a58f'; rr(g, r.x0 + 18, r.y0, 12, r.y1 - r.y0, 4); g.fill(); g.fillStyle = '#d9c9a4'; rr(g, r.x0, r.y0, 16, r.y1 - r.y0, 4); g.fill();
    sign(g, r.x0 + 15, r.y0 - 22, t('BAG DROP'));
  }
  snakeTape(g, l.chkHead, 8, 16, 8); snakeTape(g, l.secHead, 8, 15, 14); snakeTape(g, l.bagHead, 8, 16, 5);
  const tableArt = getArt('coffee_table');
  for (const ty of l.tables) for (let x = 1160; x < term.x1 - 10; x += 58) {
    if (tableArt) { g.imageSmoothingQuality = 'high'; g.drawImage(tableArt, x - 26, ty - 15, 52, 52 * tableArt.height / tableArt.width); continue; }
    g.fillStyle = '#d8c9a8'; g.beginPath(); g.arc(x, ty, 11, 0, 7); g.fill();
    g.fillStyle = '#b9a47c'; for (const a of [0, 1.57, 3.14, 4.71]) { g.beginPath(); g.arc(x + Math.cos(a) * 16, ty + Math.sin(a) * 16, 4, 0, 7); g.fill(); }
  }
  for (const [x, y] of [[440, term.y0 + 20], [440, term.y1 - 20], [800, term.y0 + 20], [800, term.y1 - 20], [1130, PC - 50], [1130, PC + 50], [term.x1 - 15, PC - 230], [term.x1 - 15, PC + 230]]) {
    g.fillStyle = '#b8977a'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#5f9a55'; g.beginPath(); g.arc(x, y - 3, 8, 0, 7); g.fill();
  }

  // piers with holdrooms
  if (rg) hubShell(g, l, pal.floor);
  else for (const pr of l.piers) {
    const pw = pr.x1 - (term.x1 - 4), y0 = pr.y - 90;
    g.fillStyle = 'rgba(0,0,0,.14)'; rr(g, term.x1 + 4, y0 + 8, pw, 180, 60); g.fill();
    g.fillStyle = '#dfe9e6'; rr(g, term.x1 - 4, y0, pw, 180, [0, 60, 60, 0]); g.fill();
    g.strokeStyle = 'rgba(150,204,220,.95)'; g.lineWidth = 6; rr(g, term.x1 - 4, y0, pw, 180, [0, 60, 60, 0]); g.stroke();
    g.fillStyle = '#c9dbd6'; g.fillRect(term.x1, pr.y - 12, pr.x1 - term.x1 - 40, 24);
    for (const y of [pr.y - 9, pr.y + 3]) { g.fillStyle = '#9fb3ae'; g.fillRect(term.x1 + 100, y, pr.x1 - term.x1 - 210, 6); }
  }  for (const s of l.stands) {
    if (rg) {
      g.save(); g.translate(s.ox, s.oy); g.rotate(s.ang);
      for (let r = 0; r < 3; r++) { g.fillStyle = '#c6d4d0'; rr(g, -118, -79 + r * 16, 125, 10, 4); g.fill(); }
      g.fillStyle = '#1F7A8C'; rr(g, 43, -59, 14, 18, 3); g.fill();
      g.fillStyle = '#7f8c93'; g.beginPath(); g.arc(60, -98, 10, 0, 7); g.fill();
      g.restore(); continue;
    }
    for (let r = 0; r < 3; r++) {
      const a = hallSlot(l, s, r * 10), b = hallSlot(l, s, r * 10 + 9);
      g.fillStyle = '#c6d4d0'; rr(g, Math.min(a.x, b.x) - 6, a.y - 5, Math.abs(b.x - a.x) + 12, 10, 4); g.fill();
    }
    const c = P(l, s, 50, -50); g.fillStyle = '#1F7A8C'; rr(g, c.x - 7, c.y - 9, 14, 18, 3); g.fill();
    const r0 = rotPt(l, s); g.fillStyle = '#7f8c93'; g.beginPath(); g.arc(r0.x, r0.y, 10, 0, 7); g.fill();
  }

  // railway above the terminal, with a platform where the train stops
  if (!def.noArr?.includes('train')) {
    const ry = l.rail.y, sx = l.rail.stopX;
    g.fillStyle = '#9a8f7c'; g.fillRect(0, ry - 16, W, 32);
    g.fillStyle = '#6d5f49'; for (let x = 0; x < W; x += 12) g.fillRect(x, ry - 14, 4, 28);
    line(g, [[0, ry - 7], [W, ry - 7]], 3, '#c9ced1'); line(g, [[0, ry + 7], [W, ry + 7]], 3, '#c9ced1');
    g.fillStyle = 'rgba(0,0,0,.14)'; rr(g, sx - 215, ry + 22, 440, 34, 6); g.fill();
    g.fillStyle = '#d8d2c4'; rr(g, sx - 220, ry + 20, 440, 32, 6); g.fill(); g.fillStyle = '#e9e4d6'; g.fillRect(sx - 214, ry + 24, 428, 4);
    g.fillStyle = '#1F7A8C'; rr(g, sx - 90, ry + 36, 180, 12, 4); g.fill(); txt(g, t('TRAIN STATION'), sx, ry + 46, '#fff', 9, 'center', 800);
    g.fillStyle = '#c9d1d6'; for (let x = sx - 200; x < sx + 210; x += 70) g.fillRect(x, ry + 24, 4, 4);
    g.fillStyle = '#c8472f'; g.fillRect(8, ry - 18, 26, 4); g.fillStyle = '#e9e9e2'; for (let x = 238; x < 372; x += 14) g.fillRect(x, ry - 16, 6, 32);
  }
  // signs and decor
  sign(g, 735, 336, t('CHECK-IN')); sign(g, 965, 336, t('SECURITY')); sign(g, 1110 + (term.x1 - 1110) / 2, PC - 230, t('SHOPS & DINING')); for (const [k, pr] of l.piers.entries()) { const n = l.stands.filter(s => !s.transfer && s.py === pr.y).length; sign(g, term.x1 + 50, pr.y - 125, k === 2 ? t('GATES D1-D{n}  >>', { n }) : k ? t('GATES C1-C{n}  >>', { n }) : t('GATES B1-B{n}  >>', { n })); }
  g.fillStyle = '#1F7A8C'; rr(g, 386, PC - 50, 18, 100, 4); g.fill();
  g.save(); g.translate(395, PC); g.rotate(-Math.PI / 2); txt(g, t('DEPARTURES'), 0, 4, '#fff', 11, 'center', 800); g.restore();
  const hx = term.x1 + 120;
  g.fillStyle = '#7a8086'; g.fillRect(hx, H - 150, 340, 120); g.fillStyle = '#8f969c'; g.fillRect(hx, H - 150, 340, 18); txt(g, t('HANGAR'), hx + 170, H - 80, '#e9ecee', 18, 'center', 900);
  for (const x of [hx + 490, hx + 550, hx + 610]) { g.fillStyle = '#dfe3e6'; g.beginPath(); g.arc(x, H - 90, 24, 0, 7); g.fill(); g.strokeStyle = '#a9b1b6'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#8b949b'; g.beginPath(); g.arc(T.inX - 30, H - 100, 26, 0, 7); g.fill(); g.fillStyle = '#7ab8c9'; g.beginPath(); g.arc(T.inX - 30, H - 100, 16, 0, 7); g.fill();
  txt(g, t('TOWER'), T.inX - 30, H - 54, '#5b6a73', 11, 'center', 800); txt(g, t('PARKING'), 115, H - 60, '#5b6a73', 13, 'center', 900);
  for (let i = 0; i < 70 + W / 60; i++) {
    const x = srand() * W, y = srand() * H;
    if (Math.abs(y - l.rail.y) < 40 || (x > 200 && x < 420) || (x > 410 && x < term.x1 + 10 && y > 130 && y < term.y1 + 20) || (x > term.x1 - 10 && x < T.rx + 80 && y > 20 && y < H - 170) || (x < 215 && y > 100 && y < H - 80)) continue;
    decor(g, def.biome, x, y, 10 + srand() * 10, srand());
  }
  return cv;
}
export function miniMap(bg: HTMLCanvasElement, w = 240): HTMLCanvasElement {
  const m = mk(w, Math.round(w * bg.height / bg.width)); m.getContext('2d')!.drawImage(bg, 0, 0, m.width, m.height); return m;
}
