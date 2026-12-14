import Phaser from 'phaser';
import type { GameStore } from '../state/store';
import type { Layout } from '../sim/layout';
import { clamp } from '../sim/util';
import { miniMap, paintBackground, planeShadowTexture, planeTexture } from './paint';
import { Renderer } from './render';
import { standC } from '../sim/planes';
import { PLANE_SCALE, PlaneKind } from '../sim/stats';
import { daylight } from './daylight';
import { getLang, t } from '../i18n';

import type { ViewName } from '../state/hints';
export type { ViewName };

/** Phaser scene: owns the camera (pan, zoom, pinch), the static background texture, plane sprites and the dynamic renderer. */
export class GameScene extends Phaser.Scene {
  mini: HTMLCanvasElement | null = null;
  private store!: GameStore; private dyn!: Renderer; private worldRef: unknown = null;
  private planes = new Map<object, { img: Phaser.GameObjects.Image; sh: Phaser.GameObjects.Image }>();
  private cx = 0; private cy = 0; private drag = { moved: 0, active: false }; private lastPinch = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>; private texN = 0; private paintedLang = getLang();

  /** Backing-store scale: the canvas is dpr times larger than its CSS size, so camera zoom and pixel sizes are in device pixels. */
  dpr = 1; private lowT = 0; private shade!: Phaser.GameObjects.Rectangle; private tiles: Phaser.GameObjects.Image[] = []; private tileKeys: string[] = []; night = 0;
  constructor() { super('game'); }
  private onReady: (() => void) | null = null;
  init(d: { store: GameStore; onReady?: () => void }) { this.store = d.store; this.onReady = d.onReady ?? null; }

  create() {
    this.dyn = new Renderer(this, this.store);
    this.shade = this.add.rectangle(0, 0, 10, 10, 0xffffff).setOrigin(0).setDepth(20).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.input.addPointer(2);
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,PLUS,MINUS,HOME') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.removeCapture('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE');
    this.input.on('pointerdown', () => { this.store.audio.start(); this.drag = { moved: 0, active: true }; this.lastPinch = 0; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { if (this.drag.active && this.drag.moved < 8 && !this.input.pointer2.isDown) this.tap(p); if (!this.input.pointer1.isDown || !this.input.pointer2.isDown) this.lastPinch = 0; this.drag.active = !!(this.input.pointer1.isDown || this.input.pointer2.isDown); });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomAt(this.cameras.main.zoom * Math.pow(1.0015, -dy), p.x, p.y));
    this.scale.on('resize', () => this.clampCam());
    this.rebuild(); this.goView('terminal');
    this.onReady?.();
  }

  private get lay(): Layout { return this.store.world.lay; }
  minZoom() { const c = this.cameras.main; return Math.min(c.width / this.lay.W, c.height / this.lay.H); }

  /** Called when the active airport changes: new background, new plane sprites, camera reset. */
  private rebuild() {
    for (const o of this.planes.values()) { o.img.destroy(); o.sh.destroy(); } this.planes.clear();
    this.paintTiles();
    if (!this.textures.exists('plane-shadow')) this.textures.addCanvas('plane-shadow', planeShadowTexture());
    this.worldRef = this.store.world; this.goView('terminal');
  }
  /** Paints the static background (signs included, so it is in the current language) and swaps it in as tiles. The camera is left alone. */
  private paintTiles() {
    const w = this.store.world, n = ++this.texN;
    for (const t of this.tiles) t.destroy(); for (const k of this.tileKeys) this.textures.remove(k); this.tiles = []; this.tileKeys = [];
    const canvas = paintBackground(w.def, w.lay);
    this.mini = miniMap(canvas); this.paintedLang = getLang();
    // the background is cut into tiles so it also fits GPUs with small texture limits and never needs one giant texture
    const TILE = 2048;
    for (let x = 0; x < canvas.width; x += TILE) {
      const tw = Math.min(TILE, canvas.width - x), tile = document.createElement('canvas'); tile.width = tw; tile.height = canvas.height;
      tile.getContext('2d')!.drawImage(canvas, x, 0, tw, canvas.height, 0, 0, tw, canvas.height);
      const key = `bg${n}_${x}`; this.textures.addCanvas(key, tile); this.tileKeys.push(key); this.tiles.push(this.add.image(x, 0, key).setOrigin(0, 0).setDepth(0));
    }
  }
  private planeKey(col: string, kind: PlaneKind) { const k = 'plane' + col + kind; if (!this.textures.exists(k)) this.textures.addCanvas(k, planeTexture(col, kind)); return k; }

