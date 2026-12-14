import Phaser from 'phaser';
import type { GameStore } from '../state/store';
import type { Gate, Pax, Vehicle } from '../sim/types';
import type { Station } from '../sim/config';
import { clamp, fmtShort } from '../sim/util';
import { P, bridgeEnd, rotPt } from '../sim/planes';
import { CLAIM_SPOTS, PLANE_SCALE } from '../sim/stats';
import { arrivalRows, departureRows, gateRow } from '../sim/boards';
import { decorById } from '../sim/decor';
import { SS, trainTex, bridgeCabTex, bagTex, claimTex, decorTex, deskTex, gseTex, kioskTex, laneTex, ensurePeopleAtlas, glowTex, PEOPLE_TEX, personFrame, shopTex, vehicleTex } from './sprites';
import { getLang, isRtl, t } from '../i18n';

export interface Hot { x: number; y: number; w: number; h: number; tab: string }
const C = (h: string) => parseInt(h.slice(1), 16);
const PRICE_TAB: Record<string, string> = { desk: 'Check-in', kiosk: 'Check-in', bag: 'Check-in', claim: 'Arrivals', plants: 'Decor', fountain: 'Decor', statue: 'Decor', aquarium: 'Decor', lane: 'Security', priority: 'Security', gate: 'Gates', transfer: 'Arrivals', van: 'Arrivals', bus: 'Arrivals', train: 'Arrivals' };
const BOARD_COL: Record<string, string> = { BOARDING: '#7fe08a', 'GATE CLOSING': '#ffb347', DEPARTED: '#8fa3b0', SCHEDULED: '#e9e0c0', LANDING: '#7fd1e0', LANDED: '#7fe08a', ARRIVED: '#8fa3b0', CONNECTING: '#c9a6ff' };
const HEBREW = /[\u0590-\u05FF]/;
/** Hebrew text is isolated as a right-to-left run, so numbers, Latin names and punctuation line up properly inside the (left-to-right) Phaser canvas. */
const bidi = (s: string) => isRtl() && HEBREW.test(s) ? '\u2067' + s + '\u2069' : s;

interface LabelOpts { size?: number; color?: string; scale?: number; alpha?: number; origin?: number; wrap?: number }
/** Pool of Phaser Text objects. Phaser re-rasterises text on every style call, so a label is only touched when something about it changed (the language counts as a change). */
class Labels {
  private map = new Map<string, { t: Phaser.GameObjects.Text; sig: string }>(); private used = new Set<string>();
  constructor(private scene: Phaser.Scene) {}
  put(key: string, text: string, x: number, y: number, o: LabelOpts = {}) {
    let e = this.map.get(key);
    if (!e) { e = { t: this.scene.add.text(0, 0, text, { fontFamily: '"Noto Sans Hebrew", system-ui, "Segoe UI", sans-serif', fontStyle: '800', fontSize: '12px', color: '#26323b', resolution: 2 }).setDepth(6), sig: '' }; this.map.set(key, e); }
    const t = e.t, size = o.size ?? 12, color = o.color ?? '#26323b', wrap = o.wrap ?? 0, sig = `${getLang()}|${text}|${Math.round(size * 4)}|${color}|${wrap}`;
    if (sig !== e.sig) { e.sig = sig; t.setText(bidi(text)).setFontSize(size).setColor(color).setWordWrapWidth(wrap).setAlign(isRtl() ? 'right' : 'left'); }
    t.setScale(o.scale ?? 1).setAlpha(o.alpha ?? 1).setOrigin(o.origin ?? .5).setPosition(x, y);
    if (!t.visible) t.setVisible(true);
    this.used.add(key); return t;
  }
  end() { for (const e of this.map.values()) e.t.visible = false; for (const k of this.used) this.map.get(k)!.t.visible = true; this.used.clear(); }
  clear() { for (const e of this.map.values()) e.t.destroy(); this.map.clear(); }
}

