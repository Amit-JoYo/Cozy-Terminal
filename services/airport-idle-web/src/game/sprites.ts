import Phaser from 'phaser';
import { PCOLS } from '../sim/world';
import { artSpec, artVariants, getArt } from './art';
import { getLang, t } from '../i18n';
import { textDir } from './paint';

type Ctx = CanvasRenderingContext2D;
export const SS = 2; // sprites are rendered at 2x for sharpness when zoomed in; images are scaled by 1/SS

/** Creates a canvas texture once. All art is original and generated in code. */
export function makeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): string {
  if (!scene.textures.exists(key)) {
    const cv = document.createElement('canvas'); cv.width = w * SS; cv.height = h * SS;
    const c = cv.getContext('2d')!; c.scale(SS, SS);
    const spec = artSpec(key), img = spec ? getArt(...spec.names) : null;
    if (spec && img) {                                   // hand-made art from public/art replaces the generated drawing
      const [x, y, fw, fh] = spec.fit; c.imageSmoothingQuality = 'high';
      const k = Math.min(fw / img.width, fh / img.height), dw = img.width * k, dh = img.height * k;   // keep the art's own proportions inside the box
      if (spec.flipY) { c.translate(x + fw / 2, y + fh / 2); c.scale(1, -1); c.drawImage(img, -dw / 2, -dh / 2, dw, dh); } else c.drawImage(img, x + (fw - dw) / 2, y + (fh - dh) / 2, dw, dh);
    } else draw(c);
    scene.textures.addCanvas(key, cv);
  }
  return key;
}const rr = (c: Ctx, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const ell = (c: Ctx, x: number, y: number, rx: number, ry: number) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); };
export function shade(hex: string, k: number) { // k < 0 darker, k > 0 lighter
  const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.round(Math.max(0, Math.min(255, k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}

/* ----- people: top-down, facing up, three walk frames ----- */
export const SKINS = ['#f1c9a4', '#d9a67a', '#8d5a3c'], HAIRS = ['#3b2a20', '#c99a4b', '#222222'];
const SHIRTS = [...PCOLS, '#F2A541'], CELL = 28 * SS, COLS = 28;
export const PEOPLE_TEX = 'people';
export const personFrame = (shirt: string, skin: number, hair: number, bag: number, frame: number) => `${shirt}|${skin}|${hair}|${bag}|${frame}`;
function drawPerson(c: Ctx, shirt: string, skin: number, hair: number, bag: number, frame: number) {
  c.translate(14, 14); const f = frame === 1 ? 2 : frame === 2 ? -2 : 0;
  c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, 1.5, 2, 9, 7); c.fill();
  c.fillStyle = '#34343f'; ell(c, -3, -9 + f, 2.2, 3.2); c.fill(); ell(c, 3, -9 - f, 2.2, 3.2); c.fill();
  if (bag === 1) { c.fillStyle = '#5b6770'; rr(c, 8, -1 - f, 6, 10, 2); c.fill(); c.strokeStyle = '#2f3840'; c.lineWidth = 1; c.beginPath(); c.moveTo(11, -1 - f); c.lineTo(11, -4 - f); c.stroke(); }
  if (bag === 0) { c.fillStyle = shade(shirt, -.35); rr(c, -5.5, 1, 11, 7, 3); c.fill(); }
  c.fillStyle = shade(shirt, -.2); ell(c, -8.6, -1 + f, 2.6, 4.2); c.fill(); ell(c, 8.6, -1 - f, 2.6, 4.2); c.fill();
  c.fillStyle = SKINS[skin]; c.beginPath(); c.arc(-8.6, -4.5 + f, 1.7, 0, 7); c.arc(8.6, -4.5 - f, 1.7, 0, 7); c.fill();
  const g = c.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, shade(shirt, .18)); g.addColorStop(1, shade(shirt, -.12));
  c.fillStyle = g; rr(c, -8, -5.5, 16, 10, 5); c.fill();
  c.fillStyle = SKINS[skin]; c.beginPath(); c.arc(0, -1, 5.2, 0, 7); c.fill();
  c.fillStyle = HAIRS[hair]; ell(c, 0, 0.9, 4.9, 4.4); c.fill();
  c.fillStyle = SKINS[skin]; c.beginPath(); c.arc(0, -5.6, 1.1, 0, 7); c.fill();
}
/** Every passenger look (shirt, skin, hair, bag, walk frame) lives in ONE texture, so the GPU draws all people in a single batch. */
export function ensurePeopleAtlas(scene: Phaser.Scene) {
  if (scene.textures.exists(PEOPLE_TEX)) return;
  const n = SHIRTS.length * 81, rows = Math.ceil(n / COLS), cv = document.createElement('canvas'); cv.width = COLS * CELL; cv.height = rows * CELL;
  const c = cv.getContext('2d')!, names: [string, number, number][] = []; let i = 0;
  for (const shirt of SHIRTS) for (let skin = 0; skin < 3; skin++) for (let hair = 0; hair < 3; hair++) for (let bag = 0; bag < 3; bag++) for (let fr = 0; fr < 3; fr++, i++) {
    const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL;
    c.save(); c.translate(x, y); c.scale(SS, SS); drawPerson(c, shirt, skin, hair, bag, fr); c.restore(); names.push([personFrame(shirt, skin, hair, bag, fr), x, y]);
  }
  const tex = scene.textures.addCanvas(PEOPLE_TEX, cv)!; for (const [name, x, y] of names) tex.add(name, 0, x, y, CELL, CELL);
}
/* ----- vehicles: facing down (+y), so the front is at the bottom ----- */
export function vehicleTex(s: Phaser.Scene, type: 'car' | 'taxi' | 'van' | 'bus', col: string) {
  const dims = { car: [24, 44], taxi: [24, 44], van: [28, 60], bus: [32, 96] }[type], w = dims[0], h = dims[1];
  return makeTex(s, type === 'bus' ? `v_${type}_${col}_${getLang()}` : `v_${type}_${col}`, w + 8, h + 8, c => {
    c.translate(4, 4);
    c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 3, 3, w, h, 7); c.fill();
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, shade(col, .2)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.2));
    c.fillStyle = g; rr(c, 0, 0, w, h, 7); c.fill(); c.strokeStyle = shade(col, -.4); c.lineWidth = 1; c.stroke();
    c.fillStyle = '#1f2c36';
    if (type === 'bus' || type === 'van') {
      c.fillStyle = shade(col, .35); rr(c, 3, 10, w - 6, h - 28, 4); c.fill();
      c.fillStyle = '#1f2c36'; rr(c, 3, h - 14, w - 6, 9, 3); c.fill();
      const n = type === 'bus' ? 8 : 3; c.fillStyle = 'rgba(31,44,54,.75)';
      for (let i = 0; i < n; i++) { const y = 14 + i * ((h - 40) / n); c.fillRect(0.5, y, 2.5, (h - 40) / n - 3); c.fillRect(w - 3, y, 2.5, (h - 40) / n - 3); }
      c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < (type === 'bus' ? 3 : 1); i++) rr(c, w / 2 - 6, 18 + i * 24, 12, 8, 2), c.fill();
      if (type === 'bus') { c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.fillStyle = '#fff'; c.font = '800 8px "Noto Sans Hebrew", system-ui'; c.textAlign = 'center'; c.direction = textDir(); c.fillText(t('AIRPORT'), 0, 3); c.restore(); }
    } else {
      c.fillStyle = shade(col, .25); rr(c, 4, 15, w - 8, h - 30, 6); c.fill();
      c.fillStyle = '#1f2c36'; rr(c, 4, h - 15, w - 8, 9, 3); c.fill(); rr(c, 4.5, 6, w - 9, 6, 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.2)'; rr(c, 6, 18, 5, h - 38, 2); c.fill();
      if (type === 'taxi') { c.fillStyle = '#222'; rr(c, w / 2 - 5, h / 2 - 3, 10, 6, 2); c.fill(); c.fillStyle = '#fff6b0'; c.fillRect(w / 2 - 3, h / 2 - 1.5, 6, 3); }
    }
    c.fillStyle = '#6a7279'; c.fillRect(-1.5, h - 20, 2.5, 4); c.fillRect(w - 1, h - 20, 2.5, 4);
    c.fillStyle = '#ffe9a0'; c.fillRect(2, h - 2.5, 5, 2.5); c.fillRect(w - 7, h - 2.5, 5, 2.5);
    c.fillStyle = '#c8472f'; c.fillRect(2, 0, 5, 2); c.fillRect(w - 7, 0, 5, 2);
  });
}

