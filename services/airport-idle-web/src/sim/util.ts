import { t } from '../i18n';
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const fmtShort = (n: number) => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : fmt(n);
export const mmss = (s: number) => t('{m}m {s}s', { m: Math.floor(s / 60), s: String(Math.round(s % 60)).padStart(2, '0') });

/** Small seedable-free random helpers; the sim takes an rng so tests can be deterministic. */
export type Rng = () => number;
export const rndIn = (r: Rng, a: number, b: number) => a + r() * (b - a);
export const intIn = (r: Rng, a: number, b: number) => Math.floor(rndIn(r, a, b + 1));
export const mulberry32 = (seed: number): Rng => () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
