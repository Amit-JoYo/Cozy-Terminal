import { seatMul } from '../sim/stats';
import { seatX, seatY, doorPt, rotPt } from '../sim/planes';
import { clamp, dist } from '../sim/util';
import type { World } from '../sim/world';
import { rr, txt } from './paint';
import { t } from '../i18n';

export const CAB_W = 800, CAB_H = 180;

/** Boarding strip for one gate: gate queue -> jet bridge -> cabin with premium seats highlighted. */
export function drawCabin(c: CanvasRenderingContext2D, w: World, gi: number) {
  const g = w.gates[gi] ?? w.gates[0]; if (!g) return;
  const dot = (x: number, y: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#f1c9a4'; c.beginPath(); c.arc(x + 4, y, 3.4, 0, 7); c.fill(); };
  c.clearRect(0, 0, CAB_W, CAB_H); c.fillStyle = '#e9eff0'; c.fillRect(0, 0, CAB_W, CAB_H); c.fillStyle = '#d9e7e3'; c.fillRect(0, 0, 150, CAB_H);
  txt(c, t('GATE {name}', { name: g.name }), 14, 20, '#1F7A8C', 13, 'left', 800); txt(c, t('{n} waiting in hall', { n: g.hall.length }), 14, 168, '#5b6a73', 11, 'left', 700);
  c.fillStyle = '#1F7A8C'; rr(c, 126, 62, 10, 36, 3); c.fill(); c.fillStyle = '#F2A541'; c.beginPath(); c.arc(131, 112, 6, 0, 7); c.fill();
  c.fillStyle = '#aeb9bf'; rr(c, 150, 76, 100, 28, 6); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1;
  for (let x = 158; x < 250; x += 10) { c.beginPath(); c.moveTo(x, 76); c.lineTo(x, 104); c.stroke(); }
  txt(c, t('JET BRIDGE'), 200, 70, '#6b7a86', 10);
  c.fillStyle = '#fffdf8'; c.strokeStyle = '#a9b6bc'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(250, 8); c.lineTo(690, 8); c.quadraticCurveTo(790, 8, 790, 90); c.quadraticCurveTo(790, 172, 690, 172); c.lineTo(250, 172); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e4ecee'; c.fillRect(256, 85, 520, 10); c.fillStyle = '#9ec6d0'; for (let x = 300; x < 760; x += 40) { c.fillRect(x, 4, 18, 5); c.fillRect(x, 171, 18, 5); }
  c.fillStyle = '#F2A541'; c.fillRect(246, 78, 8, 24);
  const rows = g.state === 'boarding' ? g.cap / 4 : w.st.cap / 4, occ: Record<number, typeof g.cab[number]> = {};
  for (const p of g.cab) if (p.cs === 'seated') occ[p.seat] = p;
  for (let r = 0; r < rows; r++) {
    txt(c, String(r + 1), seatX(r * 4), 22, '#8a979f', 10);
    for (let k = 0; k < 4; k++) {
      const s = r * 4 + k, x = seatX(s), y = seatY(s), m = seatMul(w.st, s);
      c.fillStyle = m === 6 ? '#e6c36a' : m === 3 ? '#b9a6dd' : '#bcd7de'; rr(c, x - 14, y - 11, 28, 22, 5); c.fill();
      c.fillStyle = m === 6 ? '#c99a2b' : m === 3 ? '#8d77c2' : '#8fb9c4'; rr(c, x - 14, y - 11, 7, 22, 3); c.fill();
      const o = occ[s]; if (o) { c.fillStyle = o.col; c.beginPath(); c.arc(x + 1, y, 7, 0, 7); c.fill(); c.fillStyle = '#f1c9a4'; c.beginPath(); c.arc(x + 6, y, 3.4, 0, 7); c.fill(); }
    }
  }
  g.gq.forEach((p, i) => dot(118 - i * 16, 90, p.col));
  if (g.scanning) { c.strokeStyle = '#2E8B57'; c.lineWidth = 3; c.beginPath(); c.arc(131, 112, 10, -1.57, -1.57 + 6.28 * (1 - g.scan / w.st.agentT)); c.stroke(); }
  const r0 = rotPt(w.lay, g), d0 = doorPt(w.lay, g), full = dist(r0, d0) + 50;
  for (const p of w.pax) if (p.boarding === g) dot(150 + 100 * clamp(1 - dist(p, d0) / full, 0, 1), 90, p.col);
  for (const p of g.cab) if (p.cs !== 'seated') {
    dot(p.cx!, p.cy!, p.col);
    if (p.cs === 'stow') { c.fillStyle = '#6b5236'; rr(c, p.cx! - 5, p.cy! - 20, 12, 8, 2); c.fill(); }
  }
  const msg = g.state === 'away' ? (w.storm ? t('Storm: flights are on hold') : t('Waiting for the next flight ({n}s)', { n: Math.max(0, Math.ceil(g.t)) })) : g.state === 'arriving' ? t('Aircraft landing and taxiing in...')
    : g.state === 'closing' ? t('Doors closing, jet bridge retracting') : g.state === 'pushback' ? t('Pushback: the tug moves the aircraft out') : g.br < 1 ? t('Jet bridge docking...') : '';
  if (msg) { c.fillStyle = 'rgba(233,239,240,.82)'; c.fillRect(250, 10, 540, 160); txt(c, msg, 520, 94, '#5b6a73', 15, 'center', 800); }
}