/* ----- ground equipment, facing up ----- */
export const gseTex = (s: Phaser.Scene, kind: 'tug' | 'cart' | 'loader' | 'fuel') => {
  const d = { tug: [18, 26], cart: [14, 22], loader: [14, 40], fuel: [20, 46] }[kind];
  return makeTex(s, 'g_' + kind, d[0] + 6, d[1] + 6, c => {
    c.translate(3, 3); const w = d[0], h = d[1];
    c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 2, 2, w, h, 3); c.fill();
    if (kind === 'tug') { c.fillStyle = '#e8c65a'; rr(c, 0, 0, w, h, 4); c.fill(); c.fillStyle = '#b8942a'; rr(c, 3, 3, w - 6, 8, 2); c.fill(); c.fillStyle = '#35505e'; rr(c, 3, h - 11, w - 6, 7, 2); c.fill(); c.fillStyle = '#c8472f'; c.fillRect(w / 2 - 2, h - 2, 4, 2); }
    if (kind === 'cart') { c.fillStyle = '#b4bcc2'; rr(c, 0, 0, w, h, 2); c.fill(); c.fillStyle = '#7d8a93'; c.strokeStyle = '#7d8a93'; for (let i = 0; i < 3; i++) rr(c, 2, 2 + i * 6.5, w - 4, 5, 1.5), c.fill(); c.fillStyle = '#8b5a3c'; rr(c, 3, 3, 7, 4, 1), c.fill(); rr(c, 5, 9.5, 6, 4, 1), c.fill(); }
    if (kind === 'loader') { c.fillStyle = '#e8c65a'; rr(c, 0, 0, w, h, 3); c.fill(); c.fillStyle = '#4d5a63'; rr(c, 3, 2, w - 6, h - 16, 2); c.fill(); c.fillStyle = '#35505e'; rr(c, 2, h - 11, w - 4, 8, 2); c.fill(); }
    if (kind === 'fuel') { c.fillStyle = '#e9edef'; rr(c, 0, 0, w, h - 12, 7); c.fill(); c.fillStyle = '#c8472f'; c.fillRect(0, 12, w, 4); c.fillStyle = '#c8472f'; rr(c, 1, h - 13, w - 2, 12, 3); c.fill(); c.fillStyle = '#35505e'; rr(c, 4, h - 9, w - 8, 5, 2); c.fill(); }
  });
};

