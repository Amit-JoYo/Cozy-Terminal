import type { Gate, GateState } from './types';
import type { World } from './world';

/** One line of a departures or arrivals board. `status` is an English key (translated when drawn). */
export interface BoardRow { no: string; city: string; gate: string; status: string; intl: boolean; hot: boolean }

const DEP: Record<GateState, string> = { arriving: 'SCHEDULED', deplane: 'SCHEDULED', boarding: 'BOARDING', closing: 'GATE CLOSING', pushback: 'DEPARTED', away: 'DEPARTED' };
const DEP_ORDER: Record<GateState, number> = { boarding: 0, closing: 1, deplane: 2, arriving: 3, pushback: 4, away: 5 };
const ARR: Record<GateState, string> = { arriving: 'LANDING', deplane: 'LANDED', boarding: 'ARRIVED', closing: 'ARRIVED', pushback: 'ARRIVED', away: 'ARRIVED' };
const ARR_ORDER: Record<GateState, number> = { arriving: 0, deplane: 1, boarding: 2, closing: 3, pushback: 4, away: 5 };

/** Flights about to leave first (boarding, closing), then the ones waiting for their aircraft, then those already gone. */
export function departureRows(w: World, max = 6): BoardRow[] {
  return w.gates.filter(g => g.outbound).sort((a, b) => DEP_ORDER[a.state] - DEP_ORDER[b.state] || a.i - b.i).slice(0, max)
    .map(g => ({ no: g.outbound!.no, city: g.outbound!.city, gate: g.name, status: DEP[g.state], intl: g.outbound!.intl, hot: g.state === 'boarding' || g.state === 'closing' }));
}
/** The small board over one gate: the flight that leaves from it and how far along it is (nothing before the first flight is known). */
export const gateRow = (g: Gate): BoardRow | null => g.outbound ? { no: g.outbound.no, city: g.outbound.city, gate: g.name, status: DEP[g.state], intl: g.outbound.intl, hot: g.state === 'boarding' || g.state === 'closing' } : null;
/** Aircraft on final approach first, then the ones unloading, then those that have arrived. Connecting flights at A1 are listed too. */
export function arrivalRows(w: World, max = 6): BoardRow[] {
  const gates = [...w.gates, ...(w.arrival ? [w.arrival] : [])].filter(g => g.flight);
  return gates.sort((a, b) => ARR_ORDER[a.state] - ARR_ORDER[b.state] || a.i - b.i).slice(0, max)
    .map(g => ({ no: g.flight!.no, city: g.flight!.city, gate: g.name, status: g.transfer && g.state === 'deplane' ? 'CONNECTING' : ARR[g.state], intl: g.flight!.intl, hot: g.state === 'arriving' || g.state === 'deplane' }));
}
