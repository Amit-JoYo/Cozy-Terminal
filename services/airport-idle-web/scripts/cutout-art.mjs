// Turns generated art with a plain white background into game-ready PNGs with transparency.
// Usage: npm i --no-save sharp   then   node scripts/cutout-art.mjs assets public/art [name-regex]
// Reads every .jpg/.png in the first folder, removes the white background (flood fill from the edges, so white inside the object stays),
// trims, shrinks to about 4-5x the size the game draws it, and writes <name>.png. See docs/ART-PACK.md.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [src, dst, only] = process.argv.slice(2);
const MAP = {
  'plane_narrow-body jet': 'plane_narrow', 'plane_regional turboprop': 'plane_regional', 'plane_wide-body jet': 'plane_wide',
  plant: 'decor_plants', coffe_table: 'coffee_table',
};
const FIT = { desk: [18, 36], bagdrop: [18, 36], claim: [28, 98], kiosk: [18, 26], kiosk_on: [18, 26], lane: [100, 42], lane_priority: [100, 42], tug: [18, 26], cart: [14, 22], loader: [14, 40], fuel_truck: [20, 46], bridge_cab: [18, 18], train: [420, 38], vehicle_car: [24, 44], vehicle_taxi: [24, 44], vehicle_van: [28, 60], vehicle_bus: [32, 96], plane_regional: [148, 144], plane_narrow: [148, 144], plane_wide: [148, 144], decor_plants: [30, 30], decor_fountain: [54, 54], decor_statue: [32, 32], decor_aquarium: [60, 28], coffee_table: [52, 31], bench: [80, 30] };
fs.mkdirSync(dst, { recursive: true });
const isBg = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; return Math.min(r, g, b) >= 232 && Math.max(r, g, b) - Math.min(r, g, b) <= 16; };

for (const f of fs.readdirSync(src).filter(n => /\.(jpe?g|png)$/i.test(n) && (!only || new RegExp(only).test(n)))) {
  const base = path.parse(f).name, name = MAP[base] ?? base;
  const { data, info } = await sharp(path.join(src, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, n = w * h, bg = new Uint8Array(n), stack = [];
  const push = p => { if (!bg[p] && isBg(data, p * 4)) { bg[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p - x) / w;
    if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w);
  }
  // alpha: background is clear; one pixel of light fringe next to it is trimmed, then softened
  const a = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (bg[p]) continue;
    const x = p % w, y = (p - x) / w;
    const nearBg = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
    const lum = Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
    a[p] = nearBg && lum > 215 ? 0 : 255;
  }
  const bl = await sharp(Buffer.from(a), { raw: { width: w, height: h, channels: 1 } }).blur(.8).raw().toBuffer({ resolveWithObject: true }), ch = bl.info.channels, alpha = { length: n }; const al = bl.data;
  const out = Buffer.alloc(n * 4);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let p = 0; p < n; p++) {
    out[p * 4] = data[p * 4]; out[p * 4 + 1] = data[p * 4 + 1]; out[p * 4 + 2] = data[p * 4 + 2]; out[p * 4 + 3] = al[p * ch];
    if (al[p * ch] > 8) { const x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0) { console.log(name, 'NO FOREGROUND (all background?)'); continue; }
  const pad = 4, box = { left: Math.max(0, x0 - pad), top: Math.max(0, y0 - pad), width: Math.min(w, x1 + pad + 1) - Math.max(0, x0 - pad), height: Math.min(h, y1 + pad + 1) - Math.max(0, y0 - pad) };
  const [fw, fh] = FIT[name] ?? FIT[name.replace(/\d+$/, '')] ?? (name.startsWith('shop') ? [80, 64] : [64, 64]), k = name.startsWith('plane') ? 4 : 5;
  if (name === 'bridge_cab') box.height = Math.min(box.height, box.width);   // just the cab, not the whole tunnel
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).extract(box)
    .resize({ width: fw * k, height: fh * k, fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9 }).toFile(path.join(dst, name + '.png'));
  console.log(name, `${box.width}x${box.height}`, `bg ${(100 * bg.reduce((s, v) => s + v, 0) / n).toFixed(0)}%`);
}




