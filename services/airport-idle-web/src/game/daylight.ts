import { DAY_LEN } from '../sim/config';

/** A full day/night cycle lasts this many in-game days (4 x 2 min = 8 minutes at normal speed). */
export const CYCLE_DAYS = 4;
type RGB = [number, number, number];
// Keyframes over the cycle: [phase, colour multiplied over the whole scene, how night-like it is]
const KEYS: [number, RGB, number][] = [
  [0, [255, 255, 255], 0], [.5, [255, 255, 255], 0], [.62, [255, 208, 168], .25], [.72, [150, 140, 190], .8], [.8, [118, 136, 184], 1],
  [.92, [124, 140, 186], .9], [.97, [255, 214, 190], .3], [1, [255, 255, 255], 0],
];

/** Scene tint and night strength for a moment of the game. Smooth, deterministic and cheap. */
export function daylight(day: number, dayT: number): { color: number; night: number; phase: number } {
  const phase = ((((day - 1) % CYCLE_DAYS) * DAY_LEN) + dayT) / (CYCLE_DAYS * DAY_LEN);
  let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < phase) i++;
  const a = KEYS[i - 1], b = KEYS[i], f = Math.min(1, Math.max(0, (phase - a[0]) / (b[0] - a[0] || 1))), s = f * f * (3 - 2 * f);
  const c = a[1].map((v, k) => Math.round(v + (b[1][k] - v) * s)), night = a[2] + (b[2] - a[2]) * s;
  return { color: (c[0] << 16) | (c[1] << 8) | c[2], night, phase };
}
