import type { AirportDef } from './config';
import { buildLayout } from './layout';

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

/** Where a spot is: the shop plaza, the check-in hall, the entrance of a pier, or the garden in the middle of a round hub. */
export type DecorArea = 'plaza' | 'hall' | 'gate' | 'atrium';
export interface DecorSpot { id: DecorId; x: number; y: number; n: number; area: DecorArea }
/** The order in which types are handed to spots; a spot that cannot take a type (too big) passes it on to the next spot. */
export const DECOR_PATTERN: DecorId[] = ['plants', 'fountain', 'plants', 'statue', 'plants', 'aquarium'];

const rooms = new Map<string, DecorSpot[]>();
/** How many pieces of one type an airport has room for (its layout decides where they can stand). */
export function decorRoom(def: AirportDef, id: string) {
  let spots = rooms.get(def.id); if (!spots) rooms.set(def.id, spots = buildLayout(def).decor);
  return spots.filter(s => s.id === id).length;
}