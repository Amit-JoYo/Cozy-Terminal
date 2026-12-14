import { pierCount } from './plans';
import type { AirportDef } from './config';

export type DecorId = 'plants' | 'fountain' | 'statue' | 'aquarium';
/** A decoration type. Every owned piece adds `income` to all fees, `patience` to every line's patience and `happy` points to satisfaction. */
export interface DecorDef { id: DecorId; name: string; eff: string; base: number; g: number; unlock: number; income: number; patience: number; happy: number; icon: string }

export const DECOR: DecorDef[] = [
  { id: 'plants', name: 'Potted Plants', eff: 'Each plant: about +{n}% income and calmer, happier passengers', base: 250, g: 1.45, unlock: 2, income: .006, patience: .01, happy: 1.2, icon: 'star' },
  { id: 'fountain', name: 'Fountain', eff: 'Each fountain: about +{n}% income and calmer, happier passengers', base: 1500, g: 1.7, unlock: 3, income: .02, patience: .015, happy: 2.5, icon: 'star' },
  { id: 'statue', name: 'Statue', eff: 'Each statue: about +{n}% income and calmer, happier passengers', base: 3200, g: 1.8, unlock: 4, income: .03, patience: .01, happy: 2, icon: 'star' },
  { id: 'aquarium', name: 'Aquarium', eff: 'Each aquarium: about +{n}% income and calmer, happier passengers', base: 8500, g: 1.9, unlock: 6, income: .05, patience: .02, happy: 3, icon: 'star' },
];
export const decorById = (id: string) => DECOR.find(d => d.id === id);

export interface DecorSpot { id: DecorId; x: number; y: number; n: number }
const PATTERN: DecorId[] = ['plants', 'fountain', 'plants', 'statue', 'plants', 'aquarium'];

/** Display spots in the plaza, two rows beside every pier corridor. The type of each spot repeats a fixed pattern, so bigger plazas get more of everything.
 *  `pierY` gives the y of each pier line; `n` is the index of the spot among those of its own type (the nth plant, the nth fountain...). */
export function decorSpots(shopsPerRow: number, pierY: number[]): DecorSpot[] {
  const x1 = 1110 + shopsPerRow * 90 + 20, cols = Math.floor((x1 - 30 - 1185) / 70) + 1, count: Record<string, number> = {}, out: DecorSpot[] = [];
  pierY.forEach((py, pi) => {
    for (let k = 0; k < cols; k++) for (const [r, dy] of [[0, -62], [1, 62]] as const) {
      const id = PATTERN[(pi * cols * 2 + k * 2 + r) % PATTERN.length];
      out.push({ id, x: 1185 + k * 70, y: py + dy, n: count[id] = (count[id] ?? -1) + 1 });
    }
  });
  return out;
}
/** How many pieces of one type an airport has room for. */
export const decorRoom = (def: AirportDef, id: string) => decorSpots(def.slots.shopsPerRow, Array.from({ length: pierCount(def) }, (_, i) => i)).filter(s => s.id === id).length;
