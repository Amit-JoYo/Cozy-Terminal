import type { ShopDef, Station } from './config';
import type { Pt, Stand } from './layout';
import type { PlaneKind } from './stats';
import type { Flight } from './flightdata';

export interface Party { id: number; size: number; col: string; chk: Pool | null }
export type PaxState = 'walk' | 'q' | 'toSvc' | 'svc' | 'hall' | 'gq';
export interface Pax {
  id: number; x: number; y: number; party: Party; transfer: boolean; st: PaxState;
  route: Pt[]; done: ((p: Pax) => void) | null; qt: number; age: number;
  srv: Srv | null; pool: Pool | null; gate: Gate | null; j: number; ph: number; col: string; seat: number;
  qi?: number; dead?: boolean; noPat?: boolean; leaving?: boolean; boarding?: Gate | null; shopper: boolean; vip: boolean;
  cs?: 'aisle' | 'stow' | 'seatin' | 'seated'; cx?: number; cy?: number; ts?: number;
}
export interface Srv { x: number; y: number; spot: Pt; cur: Pax | null; inb: Pax | null; t: number; dur: number; down: number }
export type PoolKind = 'chk' | 'kiosk' | 'bag' | 'claim' | 'sec' | 'pri' | 'shop';
export interface Pool {
  kind: PoolKind; q: Pax[]; srv: Srv[]; pat: boolean; def?: ShopDef; station: Station;
  slot: (i: number, p?: Pax) => Pt; svc: (s?: Srv) => number; next: (p: Pax, s: Srv) => void; inst?: () => number;
}

export interface PathPt extends Pt { v?: number; a?: number }
export interface Path { pts: PathPt[]; seg: number[]; len: number; free?: boolean }
export interface Plane {
  col: string; v: number; hdg: number; alt: number; x: number; y: number;
  kind: PlaneKind; pa: Path; s: number; rev: boolean; moving: boolean; hold?: number; ghost?: number; dead?: boolean; done: ((pl: Plane) => void) | null;
}
export type GateState = 'away' | 'arriving' | 'boarding' | 'closing' | 'pushback' | 'deplane';
export interface Gate extends Stand {
  hall: Pax[]; gq: Pax[]; cab: Pax[]; coming: number; state: GateState; t: number; plane: Plane | null; br: number;
  called: number; seated: number; cap: number; order: number[]; call: number; scanning: Pax | null; scan: number;
  n: number; emit: number; party: Party | null; kind: PlaneKind; scale: number; walking: number;
  flight: Flight | null; outbound: Flight | null; arrived: number;
}
export interface Vehicle {
  type: 'car' | 'taxi' | 'van' | 'bus'; w: number; h: number; col: string; x: number; y: number;
  bay: { y: number; veh: Vehicle | null }; state: 'in' | 'unload' | 'out'; n: number; k: number; tu: number; party: Party; dead?: boolean;
}
export interface Train { x: number; len: number; state: 'in' | 'unload' | 'out'; n: number; k: number; tu: number; party: Party; dead?: boolean }
export interface Floater { x: number; y: number; txt: string; col: string; life: number }
export type SfxName = 'coin' | 'chime' | 'bell' | 'ding' | 'levelup' | 'storm' | 'buy' | 'jet' | 'horn';
export type EventKind = 'storm' | 'rush' | 'strike';
export interface ActiveEvent { kind: EventKind; t: number; dur: number }
export interface DayReport { day: number; pax: number; coins: number; wait: number; missed: number }

export interface AirportSave {
  unlocked: boolean; up: Record<string, number>; pax: number; coins: number; day: number; dayT: number; sat: number; rate: number;
  today: { pax: number; coins: number; wait: number; missed: number };
  reports: DayReport[]; byStation: Record<Station, number>;
}
export interface Settings { autosave: number; reduced: boolean; offline: boolean; music: number; sfx: number; manager: boolean; hiDpi: boolean; lang: 'en' | 'he'; showFps: boolean; muted: boolean }
export interface DailyItem { id: string; metric: string; target: number; base: number; reward: number; claimed: boolean; notified?: boolean }
export interface DailyState { date: string; items: DailyItem[]; bonusClaimed: boolean; streak: number; lastFull: string }
export interface SaveData {
  v: number; coins: number; lifeCoins: number; lifePax: number; active: string; airports: Record<string, AirportSave>;
  settings: Settings; achievements: string[]; hints: string[]; savedAt: number; backupAt: number;
  gems: number; lifeGems: number; perks: Record<string, number>; counters: Record<string, number>; daily: DailyState; trials: string[]; boostT: number;
}