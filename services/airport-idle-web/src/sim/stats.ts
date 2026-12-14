import { DECOR } from './decor';
import { AirportDef, CHANNELS, CHAN_IDS, Chan, Station, UPGRADES, incPct } from './config';

export type Up = Record<string, number>;
export const lv = (up: Up, id: string) => up[id] ?? 0;
export const termLevel = (pax: number, def: AirportDef) => 1 + Math.floor(pax / def.paxPerLevel);

/** Income multiplier of one station: 1 + every owned upgrade level tagged with that station times its income boost. */
export function stationMul(up: Up, st: Station): number {
  let m = 1;
  for (const u of UPGRADES) if (u.st === st) m += lv(up, u.id) * incPct(u);
  return m;
}

export type PlaneKind = 'regional' | 'narrow' | 'wide';
export const PLANE_SCALE: Record<PlaneKind, number> = { regional: .8, narrow: 1, wide: 1.22 };
export const planeKind = (rows: number): PlaneKind => rows <= 4 ? 'regional' : rows <= 7 ? 'narrow' : 'wide';
export interface Arr { on: boolean; every: number; size: number; min: number; max: number }
export interface Stats {
  checkT: number; kioskT: number; bagT: number; claimT: number; scanT: number; priT: number; agentT: number; gateWait: number;
  patience: number; rows: number; cap: number; nFirst: number; nBiz: number;
  nDesks: number; nKiosks: number; nBags: number; nClaims: number; nLanes: number; nGates: number; nIntl: number; customs: boolean; priority: boolean;
  shopSvcMul: number; inst: { chk: number; bag: number; claim: number; sec: number; shop: number; gate: number }; arr: Record<Chan, Arr>; kind: PlaneKind;
  feeCheck: number; feeBag: number; feeClaim: number; feeSec: number; feePri: number; shopMul: number; fare: number;
  perkMul: number; lucky: number; priorityChance: number; decorHappy: number;
}
export const SHOP_CHANCE = .45;
export const TERMINATE_CHANCE = .4; // share of connecting-flight passengers who end their trip here when a baggage claim is open
export const ARRIVAL_LOAD = .75, INTL_CAP_MUL = 2, INTL_FARE_MUL = 2.4, INTL_WAIT_MUL = 1.6; // arriving passengers per seat; international: seats, fares and the wait between flights
export const CLAIM_SPOTS = 8; // passengers who can collect from one belt at the same time
export const BAG_CHANCE = .55; // share of passengers who check a bag when a bag drop is open
export const SPEED_STEP = .96, INSTANT_STEP = .01, RATE_STEP = .93, SIZE_STEP = .06; // per upgrade level
export const PRIORITY_CHANCE = .15;

/** Every number the simulation needs, derived from the owned upgrades and the airport definition. */
export function derive(up: Up, def: AirportDef, perks: Up = {}): Stats {
  const L = (id: string) => lv(up, id), P = (id: string) => lv(perks, id), im = def.incomeMul;
  const rows = 3 + L('rows'), sp = (id: string) => Math.pow(SPEED_STEP, L(id)), q = (id: string) => Math.min(.5, INSTANT_STEP * L(id));
  let decInc = 0, decPat = 0, decHappy = 0;
  for (const d of DECOR) { decInc += L(d.id) * d.income; decPat += L(d.id) * d.patience; decHappy += L(d.id) * d.happy; }
  const arr = {} as Record<Chan, Arr>, boost = def.demand * (1 + .1 * L('ads'));
  for (const c of CHAN_IDS) {
    const ch = CHANNELS[c], k = c === 'taxi' ? 'taxi' : c === 'xfer' ? 'xfer' : c, own = c === 'taxi' ? true : L(c === 'xfer' ? 'transfer' : c) > 0 && !def.noArr?.includes(c);
    const grp = c === 'van' || c === 'bus' || c === 'train' ? def.groupMul : 1;
    arr[c] = { on: own, every: ch.every * Math.pow(RATE_STEP, L(k + 'Rate')) / boost, size: (1 + SIZE_STEP * L(k + 'Size')) * grp, min: ch.min, max: ch.max };
  }
  return {
    checkT: 3.2 * sp('speedc'), kioskT: 3.2 * sp('speedc') * .55, bagT: 3.6 * sp('bagSpeed'), claimT: 3.5 * sp('claimSpeed'),
    scanT: 2.8 * sp('scan'), priT: 2.8 * sp('scan') * .6,
    agentT: 1.0 * sp('board'), gateWait: 2 * Math.pow(.85, L('sched')),
    patience: 75 * (1 + .1 * L('seats')) * (L('marshal') ? 1.25 : 1) * (1 + .2 * P('calm')) * (1 + decPat),
    rows, cap: rows * 4, nFirst: 2 * L('first'), nBiz: 2 * L('biz'),
    nDesks: 1 + L('desk'), nKiosks: L('kiosk'), nBags: L('bag'), nClaims: L('claim'), nLanes: 1 + L('lane'), nGates: 1 + L('gate') + L('intlGate'), nIntl: L('intlGate'), customs: L('customs') > 0, priority: L('priority') > 0,
    shopSvcMul: sp('shopSpeed'), inst: { chk: q('chkQuick'), bag: q('bagQuick'), claim: q('claimQuick'), sec: q('secQuick'), shop: q('shopQuick'), gate: q('boardQuick') }, arr, kind: planeKind(rows),
    feeCheck: 2 * im * stationMul(up, 'check'), feeBag: 3 * im * stationMul(up, 'check'), feeClaim: 4 * im * stationMul(up, 'gate'), feeSec: 2 * im * stationMul(up, 'sec'), feePri: 5 * im * stationMul(up, 'sec'),
    shopMul: im * stationMul(up, 'shop') * (def.shopBoost ?? 1) * (1 + .15 * P('vip')), fare: 6 * im * stationMul(up, 'gate'),
    perkMul: (1 + .1 * P('passport')) * (1 + decInc), decorHappy: decHappy, lucky: .03 * P('lucky'), priorityChance: PRIORITY_CHANCE + .05 * P('express'),
  };
}
/** Fare multiplier for a cabin seat: first class, then business, then economy. Front seats are premium. */
export const seatMul = (s: Stats, seat: number) => seat < s.nFirst ? 6 : seat < s.nFirst + s.nBiz ? 3 : 1;
