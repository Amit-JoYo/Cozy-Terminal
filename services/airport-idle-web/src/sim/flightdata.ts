import type { Rng } from './util';
import { intIn } from './util';

/** Cities that domestic and international flights come from and go to. Shown on the boards, so each name has a Hebrew entry. */
export const CITIES_DOMESTIC = ['Riverton', 'Maple Bay', 'Cedar Falls', 'Harbor City', 'Stonebridge', 'Lakeside', 'Fox Valley', 'Port Aster'];
export const CITIES_INTL = ['Paris', 'Tokyo', 'Cairo', 'Sydney', 'Lisbon', 'Rio', 'Singapore', 'Toronto', 'Athens', 'Nairobi'];

export interface Flight { no: string; city: string; intl: boolean }
const CODES = ['CT', 'SK', 'AV', 'NB', 'PX'];

/** A flight number like "CT 214" and a destination or origin, picked for this landing. */
export function newFlight(rng: Rng, intl: boolean): Flight {
  const list = intl ? CITIES_INTL : CITIES_DOMESTIC;
  return { no: `${CODES[intIn(rng, 0, CODES.length - 1)]} ${intIn(rng, 100, 899)}`, city: list[intIn(rng, 0, list.length - 1)], intl };
}