/** Pool of Phaser Images keyed by what they show. Anything not drawn in a frame is destroyed. */
class Sprites {
  private map = new Map<string, Phaser.GameObjects.Image>(); private used = new Set<string>();
  constructor(private scene: Phaser.Scene) {}
  put(key: string, tex: string, x: number, y: number, o: { rot?: number; depth?: number; alpha?: number; tint?: number; scale?: number; origin?: number; frame?: string; blend?: number } = {}) {
    let im = this.map.get(key);
    if (!im) { im = this.scene.add.image(0, 0, tex, o.frame); this.map.set(key, im); }
    if (im.texture.key !== tex || (o.frame !== undefined && im.frame.name !== o.frame)) im.setTexture(tex, o.frame);
    im.setPosition(x, y).setRotation(o.rot ?? 0);
    const sc = (o.scale ?? 1) / SS, a = o.alpha ?? 1, org = o.origin ?? .5, d = o.depth ?? 2;
    if (im.scaleX !== sc) im.setScale(sc); if (im.alpha !== a) im.setAlpha(a); if (im.originX !== org) im.setOrigin(org); if (im.depth !== d) im.setDepth(d);
    if (o.blend !== undefined && im.blendMode !== o.blend) im.setBlendMode(o.blend);
    if (o.tint !== undefined) { if (im.tintTopLeft !== o.tint || !im.isTinted) im.setTint(o.tint); } else if (im.isTinted) im.clearTint();
    this.used.add(key); return im;
  }
  end() { for (const [k, im] of this.map) if (!this.used.has(k)) { im.destroy(); this.map.delete(k); } this.used.clear(); }
  clear() { for (const im of this.map.values()) im.destroy(); this.map.clear(); }
}
export class Renderer {
  private sp: Sprites; private look = new Map<number, { x: number; y: number; rot: number; dist: number }>();
  private gSt: Phaser.GameObjects.Graphics; private gGate: Phaser.GameObjects.Graphics; private gMob: Phaser.GameObjects.Graphics; private gTop: Phaser.GameObjects.Graphics;
  private labels: Labels; hot: Hot[] = []; private mid = false; private far = false;
  constructor(private scene: Phaser.Scene, private store: GameStore) {
    this.gSt = scene.add.graphics().setDepth(1.5); this.gGate = scene.add.graphics().setDepth(4); this.gMob = scene.add.graphics().setDepth(5.2); this.gTop = scene.add.graphics().setDepth(5.5);
    this.labels = new Labels(scene); this.sp = new Sprites(scene); ensurePeopleAtlas(scene);
  }
  destroy() { this.gSt.destroy(); this.gGate.destroy(); this.gMob.destroy(); this.gTop.destroy(); this.labels.clear(); this.sp.clear(); }