/* ----- station furniture ----- */
export const deskTex = (s: Phaser.Scene) => makeTex(s, 'st_desk', 30, 40, c => {
  c.translate(2, 2);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, 2, 2, 18, 36, 4); c.fill();
  const g = c.createLinearGradient(0, 0, 18, 0); g.addColorStop(0, '#2a8ca0'); g.addColorStop(1, '#176273');
  c.fillStyle = g; rr(c, 0, 0, 18, 36, 4); c.fill();
  c.fillStyle = '#cfe6ea'; rr(c, 2, 2, 5, 32, 2); c.fill();
  c.fillStyle = '#26323b'; rr(c, 8, 7, 8, 11, 2); c.fill(); c.fillStyle = '#7fd1e0'; c.fillRect(9.5, 9, 5, 7);
  c.fillStyle = '#e9edef'; rr(c, 9, 22, 7, 8, 1.5); c.fill(); c.fillStyle = '#9aa5ab'; c.fillRect(10, 24, 5, 1.5); c.fillRect(10, 27, 5, 1.5);
});
export const bagTex = (s: Phaser.Scene) => makeTex(s, 'st_bag', 30, 40, c => {
  c.translate(2, 2);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, 2, 2, 18, 36, 4); c.fill();
  const g = c.createLinearGradient(0, 0, 18, 0); g.addColorStop(0, '#d9822b'); g.addColorStop(1, '#b0661a');
  c.fillStyle = g; rr(c, 0, 0, 18, 36, 4); c.fill();
  c.fillStyle = '#3b4a54'; rr(c, 2, 2, 7, 32, 2); c.fill();                       // the belt running away from the passenger
  c.fillStyle = '#6b7a84'; for (let y = 5; y < 32; y += 6) c.fillRect(2.5, y, 6, 1.2);
  c.fillStyle = '#8b5a3c'; rr(c, 3, 8, 5, 8, 1.5); c.fill(); c.fillStyle = '#4d6fa8'; rr(c, 3, 21, 5, 7, 1.5); c.fill();   // suitcases
  c.fillStyle = '#26323b'; rr(c, 11, 7, 6, 9, 2); c.fill(); c.fillStyle = '#7fd1e0'; c.fillRect(12, 9, 4, 5);   // screen
  c.fillStyle = '#e9edef'; rr(c, 11, 21, 6, 8, 1.5); c.fill();                    // tag printer
});
export const claimTex = (s: Phaser.Scene) => makeTex(s, 'st_claim', 34, 104, c => {
  c.translate(2, 2);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, 2, 2, 28, 98, 14); c.fill();
  c.fillStyle = '#7b838b'; rr(c, 0, 0, 28, 98, 14); c.fill();                         // the carousel frame
  c.fillStyle = '#3b4249'; rr(c, 4, 4, 20, 90, 10); c.fill();                          // the belt
  c.fillStyle = '#586068'; rr(c, 9, 12, 10, 74, 5); c.fill();                          // the island in the middle
  const bags: [number, number, string][] = [[6, 14, '#8b5a3c'], [18, 30, '#4d6fa8'], [6, 56, '#c8472f'], [18, 74, '#2e8b57']];
  for (const [x, y, col] of bags) { c.fillStyle = col; rr(c, x, y, 5, 9, 1.5); c.fill(); }
});
export const decorTex = (s: Phaser.Scene, id: string, n = 0) => {
  const v = artVariants('decor_' + id), suffix = v ? String(n % v + 1) : '';   // the nth piece uses the nth picture when there are several
  switch (id) {
    case 'plants': return makeTex(s, 'dc_plants' + suffix, 32, 32, c => {
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(17, 18, 12, 0, 7); c.fill();
      c.fillStyle = '#b9704a'; c.beginPath(); c.arc(16, 16, 11, 0, 7); c.fill(); c.fillStyle = '#8a4f33'; c.beginPath(); c.arc(16, 16, 8, 0, 7); c.fill();
      for (const [x, y, r, col] of [[12, 12, 7, '#4f9a55'], [20, 13, 7, '#5fae62'], [15, 20, 7, '#3f8a4b'], [17, 15, 5, '#79c27a']] as const) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    });
    case 'fountain': return makeTex(s, 'dc_fountain' + suffix, 56, 56, c => {
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(30, 30, 25, 0, 7); c.fill();
      c.fillStyle = '#c9d1d6'; c.beginPath(); c.arc(28, 28, 25, 0, 7); c.fill(); c.fillStyle = '#8fa3b0'; c.beginPath(); c.arc(28, 28, 21, 0, 7); c.fill();
      c.fillStyle = '#6fc3dc'; c.beginPath(); c.arc(28, 28, 18, 0, 7); c.fill(); c.fillStyle = '#9fe0f0'; c.beginPath(); c.arc(28, 28, 10, 0, 7); c.fill();
      c.fillStyle = '#c9d1d6'; c.beginPath(); c.arc(28, 28, 5, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(28, 28, 2.5, 0, 7); c.fill();
    });
    case 'statue': return makeTex(s, 'dc_statue' + suffix, 34, 34, c => {
      c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 4, 4, 26, 26, 4); c.fill();
      c.fillStyle = '#c9c3b4'; rr(c, 2, 2, 26, 26, 4); c.fill(); c.fillStyle = '#a49e8f'; rr(c, 6, 6, 18, 18, 3); c.fill();
      c.fillStyle = '#6b7a84'; c.beginPath(); c.arc(15, 15, 6, 0, 7); c.fill(); c.fillStyle = '#7e8e98'; c.beginPath(); c.arc(15, 12, 3.5, 0, 7); c.fill();
    });
    default: return makeTex(s, 'dc_aquarium' + suffix, 64, 32, c => {
      c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 4, 4, 54, 24, 5); c.fill();
      c.fillStyle = '#3b4a54'; rr(c, 2, 2, 54, 24, 5); c.fill(); c.fillStyle = '#4aa8c8'; rr(c, 5, 5, 48, 18, 3); c.fill(); c.fillStyle = '#7fd1e8'; rr(c, 5, 5, 48, 7, 3); c.fill();
      for (const [x, y, col] of [[14, 14, '#f2a541'], [28, 17, '#e0563c'], [40, 12, '#f5d76e'], [46, 18, '#f2a541']] as const) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 4, 2.2, 0, 0, 7); c.fill(); }
    });
  }
};
export const kioskTex = (s: Phaser.Scene, on: boolean) => makeTex(s, 'st_kiosk' + on, 26, 34, c => {
  c.translate(3, 3);
  c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 3, 3, 18, 26, 4); c.fill();
  c.fillStyle = '#3b4a54'; rr(c, 0, 0, 18, 26, 4); c.fill(); c.fillStyle = '#26323b'; rr(c, 2, 2, 14, 15, 2); c.fill();
  c.fillStyle = on ? '#ffd36b' : '#7fd1e0'; rr(c, 3, 3, 12, 13, 1.5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(4, 4, 6, 2); c.fillStyle = '#c9d1d6'; rr(c, 4, 20, 10, 3, 1), c.fill();
});
export const laneTex = (s: Phaser.Scene, gold: boolean) => makeTex(s, 'st_lane' + gold, 120, 54, c => {
  c.translate(2, 2);
  c.fillStyle = 'rgba(0,0,0,.16)'; rr(c, 6, 10, 100, 14, 3); c.fill();
  c.fillStyle = '#9aa5ab'; rr(c, 4, 8, 100, 13, 3); c.fill();
  c.fillStyle = '#5b6770'; for (let x = 8; x < 100; x += 8) c.fillRect(x, 9, 1.5, 11);
  const g = c.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, gold ? '#b08a2a' : '#46545e'); g.addColorStop(1, gold ? '#6e5416' : '#26323b');
  c.fillStyle = g; rr(c, 32, 2, 34, 25, 5); c.fill();
  c.fillStyle = '#e8c65a'; c.fillRect(32, 6, 4, 16); c.fillRect(62, 6, 4, 16);
  c.fillStyle = '#15202a'; rr(c, 37, 9, 24, 10, 2); c.fill();
  c.strokeStyle = '#a9b8bf'; c.lineWidth = 4; c.strokeRect(40, 24, 18, 18); c.strokeStyle = '#d4dde1'; c.lineWidth = 1.5; c.strokeRect(41, 25, 16, 16);
  c.fillStyle = '#6fa9ba'; rr(c, 70, 12, 20, 6, 2); c.fill();
});
export function shopTex(s: Phaser.Scene, id: string, col: string, top: boolean) {
  return makeTex(s, `st_shop_${id}`, 86, 70, c => {
    c.translate(3, 3);
    c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, 3, 3, 80, 64, 6); c.fill();
    c.fillStyle = '#fbf7ee'; rr(c, 0, 0, 80, 64, 6); c.fill(); c.strokeStyle = '#d9cfba'; c.lineWidth = 1; c.stroke();
    c.fillStyle = shade(col, .8); rr(c, 4, 4, 72, 56, 4); c.fill();
    c.fillStyle = shade(col, .55); for (let i = 0; i < 3; i++) c.fillRect(8, 18 + i * 12 + (top ? 0 : -10), 64, 3);
    const cols = [col, shade(col, .3), '#f2a541', '#fff']; for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % 4]; c.fillRect(9 + i * 5.2, 14 + (i % 3) * 12 + (top ? 0 : -10), 3.5, 5); }
    const ay = top ? 48 : 0; for (let k = 0; k < 10; k++) { c.fillStyle = k % 2 ? '#ffffff' : col; c.fillRect(k * 8, ay, 8, 16); }
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, top ? 60 : 16, 80, 2);
  });
}