  /* ----- camera ----- */
  private clampCam() {
    const c = this.cameras.main, l = this.lay; c.setZoom(clamp(c.zoom, this.minZoom(), 2.2 * this.dpr));
    const vw = c.width / c.zoom, vh = c.height / c.zoom;
    this.cx = vw >= l.W ? l.W / 2 : clamp(this.cx, vw / 2, l.W - vw / 2); this.cy = vh >= l.H ? l.H / 2 : clamp(this.cy, vh / 2, l.H - vh / 2);
    c.centerOn(this.cx, this.cy);
  }
  zoomAt(z: number, sx: number, sy: number) {
    const c = this.cameras.main, wx = this.cx + (sx - c.width / 2) / c.zoom, wy = this.cy + (sy - c.height / 2) / c.zoom;
    c.setZoom(clamp(z, this.minZoom(), 2.2 * this.dpr)); this.cx = wx - (sx - c.width / 2) / c.zoom; this.cy = wy - (sy - c.height / 2) / c.zoom; this.clampCam();
  }
  /** Zoom as the player sees it: screen pixels per world unit in CSS pixels. */
  cssZoom() { return this.cameras.main.zoom / this.dpr; }
  zoomBy(f: number) { const c = this.cameras.main; this.zoomAt(c.zoom * f, c.width / 2, c.height / 2); }
  lookAt(x: number, y: number, z?: number) { if (z) this.cameras.main.setZoom(z); this.cx = x; this.cy = y; this.clampCam(); }
  view() { const c = this.cameras.main, w = c.width / c.zoom, h = c.height / c.zoom; return { x: this.cx - w / 2, y: this.cy - h / 2, w, h }; }
  goView(name: ViewName) {
    const l = this.lay, c = this.cameras.main, fit = (x0: number, x1: number, y0: number, y1: number) => this.lookAt((x0 + x1) / 2, (y0 + y1) / 2, Math.min(c.width / (x1 - x0), c.height / (y1 - y0)));
    if (name === 'landside') fit(20, 700, 100, 1400);
    else if (name === 'terminal') fit(300, l.term.x1 + 40, Math.max(l.term.y0 - 10, l.PC - 430), Math.min(l.term.y1 + 10, l.PC + 430));
    else if (name === 'gates') fit(l.term.x1 - 40, l.pier.x1 + 160, l.pier.y0 - 430, l.pier.y1 + 430);
    else if (name === 'runway') fit(l.tw.inX - 80, l.W, 40, l.H - 40);
    else this.lookAt(l.W / 2, l.H / 2, this.minZoom());
  }
  private onMove(p: Phaser.Input.Pointer) {
    if (!p.isDown) return;
    const i = this.input, c = this.cameras.main;
    if (i.pointer1.isDown && i.pointer2.isDown) {
      const d = Phaser.Math.Distance.Between(i.pointer1.x, i.pointer1.y, i.pointer2.x, i.pointer2.y);
      if (this.lastPinch > 0) this.zoomAt(c.zoom * d / this.lastPinch, (i.pointer1.x + i.pointer2.x) / 2, (i.pointer1.y + i.pointer2.y) / 2);
      this.lastPinch = d; this.drag.moved = 99; return;
    }
    const dx = p.x - p.prevPosition.x, dy = p.y - p.prevPosition.y;
    this.drag.moved += Math.abs(dx) + Math.abs(dy);
    if (this.drag.moved > 8) { this.cx -= dx / c.zoom; this.cy -= dy / c.zoom; this.clampCam(); }
  }
  /** A tap on a buildable ghost opens the Build panel; a tap near a stand selects that gate for the boarding view. */
  private tap(p: Phaser.Input.Pointer) {
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    const h = this.dyn.hot.find(r => wp.x >= r.x && wp.x <= r.x + r.w && wp.y >= r.y && wp.y <= r.y + r.h);
    if (h?.tab === '__hint') { this.store.dismissHint(); return; }
    if (h) { this.store.requestBuild(h.tab); return; }
    let best = -1, bd = 170;
    this.store.world.gates.forEach((g, i) => { const c = standC(this.lay, g), d = Math.hypot(wp.x - c.x, (wp.y - c.y) * .7); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) { this.store.selectGate(best); this.store.toast(t('Boarding view: gate {name}', { name: this.store.world.gates[best].name })); }
  }

  update(time: number, delta: number) {
    this.store.tick();
    if (this.worldRef !== this.store.world) this.rebuild();
    else if (this.paintedLang !== getLang()) this.paintTiles(); // signs are painted into the background, so a language change repaints it
    if (this.store.viewRequest) { this.goView(this.store.viewRequest); this.store.viewRequest = null; }
    const c = this.cameras.main, kk = this.keys, sp = 700 * this.dpr * delta / 1000 / c.zoom;
    if (kk.D.isDown || kk.RIGHT.isDown) this.cx += sp; if (kk.A.isDown || kk.LEFT.isDown) this.cx -= sp;
    if (kk.S.isDown || kk.DOWN.isDown) this.cy += sp; if (kk.W.isDown || kk.UP.isDown) this.cy -= sp;
    if (Phaser.Input.Keyboard.JustDown(kk.PLUS)) this.zoomBy(1.2); if (Phaser.Input.Keyboard.JustDown(kk.MINUS)) this.zoomBy(1 / 1.2);
    if (Phaser.Input.Keyboard.JustDown(kk.HOME)) this.goView('terminal');
    this.clampCam();
    this.syncPlanes(); const v = this.view(), dl = this.store.settings.reduced ? { color: 0xffffff, night: 0 } : daylight(this.store.world.ap.day, this.store.world.ap.dayT);
    this.night = dl.night; this.shade.setPosition(v.x, v.y).setSize(v.w, v.h).setVisible(dl.color !== 0xffffff).setFillStyle(dl.color);
    this.dyn.draw(time / 1000, v, c.zoom / this.dpr, dl.night); this.watchFps(delta);
  }
  /** What the graphics are doing right now, for bug reports and the performance overlay. */
  gfx() { const g = this.game; return { renderer: g.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas', canvas: [g.canvas.width, g.canvas.height] as [number, number], dpr: this.dpr, fps: Math.round(g.loop.actualFps) }; }
  /** If a sharp (high-DPI) canvas runs slowly on this device, quietly fall back to normal resolution. */
  private watchFps(delta: number) {
    if (this.dpr <= 1 || document.visibilityState !== 'visible' || delta > 250) return; // long gaps mean the tab slept, not that the game is slow
    this.lowT = delta > 38 ? this.lowT + delta : Math.max(0, this.lowT - delta * 2);
    if (this.lowT > 8000) { this.lowT = 0; this.store.setSettings({ hiDpi: false }); this.store.toast(t('Switched to standard graphics to keep the game smooth. You can change this in Settings.')); }
  }
  private syncPlanes() {
    const live = new Set<object>(this.store.world.planes);
    for (const [pl, o] of this.planes) if (!live.has(pl)) { o.img.destroy(); o.sh.destroy(); this.planes.delete(pl); }
    for (const pl of this.store.world.planes) {
      let o = this.planes.get(pl);
      if (!o) { o = { sh: this.add.image(0, 0, 'plane-shadow'), img: this.add.image(0, 0, this.planeKey(pl.col, pl.kind)) }; this.planes.set(pl, o); }
      const flying = pl.alt >= .3, k = (1 + pl.alt * .45) * PLANE_SCALE[pl.kind];
      o.img.setPosition(pl.x, pl.y).setRotation(pl.hdg).setScale(k).setDepth(flying ? 7 : 3);
      o.sh.setPosition(pl.x + 6 + pl.alt * 80, pl.y + 8 + pl.alt * 80).setRotation(pl.hdg).setScale(k).setAlpha(.16 - pl.alt * .08).setTint(0x000000).setDepth(flying ? 6.8 : 2.5);
    }
  }
}