  private fillRR(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, col: string, a = 1) { g.fillStyle(C(col), a); g.fillRoundedRect(x, y, w, h, r); }
  private dot(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, col: string, a = 1) { g.fillStyle(C(col), a); g.fillCircle(x, y, r); }
  private ring(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, f: number) {
    g.lineStyle(3, 0x2e8b57, 1); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(f, 0, 1), false); g.strokePath();
  }
  private staff(_g: Phaser.GameObjects.Graphics, x: number, y: number, rot = 0) { this.sp.put('staff' + Math.round(x) + '_' + Math.round(y), PEOPLE_TEX, x, y, { rot, depth: 1.4, frame: personFrame('#F2A541', Math.round(x) % 3, Math.round(y) % 3, 2, 0) }); }
  private price(id: string) { const s = this.store.upgradeState(id); return s.locked ? t('Lv {n}', { n: s.u.unlock ?? '' }) : t('{n} coins', { n: fmtShort(s.cost) }); }
  private ghost(key: string, x: number, y: number, w: number, h: number, label: string, sub: string, id: string, k: number) {
    const g = this.gSt; this.fillRR(g, x, y, w, h, 6, '#fbf6ec', .55);
    g.lineStyle(1.6, 0xa8966b, 1);
    const seg = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1), n = Math.floor(len / 10);
      for (let i = 0; i < n; i += 2) { g.beginPath(); g.moveTo(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n); g.lineTo(x1 + (x2 - x1) * (i + 1) / n, y1 + (y2 - y1) * (i + 1) / n); g.strokePath(); }
    };
    seg(x, y, x + w, y); seg(x + w, y, x + w, y + h); seg(x + w, y + h, x, y + h); seg(x, y + h, x, y);
    if (this.far) { this.labels.put(key + 'a', '', x, y, { alpha: 0 }); this.labels.put(key + 'b', '', x, y, { alpha: 0 }); this.hot.push({ x, y, w, h, tab: PRICE_TAB[id] ?? 'Shops' }); return; }
    this.labels.put(key + 'a', label, x + w / 2, y + h / 2 - 7 * k, { size: 11 * k, color: '#7d6c44' });
    this.labels.put(key + 'b', sub, x + w / 2, y + h / 2 + 8 * k, { size: 10 * k, color: '#7d6c44' });
    this.hot.push({ x, y, w, h, tab: PRICE_TAB[id] ?? 'Shops' });
  }
  private pill(key: string, x: number, y: number, text: string, col: string, k: number) {
    const t = this.labels.put(key, text, x, y, { size: 11 * k, color: '#ffffff' }), w = t.width + 12 * k, h = 18 * k;
    this.fillRR(this.gTop, x - w / 2, y - h / 2, w, h, 9 * k, col);
  }

  draw(t: number, view: { x: number; y: number; w: number; h: number }, zoom: number, night = 0) {
    const { world: w } = this.store, k = clamp(.6 / zoom, 1, 2.4);
    const inV = (o: { x: number; y: number }) => o.x > view.x - 90 && o.x < view.x + view.w + 90 && o.y > view.y - 90 && o.y < view.y + view.h + 90;
    for (const g of [this.gSt, this.gGate, this.gMob, this.gTop]) g.clear();
    this.hot = []; this.mid = zoom < .55; this.far = zoom < .35;
    this.stations(t, k); this.decorDraw(t, k); this.gates(k); this.trainsDraw(k); this.boards(view);
    for (const v of w.vehicles) if (inV(v)) this.vehicle(v);
    const pat = w.st.patience, seen = new Set<number>();
    for (const p of w.pax) if (inV(p)) { this.pax(p, pat); seen.add(p.id); }
    for (const id of this.look.keys()) if (!seen.has(id)) this.look.delete(id);
    w.planes.forEach((pl, i) => { if (pl.rev && pl.moving) this.sp.put('tug' + i, gseTex(this.scene, 'tug'), pl.x + Math.sin(pl.hdg) * 88, pl.y - Math.cos(pl.hdg) * 88, { rot: pl.hdg, depth: 3.4 }); });
    if (!this.store.settings.reduced) w.floaters.forEach((f, i) => this.labels.put('f' + i, f.txt, f.x, f.y, { size: 14 * Math.min(k, 1.6), color: f.col, alpha: clamp(f.life, 0, 1) }));
    this.lights(t, night, view);
    this.hintBubble(view, zoom, t);
    this.labels.end(); this.sp.end();
  }

  /** Warm lights on stations, headlights and aircraft navigation lights. Station and car lights only exist at night, so by day this costs nothing. */
  private lights(t: number, night: number, view: { x: number; y: number; w: number; h: number }) {
    const { world: w } = this.store, l = w.lay, tex = glowTex(this.scene), add = Phaser.BlendModes.ADD;
    const inV = (x: number, y: number) => x > view.x - 120 && x < view.x + view.w + 120 && y > view.y - 120 && y < view.y + view.h + 120;
    if (night > .05) {
      const a = Math.min(1, night), warm = 0xffd58a;
      const glow = (key: string, x: number, y: number, size: number, col = warm, k = .75) => { if (inV(x, y)) this.sp.put(key, tex, x, y, { depth: 21, blend: add, tint: col, alpha: a * k, scale: size / 64 }); };
      w.chk.srv.forEach((s, i) => glow('lc' + i, s.x + 4, s.y, 96, 0xbfe8ff, .55));
      w.sec.srv.forEach((s, i) => glow('ls' + i, s.x + 50, s.y, 150, 0xbfe8ff, .5));
      w.bag?.srv.forEach((s, i) => glow('lb' + i, s.x + 4, s.y, 96, 0xffd9a0, .55));
      l.claims.slice(0, w.st.nClaims).forEach((c, i) => glow('lm' + i, c.x, c.y, 110, 0xffd9a0, .6));
      w.shops.forEach(sp => { const sl = l.shops.find(z => z.def === sp.def)!; glow('lp' + sp.def!.id, sl.x, sl.by + (sl.top ? 36 : 32), 150, warm, .85); });
      w.gates.forEach(g => { const r = rotPt(l, g); glow('lg' + g.name, r.x, r.y, 120, 0xfff0c0, .7); });
      w.vehicles.forEach((v, i) => { for (const sx of [-1, 1]) glow('lv' + i + sx, v.x + sx * v.w * .32, v.y + v.h / 2 + 14, 54, 0xfff2c0, .9); });
      l.doors.forEach((y, i) => glow('ld' + i, l.term.x0 + 6, y, 64, warm, .4));
    }
    const blink = Math.sin(t * 7) > .75, base = .35 + .65 * Math.min(1, night * 1.2);
    w.planes.forEach((pl, i) => {
      if (!inV(pl.x, pl.y)) return;
      const k = (1 + pl.alt * .45) * PLANE_SCALE[pl.kind], tx = pl.kind === 'wide' ? 1.1 : pl.kind === 'regional' ? .92 : 1, c = Math.cos(pl.hdg), s = Math.sin(pl.hdg);
      const at = (lx: number, ly: number) => ({ x: pl.x + (lx * tx * c - ly * s) * k, y: pl.y + (lx * tx * s + ly * c) * k });
      const wl = at(-74, 28), wr = at(74, 28), tl = at(0, 72);
      this.sp.put('nl' + i, tex, wl.x, wl.y, { depth: 21, blend: add, tint: 0xff3b30, alpha: base, scale: 26 / 64 });
      this.sp.put('nr' + i, tex, wr.x, wr.y, { depth: 21, blend: add, tint: 0x30e070, alpha: base, scale: 26 / 64 });
      if (blink) this.sp.put('ns' + i, tex, tl.x, tl.y, { depth: 21, blend: add, tint: 0xffffff, alpha: base, scale: 36 / 64 });
    });
  }

  /** Bought decorations stand on their spots; the next free spot of each type shows a build marker once it is unlocked. */
  private decorDraw(tm: number, k: number) {
    const { world: w } = this.store, g = this.gSt, shown = new Set<string>();
    w.lay.decor.forEach((s, i) => {
      const d = decorById(s.id)!, owned = this.store.upLevel(s.id);
      if (s.n < owned) {
        const tex = decorTex(this.scene, s.id, s.n);
        this.sp.put('dc' + i, tex, s.x, s.y, { depth: 1.3 });
        if (s.id === 'fountain') { const ph = (tm * .8 + i * .37) % 1; g.lineStyle(1.5, 0xffffff, .55 * (1 - ph)); g.strokeCircle(s.x, s.y, 5 + ph * 14); }
      } else if (s.n === owned && !shown.has(s.id) && w.level >= (this.store.upgradeState(s.id).u.unlock ?? 0)) {
        shown.add(s.id); this.ghost('gdc' + s.id, s.x - 22, s.y - 22, 44, 44, t(d.name), this.price(s.id), s.id, k);
      }
    });
  }

  /** The live lines of the wall boards. The frame, title and column heads are painted into the background. */
  private boards(view: { x: number; y: number; w: number; h: number }) {
    const { world: w } = this.store, l = w.lay;
    for (const [r, rows, id] of [[l.boards.dep, departureRows(w, 3), 'd'], [l.boards.arr, arrivalRows(w, 5), 'a']] as const) {
      if (r.x1 < view.x - 20 || r.x0 > view.x + view.w + 20 || r.y1 < view.y - 20 || r.y0 > view.y + view.h + 20) continue;
      rows.forEach((row, i) => {
        const y = r.y0 + 15 + i * 8.5, key = 'bd' + id + i;
        this.labels.put(key + 'f', row.no, r.x0 + 6, y, { size: 6.5, color: '#f2c230', origin: 0 });
        this.labels.put(key + 'c', t(row.city), r.x0 + 50, y, { size: 6.5, color: row.intl ? '#7fd1e0' : '#e9e0c0', origin: 0 });
        this.labels.put(key + 'g', row.gate, r.x1 - 82, y, { size: 6.5, color: '#e9e0c0', origin: 0 });
        this.labels.put(key + 's', t(row.status), r.x1 - 52, y, { size: 6.5, color: BOARD_COL[row.status] ?? '#e9e0c0', origin: 0 });
      });
    }
  }

  private trainsDraw(k: number) {
    const { world: w } = this.store, l = w.lay;
    for (const [i, tr] of w.trains.entries()) this.sp.put('train' + i, trainTex(this.scene), tr.x, l.rail.y, { depth: 3.6 });
    if (!w.st.arr.train.on && !w.def.noArr?.includes('train')) this.ghost('gtrain', l.rail.stopX - 205, l.rail.y + 24, 410, 26, t('Train Station'), this.price('train'), 'train', k);
  }

  /** Speech bubble with a pulsing ring that points at the thing the current hint is about. */
  private hintBubble(view: { x: number; y: number; w: number; h: number }, zoom: number, t: number) {
    const h = this.store.hint; if (!h?.anchor) return;
    const a = h.anchor, k = clamp(.85 / zoom, 1, 2.6), g = this.gTop;
    if (a.x < view.x - 40 || a.x > view.x + view.w + 40 || a.y < view.y - 40 || a.y > view.y + view.h + 40) return;
    const pulse = this.store.settings.reduced ? 0 : (Math.sin(t * 4) + 1) / 2;
    g.lineStyle(3 * k, 0xf2a541, 1 - pulse * .6); g.strokeCircle(a.x, a.y, (16 + pulse * 10) * k);
    const tx = this.labels.put('hint', h.text, a.x, a.y, { size: 13 * k, color: '#ffffff', wrap: 230 * k, origin: 0 });
    const w = Math.min(tx.width, 230 * k) + 20 * k, hh = tx.height + 16 * k;
    const below = a.y - hh - 40 * k < view.y, bx = clamp(a.x - w / 2, view.x + 6, view.x + view.w - w - 6), by = below ? a.y + 28 * k : a.y - hh - 28 * k;
    this.fillRR(g, bx, by, w, hh, 10 * k, '#26323b', .95);
    const ax = clamp(a.x, bx + 14 * k, bx + w - 14 * k);
    g.fillStyle(0x26323b, .95); g.beginPath();
    if (below) { g.moveTo(ax - 8 * k, by); g.lineTo(ax + 8 * k, by); g.lineTo(a.x, a.y + 14 * k); } else { g.moveTo(ax - 8 * k, by + hh); g.lineTo(ax + 8 * k, by + hh); g.lineTo(a.x, a.y - 14 * k); }
    g.closePath(); g.fillPath();
    tx.setPosition(bx + 10 * k, by + 8 * k).setDepth(6.2);
    this.hot.unshift({ x: bx, y: by, w, h: hh, tab: '__hint' });
  }

  private stations(tm: number, k: number) {
    const { world: w } = this.store, l = w.lay, g = this.gSt;
    l.desks.forEach((d, i) => {
      const s = w.chk.srv[i], y = d.y;
      if (!s) { if (i === w.chk.srv.length) this.ghost('gd', d.x - 8, y - 18, 56, 36, t('+ Desk'), this.price('desk'), 'desk', k); return; }
      this.sp.put('d' + i, deskTex(this.scene), d.x - 8, y - 19, { origin: 0, depth: 1.2, tint: s.down > 0 ? 0x8a949a : undefined });
      this.staff(g, d.x + 14, y, -Math.PI / 2);
      if (s.cur) { this.ring(g, d.x + 14, y, 10, 1 - s.t / s.dur); this.fillRR(g, d.x + 23, y - 22 - ((tm * 25) % 20), 10, 10, 2, '#7a5a3a'); }
      if (s.down > 0) this.labels.put('dk' + i, t('break'), d.x + 30, y, { size: 10, color: '#8a4b00' });
    });
    l.kiosks.forEach((ks, i) => {
      const kp = w.kiosks[i];
      if (!kp) { if (i === w.kiosks.length && w.level >= 2) this.ghost('gk' + i, ks.x - 24, ks.y - 18, 48, 36, t('+ Kiosk'), this.price('kiosk'), 'kiosk', k); return; }
      const s = kp.srv[0]; this.sp.put('k' + i, kioskTex(this.scene, !!s.cur), ks.x + 1, ks.y, { depth: 1.2, rot: ks.dir > 0 ? 0 : Math.PI });
      if (s.cur) this.ring(g, ks.x, ks.y - 2 * ks.dir, 14, 1 - s.t / s.dur);
    });
    l.bags.forEach((d, i) => {
      const s = w.bag?.srv[i], y = d.y, built = w.bag?.srv.length ?? 0;
      if (!s) { if (i === built && w.level >= 3) this.ghost('gb', d.x - 8, y - 18, 56, 36, t('+ Bag Drop'), this.price('bag'), 'bag', k); return; }
      this.sp.put('b' + i, bagTex(this.scene), d.x - 8, y - 19, { origin: 0, depth: 1.2, tint: s.down > 0 ? 0x8a949a : undefined });
      this.staff(g, d.x + 14, y, -Math.PI / 2);
      if (s.cur) { this.ring(g, d.x + 14, y, 10, 1 - s.t / s.dur); this.fillRR(g, d.x - 4, y - 22 - ((tm * 25) % 20), 9, 7, 2, '#8b5a3c'); }
    });
    l.claims.forEach((c, i) => {
      const built = w.st.nClaims;
      if (i >= built) {
        if (i === built && w.level >= 6) this.ghost('gm' + i, c.x - 20, c.y - 54, 40, 108, t('+ Baggage Claim'), this.price('claim'), 'claim', k);
        else if (i === 0) this.ghost('gm0', c.x - 20, c.y - 54, 40, 108, t('Baggage Claim (locked)'), t('reach terminal level {level}', { level: 6 }), 'claim', k);   // so the belt can be found before it is open
        return;
      }
      this.sp.put('m' + i, claimTex(this.scene), c.x, c.y, { depth: 1.2 });
      for (const s of w.claim?.srv.slice(i * CLAIM_SPOTS, (i + 1) * CLAIM_SPOTS) ?? []) if (s.cur) this.ring(g, s.x, s.y, 7, 1 - s.t / s.dur);
    });
    const lane = (key: string, x: number, y: number, s: { cur: unknown; t: number; dur: number; down: number }, gold: boolean) => {
      this.sp.put(key, laneTex(this.scene, gold), x - 4, y - 22, { origin: 0, depth: 1.2 });
      g.fillStyle(0x6fa9ba, 1);
      for (let q = 0; q < 4; q++) g.fillRect(x + 8 + ((q * 24 + (s.cur ? tm * 30 : 0)) % 92), y - 8, 12, 8);
      this.dot(g, x + 49, y + 6, 3.5, s.down > 0 ? '#8a949a' : s.cur ? (Math.floor(tm * 4) % 2 ? '#F2A541' : '#fff2cc') : '#2E8B57');
      this.staff(g, x + 80, y + 32); if (s.cur) this.ring(g, x + 80, y + 32, 10, 1 - s.t / s.dur);
    };
    l.lanes.forEach((ln, i) => {
      const s = w.sec.srv[i];
      if (!s) { if (i === w.sec.srv.length) this.ghost('gl' + i, ln.x - 4, ln.y - 20, 112, 48, t('Lane {n}', { n: i + 1 }), this.price('lane'), 'lane', k); return; }
      lane('l' + i, ln.x, ln.y, s, false);
    });
    const pl = l.priLane;
    if (w.pri) { lane('lp', pl.x, pl.y, w.pri.srv[0], true); this.labels.put('pri', t('PRIORITY'), pl.x + 52, pl.y - 22, { size: 10, color: '#8a6b1f' }); }
    else this.ghost('gp', pl.x - 4, pl.y - 20, 112, 48, t('Priority Lane'), this.price('priority'), 'priority', k);
    for (const sl of l.shops) {
      const d = sl.def, by = sl.by, x = sl.x - 40, sp = w.shops.find(z => z.def === d);
      if (!sp) { this.ghost('gs' + d.id, x, by, 80, 64, t(d.name), this.price(d.id), d.id, k); continue; }
      this.sp.put('s' + d.id, shopTex(this.scene, d.id, d.col, sl.top), x - 3, by - 3, { origin: 0, depth: 1.2 });
      const ny = sl.top ? by + 76 : by - 15, nm = this.labels.put('sn' + d.id, t(d.name).toUpperCase(), sl.x, ny, { size: 8, color: '#ffffff' });   // a small sign in front of the shop, not over its picture
      this.fillRR(g, sl.x - nm.width / 2 - 5, ny - 7, nm.width + 10, 14, 4, '#26323b', .9);
      this.staff(g, sl.x + 22, sl.top ? by + 36 : by + 28, sl.top ? Math.PI : 0);
      const sv = sp.srv[0]; if (sv.cur) { g.fillStyle(0x2e8b57, 1); g.fillRect(x + 6, sl.top ? by + 68 : by - 8, 68 * (1 - sv.t / sv.dur), 3); }
    }
  }

  private stand(g: Gate, open: boolean) {
    const { world: w } = this.store, l = w.lay, gg = this.gGate, r0 = rotPt(l, g), docked = g.plane && !g.plane.moving;
    const e0 = P(l, g, 46, -132), e1 = bridgeEnd(l, g), f = docked ? g.br : 0, e = { x: e0.x + (e1.x - e0.x) * f, y: e0.y + (e1.y - e0.y) * f };
    if (docked && open) {
      const rot = g.ang, sk = g.scale, cy = -(120 + 70 * sk), a = P(l, g, -26 * sk, cy - 42), id = 'e' + g.name;
      this.sp.put(id + 'l', gseTex(this.scene, 'loader'), a.x, a.y, { rot: rot + .5, depth: 4.1 });
      for (let q = 0; q < 3; q++) { const c = P(l, g, -(48 + q * 20) * sk, cy - 72); this.sp.put(id + 'c' + q, gseTex(this.scene, 'cart'), c.x, c.y, { rot, depth: 4.1 }); }
      const fu = P(l, g, 84 * sk, cy - 6); this.sp.put(id + 'f', gseTex(this.scene, 'fuel'), fu.x, fu.y, { rot, depth: 4.1 });
    }
    gg.lineStyle(15, 0x8f9ca3, 1); gg.lineBetween(r0.x, r0.y, e.x, e.y); gg.lineStyle(11, 0xc3ccd1, 1); gg.lineBetween(r0.x, r0.y, e.x, e.y);
    gg.lineStyle(2, 0x6f7c83, .6); gg.lineBetween(r0.x, r0.y - 4, e.x, e.y - 4);
    this.dot(gg, r0.x, r0.y, 10, '#7f8c93'); this.sp.put('b' + g.name, bridgeCabTex(this.scene), e.x, e.y, { depth: 4.2 });
  }
  /** The small flight board by each open gate, on the pier wall beside the boarding door: gate, flight, destination and status. */
  private gateBoard(g: Gate) {
    const l = this.store.world.lay, row = gateRow(g), c = P(l, g, 98, -72), gg = this.gGate, x = c.x - 22, y = c.y - 15;
    gg.fillStyle(0x000000, .22); gg.fillRect(x + 1.5, y + 2, 44, 30); gg.fillStyle(0x1d2a33, 1); gg.fillRect(x, y, 44, 30);
    gg.fillStyle(row?.hot ? 0xf2a541 : 0x3a4f5e, 1); gg.fillRect(x, y, 44, 3.5);
    if (this.mid) return;
    const key = 'gb' + g.name, put = (s: string, i: number, color: string) => this.labels.put(key + i, s, x + 3, y + 5 + i * 8.2, { size: 6, color, origin: 0 });
    put(row ? `  ` : g.name, 0, '#f2c230');
    put(row ? t(row.city) : '', 1, row?.intl ? '#7fd1e0' : '#e9e0c0');
    put(row ? t(row.status) : '', 2, row ? BOARD_COL[row.status] ?? '#e9e0c0' : '#e9e0c0');
  }
  private gates(k: number) {
    const { world: w } = this.store, l = w.lay;
    const stateTxt = (g: Gate) => g.state === 'boarding' ? t('boarding {seated}/{cap}', { seated: g.seated, cap: g.cap }) : g.state === 'away' ? (w.storm ? t('storm hold') : t('next flight {n}s', { n: Math.max(0, Math.ceil(g.t)) }))
      : g.state === 'arriving' ? t('aircraft taxiing in') : g.state === 'closing' ? t('doors closing') : g.state === 'deplane' ? t('deplaning') : t('pushback');
    l.stands.filter(s => !s.transfer).forEach((s, i) => {
      const g = w.gates[i];
      if (!g) {
        const gc = P(l, s, 0, -200);
        this.gSt.fillStyle(0x504632, .16); this.gSt.fillPoints([P(l, s, -122, -88), P(l, s, 70, -88), P(l, s, 70, -8), P(l, s, -122, -8)], true);
        const locked = i !== w.gates.length, noCustoms = s.intl && !w.st.customs;
        this.ghost('gg' + i, gc.x - 100, gc.y - 50, 200, 100, locked ? t('Gate {name} (locked)', { name: s.name }) : t(s.intl ? 'International gate {name}' : 'Gate {name}', { name: s.name }), locked ? t('open earlier gates first') : noCustoms ? t('needs International Terminal') : this.price(s.intl ? 'intlGate' : 'gate'), 'gate', k);
        return;
      }
      this.stand(g, g.state === 'boarding'); this.gateBoard(g);
      const lp = P(l, g, -50, -102); this.pill('gp' + i, lp.x, lp.y, this.mid ? g.name : `${g.name} · ${stateTxt(g)}`, g.i === this.store.cabSel ? '#1F7A8C' : '#263544', k);
    });
    const ts = l.stands.find(s => s.transfer)!, tc = P(l, ts, 0, -200), a = w.arrival;
    if (!a) { this.ghost('gtr', tc.x - 100, tc.y - 50, 200, 100, t('A1 · Transfer Hub'), this.price('transfer'), 'transfer', k); return; }
    this.stand(a, a.state === 'deplane'); this.gateBoard(a);
    const lp = P(l, a, -50, -102); this.pill('gpa', lp.x, lp.y, this.mid ? 'A1' : `A1 · ${stateTxt(a)}`, '#6a4c93', k);
  }

  private vids = new WeakMap<object, number>(); private vn = 0;
  private vId(v: object) { let n = this.vids.get(v); if (n === undefined) { n = this.vn++; this.vids.set(v, n); } return n; }
  private vehicle(v: Vehicle) {
    this.sp.put('v' + this.vId(v), vehicleTex(this.scene, v.type, v.col), v.x, v.y, { depth: 5 });
    if (v.state === 'unload') { const g = this.gMob, hw = v.w / 2, hh = v.h / 2; g.fillStyle(0xff3b2f, .9); g.fillRect(v.x - hw + 2, v.y - hh - 2, 5, 2.5); g.fillRect(v.x + hw - 7, v.y - hh - 2, 5, 2.5); }
  }
  private pax(p: Pax, pat: number) {
    const g = this.gMob, imp = p.st === 'q' && p.pool?.pat && !p.noPat ? clamp(p.qt / pat, 0, 1) : 0, reduced = this.store.settings.reduced;
    let lk = this.look.get(p.id);
    if (!lk) { lk = { x: p.x, y: p.y, rot: 0, dist: 0 }; this.look.set(p.id, lk); }
    const dx = p.x - lk.x, dy = p.y - lk.y, d = Math.hypot(dx, dy);
    if (d > .04) { const want = Math.atan2(dx, -dy), diff = Math.atan2(Math.sin(want - lk.rot), Math.cos(want - lk.rot)); lk.rot += diff * .35; lk.dist += d; }
    lk.x = p.x; lk.y = p.y;
    const moving = d > .04 && !reduced, frame = moving ? 1 + (Math.floor(lk.dist / 5) % 2) : 0;
    this.sp.put('p' + p.id, PEOPLE_TEX, p.x, p.y, { rot: lk.rot, depth: 5, frame: personFrame(p.col, (p.id >> 2) % 3, (p.id >> 4) % 3, p.id % 3, frame), tint: imp > .6 ? 0xff9a8a : undefined });
    if (p.vip && this.store.world.pri) this.dot(g, p.x, p.y - 11, 1.8, '#f5c542');
    if (imp > .8) { g.fillStyle(0xc8472f, 1); g.fillRect(p.x - 1.2, p.y - 24, 2.6, 7); g.fillCircle(p.x, p.y - 14.5, 1.5); }
  }
}
export type { Station };