/* ----- the jet bridge cab at the aircraft door end ----- */
export const bridgeCabTex = (s: Phaser.Scene) => makeTex(s, 'g_cab', 26, 26, c => {
  c.translate(3, 3); c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 2, 2, 18, 18, 4); c.fill();
  c.fillStyle = '#8f9ca3'; rr(c, 0, 0, 18, 18, 4); c.fill(); c.fillStyle = '#c3ccd1'; rr(c, 2, 2, 14, 8, 2); c.fill(); c.fillStyle = '#4d5a63'; rr(c, 4, 12, 10, 4, 1), c.fill();
});

/* ----- train: 420 long, locomotive at the left (the direction of travel), seen from above ----- */
export const TRAIN_LEN = 420;
export const trainTex = (s: Phaser.Scene) => makeTex(s, 'g_train', TRAIN_LEN + 12, 52, c => {
  c.translate(6, 6);
  const car = (x: number, w: number, loco: boolean) => {
    c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, x + 3, 4, w, 36, 8); c.fill();
    const g = c.createLinearGradient(0, 0, 0, 38); g.addColorStop(0, loco ? '#d9822b' : '#f3f5f6'); g.addColorStop(1, loco ? '#a85f17' : '#c9d1d6');
    c.fillStyle = g; rr(c, x, 0, w, 38, loco ? 14 : 6); c.fill(); c.strokeStyle = '#7d8a93'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = loco ? '#35505e' : '#1F7A8C'; c.fillRect(x + (loco ? 16 : 4), 14, w - (loco ? 22 : 8), 4);
    c.fillStyle = '#9ec6d0'; for (let i = 0; i < Math.floor((w - 20) / 22); i++) { rr(c, x + 14 + i * 22, 22, 14, 10, 2); c.fill(); }
    c.fillStyle = '#c8472f'; c.fillRect(x + w / 2 - 2, 0, 4, 3);
  };
  car(0, 82, true); for (let i = 0; i < 3; i++) car(86 + i * 112, 108, false);
});
export const platformTex = (s: Phaser.Scene) => makeTex(s, 'st_train_ghost', 8, 8, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 8, 8); });
/** Soft radial light, tinted and scaled per use; drawn additively at night. */
export const glowTex = (s: Phaser.Scene) => makeTex(s, 'glow', 64, 64, c => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});