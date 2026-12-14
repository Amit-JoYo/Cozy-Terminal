import { DECOR, decorRoom } from './decor';
export type Station = 'check' | 'sec' | 'shop' | 'gate';
export type Tab = 'Check-in' | 'Security' | 'Shops' | 'Gates' | 'Aircraft' | 'Arrivals' | 'Decor';
export const TABS: Tab[] = ['Check-in', 'Security', 'Shops', 'Gates', 'Aircraft', 'Arrivals', 'Decor'];
export type Chan = 'taxi' | 'van' | 'bus' | 'train' | 'xfer';
/** Arrival channels: how passengers reach the terminal. every = seconds between arrivals at level 0, min/max = party size. */
export const CHANNELS: Record<Chan, { name: string; every: number; min: number; max: number }> = {
  taxi: { name: 'Taxis', every: 8, min: 1, max: 3 }, van: { name: 'Minibuses', every: 24, min: 3, max: 6 }, bus: { name: 'Buses', every: 40, min: 7, max: 12 },
  train: { name: 'Trains', every: 75, min: 15, max: 30 }, xfer: { name: 'Connecting flights', every: 45, min: 5, max: 9 },
};
export const CHAN_IDS = Object.keys(CHANNELS) as Chan[];
export const STATION_NAME: Record<Station, string> = { check: 'Check-in', sec: 'Security', shop: 'Shops', gate: 'Gates' };

export interface Slots { desks: number; kiosks: number; lanes: number; gates: number; shopsPerRow: number; bags: number; claims: number; intl: number }
export interface Palette { grass: string; grass2: string; paving: string; plaza: string; floor: string }
export interface EventRates { storm: number; rush: number; strike: number } // average events per in-game day
export type Biome = 'temperate' | 'snow' | 'sand' | 'tropic' | 'outback';
export interface AirportDef {
  id: string; idx: number; name: string; tagline: string; challenge: string; region: string;
  geo: { x: number; y: number }; biome: Biome; // geo: position on the 1000x500 world map (equirectangular)
  unlockCost: number; requires: { airport: string; level: number } | null;
  slots: Slots; incomeMul: number; costMul: number; demand: number; groupMul: number; noArr?: Chan[];
  paxPerLevel: number; events: EventRates; palette: Palette; shopBoost?: number;
  /** Floor plan: one straight pier, two or three parallel piers, a round hub (ring) or a curved concourse (arc). */
  plan?: 'linear' | 'twin' | 'comb' | 'ring' | 'arc';
  /** Smallest radius of a round concourse; it grows when the gates need more room. */
  hub?: number;
  /** Check-in and security as one block, or split into two islands around a shared queue. */
  halls?: 'single' | 'split';
}

export const AIRPORTS: AirportDef[] = [
  { id: 'pinewood', idx: 0, region: 'North America, Pacific coast', geo: { x: 161, y: 122 }, biome: 'temperate', name: 'Pinewood Regional', tagline: 'A sleepy regional field. Perfect for learning the ropes.',
    challenge: 'No special challenge. Build steadily.', unlockCost: 0, requires: null,
    slots: { desks: 5, kiosks: 3, lanes: 5, gates: 5, shopsPerRow: 3, bags: 2, claims: 1, intl: 0 }, incomeMul: 1, costMul: 1, demand: 1, groupMul: 1, paxPerLevel: 80,
    events: { storm: 0, rush: 0.4, strike: 0 }, plan: 'linear', halls: 'single', palette: { grass: '#c9dcae', grass2: '#bcd29a', paving: '#a9b0b5', plaza: '#f4ead4', floor: '#e9eef0' } },
  { id: 'harbor', idx: 1, region: 'North America, Atlantic coast', geo: { x: 294, y: 139 }, biome: 'temperate', name: 'Harbor City International', tagline: 'A busy coastal gateway with sea views.',
    challenge: 'Sea storms close the runway for a short while: keep passengers calm.', unlockCost: 6500, requires: { airport: 'pinewood', level: 5 },
    slots: { desks: 6, kiosks: 4, lanes: 4, gates: 8, shopsPerRow: 4, bags: 3, claims: 2, intl: 1 }, incomeMul: 4, costMul: 4, demand: 1.5, groupMul: 1.2, paxPerLevel: 110,
    events: { storm: 1.6, rush: 0.8, strike: 0.4 }, plan: 'twin', halls: 'split', palette: { grass: '#d6e3c2', grass2: '#c2d7d0', paving: '#a2adb6', plaza: '#eee4d6', floor: '#e5edf2' } },
  { id: 'summit', idx: 2, region: 'Europe, the Alps', geo: { x: 522, y: 122 }, biome: 'snow', name: 'Summit Alpine', tagline: 'Ski season never ends. Big tour groups, tight schedules.',
    challenge: 'Tour buses arrive with huge groups and staff breaks are common.', unlockCost: 120000, requires: { airport: 'harbor', level: 5 },
    slots: { desks: 6, kiosks: 3, lanes: 7, gates: 5, shopsPerRow: 5, bags: 3, claims: 2, intl: 1 }, incomeMul: 14, costMul: 14, demand: 1.8, groupMul: 1.7, paxPerLevel: 140,
    events: { storm: 0.8, rush: 1.2, strike: 1.5 }, plan: 'twin', halls: 'single', palette: { grass: '#e4ecef', grass2: '#d4e1e6', paving: '#9fa9b3', plaza: '#efe9df', floor: '#e6eef3' } },
  { id: 'sunport', idx: 3, region: 'Middle East, the Gulf', geo: { x: 653, y: 181 }, biome: 'sand', name: 'Sunport Grand Hub', tagline: 'The big one: a sun-soaked mega hub that never sleeps.',
    challenge: 'Constant rush hours with all of the above. Only the best terminals thrive.', unlockCost: 1000000, requires: { airport: 'summit', level: 5 },
    slots: { desks: 8, kiosks: 4, lanes: 6, gates: 11, shopsPerRow: 5, bags: 4, claims: 2, intl: 3 }, incomeMul: 50, costMul: 50, demand: 2.2, groupMul: 1.5, paxPerLevel: 180,
    events: { storm: 1.2, rush: 2, strike: 1.2 }, plan: 'ring', hub: 560, halls: 'split', palette: { grass: '#e6dcb5', grass2: '#dccf9f', paving: '#b2aca3', plaza: '#f6e6c8', floor: '#f2ece0' } },
  { id: 'lagoon', idx: 4, region: 'Caribbean islands', geo: { x: 286, y: 200 }, biome: 'tropic', name: 'Lagoon Island Resort', tagline: 'Palm trees, turquoise water and holiday-makers with full wallets.',
    challenge: 'Tropical storms hit often, but travellers spend much more in the shops.', unlockCost: 28000, requires: { airport: 'pinewood', level: 7 },
    slots: { desks: 4, kiosks: 4, lanes: 3, gates: 6, shopsPerRow: 5, bags: 2, claims: 1, intl: 1 }, incomeMul: 8, costMul: 8, demand: 1.3, groupMul: 1.4, noArr: ['train'], paxPerLevel: 100, shopBoost: 1.6,
    events: { storm: 2, rush: 1.5, strike: .3 }, plan: 'arc', hub: 380, halls: 'split', palette: { grass: '#bfe0a6', grass2: '#aad592', paving: '#b5bcc0', plaza: '#fbeed2', floor: '#f3f0e4' } },
  { id: 'frostgate', idx: 5, region: 'Iceland, the far north', geo: { x: 442, y: 72 }, biome: 'snow', name: 'Frostgate Arctic', tagline: 'A tiny airfield at the top of the world where the wind never sleeps.',
    challenge: 'Blizzards close the runway all the time. Build a big buffer before it hits.', unlockCost: 350000, requires: { airport: 'harbor', level: 8 },
    slots: { desks: 4, kiosks: 2, lanes: 4, gates: 6, shopsPerRow: 3, bags: 2, claims: 1, intl: 0 }, incomeMul: 24, costMul: 24, demand: 1.4, groupMul: 1, noArr: ['bus'], paxPerLevel: 130,
    events: { storm: 3, rush: .6, strike: .6 }, plan: 'linear', halls: 'single', palette: { grass: '#eef3f5', grass2: '#dfe9ee', paving: '#a3adb6', plaza: '#eceae4', floor: '#e8eff4' } },
  { id: 'dragon', idx: 6, region: 'East Asia, the coast', geo: { x: 836, y: 164 }, biome: 'temperate', name: 'Dragon Bay Megaport', tagline: 'Neon, noodles and the busiest skies you have ever managed.',
    challenge: 'Relentless rush hours and big tour groups. Queues explode if you blink.', unlockCost: 4500000, requires: { airport: 'sunport', level: 5 },
    slots: { desks: 8, kiosks: 4, lanes: 7, gates: 9, shopsPerRow: 5, bags: 4, claims: 2, intl: 3 }, incomeMul: 120, costMul: 120, demand: 2.8, groupMul: 1.8, paxPerLevel: 220,
    events: { storm: 1, rush: 2.5, strike: 1.5 }, plan: 'comb', halls: 'split', palette: { grass: '#cfe3b4', grass2: '#bdd69f', paving: '#a5adb3', plaza: '#f3e8d8', floor: '#ece9ee' } },
  { id: 'outback', idx: 7, region: 'Australia, the red centre', geo: { x: 872, y: 319 }, biome: 'outback', name: 'Outback Junction', tagline: 'Red dust, endless sky and enormous groups heading home.',
    challenge: 'Flights are rare but crowded: huge tour groups and long waits at the gate.', unlockCost: 10000000, requires: { airport: 'lagoon', level: 8 },
    slots: { desks: 5, kiosks: 3, lanes: 3, gates: 9, shopsPerRow: 4, bags: 3, claims: 2, intl: 1 }, incomeMul: 200, costMul: 200, demand: 1.6, groupMul: 2.2, noArr: ['train'], paxPerLevel: 200,
    events: { storm: .4, rush: 1.5, strike: 1 }, plan: 'twin', halls: 'single', palette: { grass: '#e3c59b', grass2: '#d6b184', paving: '#bdb2a6', plaza: '#f5e3c5', floor: '#f1e7d7' } },
];
export const airportById = (id: string) => AIRPORTS.find(a => a.id === id) ?? AIRPORTS[0];

export interface ShopDef { id: string; name: string; top: boolean; slot: number; w: number; spend: number; svc: number; col: string; base: number; unlock: number }
// w = relative share of shoppers choosing this shop; spend/svc are base values before upgrades.
export const SHOPS: ShopDef[] = [
  { id: 'coffee', name: 'Coffee Bar', top: true, slot: 0, w: 3, spend: 6, svc: 2.4, col: '#8b5a3c', base: 700, unlock: 1 },
  { id: 'news', name: 'Gifts & News', top: true, slot: 1, w: 2, spend: 5, svc: 2.0, col: '#2f6f8f', base: 500, unlock: 1 },
  { id: 'food', name: 'Food Court', top: true, slot: 2, w: 2, spend: 12, svc: 3.0, col: '#c8472f', base: 1200, unlock: 2 },
  { id: 'books', name: 'Bookshop', top: true, slot: 3, w: 1.5, spend: 9, svc: 2.4, col: '#4d6fa8', base: 2000, unlock: 3 },
  { id: 'pharma', name: 'Pharmacy', top: true, slot: 4, w: 1, spend: 14, svc: 2.8, col: '#2e8b57', base: 3200, unlock: 4 },
  { id: 'duty', name: 'Duty Free', top: false, slot: 0, w: 1.2, spend: 26, svc: 3.2, col: '#6a4c93', base: 1800, unlock: 3 },
  { id: 'lounge', name: 'Sky Lounge', top: false, slot: 1, w: .8, spend: 42, svc: 5.0, col: '#1f7a8c', base: 3500, unlock: 4 },
  { id: 'toys', name: 'Toy Store', top: false, slot: 2, w: 1, spend: 18, svc: 2.6, col: '#d9822b', base: 2400, unlock: 3 },
  { id: 'tech', name: 'Tech Hub', top: false, slot: 3, w: .9, spend: 34, svc: 3.4, col: '#3d405b', base: 4500, unlock: 5 },
  { id: 'spa', name: 'Relax Spa', top: false, slot: 4, w: .6, spend: 55, svc: 6.0, col: '#c06c84', base: 6000, unlock: 6 },
];

export interface UpgradeDef {
  id: string; tab: Tab; name: string; eff: string; base: number; g: number; max: number; icon: string;
  unlock?: number; st?: Station; inc?: number; kind?: 'shop'; chan?: Chan; req?: string; // req: another upgrade that must be built first
  args?: Record<string, number>; // values for the {placeholders} of eff when it is shown through t()
}
const U = (tab: Tab, id: string, name: string, eff: string, base: number, g: number, max: number, icon: string, o: Partial<UpgradeDef> = {}): UpgradeDef =>
  ({ id, tab, name, eff, base, g, max, icon, ...o });
/** A 50-level track: Speed shortens service by 4% per level (compounding), Instant adds a 1% chance per level to finish at once. */
const SPEED = (tab: Tab, id: string, name: string, base: number, st: Station, o: Partial<UpgradeDef> = {}) => U(tab, id, name, '-4% service time per level', base, 1.13, 50, 'clock', { st, inc: .01, ...o });
const QUICK = (tab: Tab, id: string, name: string, base: number, st: Station, o: Partial<UpgradeDef> = {}) => U(tab, id, name, '+1% chance to finish instantly per level', base, 1.14, 50, 'bolt', { st, inc: .01, unlock: 2, ...o });
/** Arrival channel tracks: Frequency shortens the wait between arrivals, Size grows the groups. 20 levels each. */
const FREQ = (id: string, chan: Chan, name: string, base: number, o: Partial<UpgradeDef> = {}) => U('Arrivals', id, name, '-7% time between arrivals per level', base, 1.28, 20, 'clock', { st: 'check', inc: .01, chan, ...o });
const SIZE = (id: string, chan: Chan, name: string, base: number, o: Partial<UpgradeDef> = {}) => U('Arrivals', id, name, '+6% passengers per group per level', base, 1.28, 20, 'plane', { st: 'check', inc: .01, chan, ...o });

// max === 0 means "taken from the airport slots" (see maxLevel). Every upgrade with `st` also raises that station's income.
export const UPGRADES: UpgradeDef[] = [
  U('Check-in', 'desk', 'Extra Check-in Desk', '+1 staffed desk on the shared line', 150, 1.8, 0, 'desk', { st: 'check' }),
  U('Check-in', 'kiosk', 'Self-Service Kiosk', '+1 kiosk, about 45% faster', 300, 1.8, 0, 'kiosk', { st: 'check', unlock: 2 }),
  SPEED('Check-in', 'speedc', 'Faster Check-in', 120, 'check'),
  QUICK('Check-in', 'chkQuick', 'Instant Check-in', 260, 'check'),
  U('Check-in', 'incCheck', 'Check-in Fees', 'Charge a little more per passenger', 200, 1.7, 6, 'coin', { st: 'check', inc: .15 }),
  U('Check-in', 'bag', 'Baggage Drop', '+1 bag-drop counter after check-in; about 55% of passengers check a bag', 350, 1.8, 0, 'bag', { st: 'check', unlock: 3 }),
  SPEED('Check-in', 'bagSpeed', 'Faster Bag Drop', 200, 'check', { req: 'bag' }),
  QUICK('Check-in', 'bagQuick', 'Priority Bag Tags', 420, 'check', { req: 'bag' }),
  U('Check-in', 'bagFees', 'Bag Fees', 'Charge a little more per checked bag', 220, 1.7, 6, 'coin', { st: 'check', inc: .15, req: 'bag' }),
  U('Check-in', 'marshal', 'Line Attendants', '+25% patience in check-in and security lines', 1500, 1, 1, 'bot', { st: 'check', unlock: 3 }),
  U('Security', 'lane', 'Open Security Lane', '+1 lane on the shared security line', 400, 1.9, 0, 'shield', { st: 'sec' }),
  SPEED('Security', 'scan', 'Faster Scanners', 260, 'sec'),
  QUICK('Security', 'secQuick', 'Pre-Cleared Travellers', 520, 'sec'),
  U('Security', 'priority', 'Priority Lane', 'A fast lane for ~15% of passengers; pays a premium fee', 1100, 1, 1, 'star', { st: 'sec', inc: 0, unlock: 2 }),
  U('Security', 'incSec', 'Security Fees', 'Charge a little more per screening', 250, 1.7, 6, 'coin', { st: 'sec', inc: .15 }),
  ...SHOPS.map(s => U('Shops', s.id, s.name, 'Shoppers spend about {n} coins here', s.base, 1, 1, 'bag', { st: 'shop', inc: 0, unlock: s.unlock, kind: 'shop', args: { n: s.spend } })),
  SPEED('Shops', 'shopSpeed', 'Faster Service', 300, 'shop'),
  QUICK('Shops', 'shopQuick', 'Grab & Go', 600, 'shop'),
  U('Shops', 'shopQual', 'Better Quality', 'Better goods on the shelves', 350, 1.7, 6, 'star', { st: 'shop', inc: .12 }),
  U('Gates', 'gate', 'Open Gate', '+1 gate on the pier', 800, 2.0, 0, 'plane', { st: 'gate' }),
  SPEED('Gates', 'board', 'Faster Gate Agents', 230, 'gate'),
  QUICK('Gates', 'boardQuick', 'E-Gates', 460, 'gate'),
  U('Gates', 'customs', 'International Terminal', 'Customs and immigration: unlocks the international gates. Needs every regular gate open', 40000, 1, 1, 'plane', { st: 'gate', unlock: 6 }),
  U('Gates', 'intlGate', 'Open International Gate', '+1 international gate: wide-body jets with twice the seats, much higher fares, slower boarding', 25000, 2.2, 0, 'plane', { st: 'gate', req: 'customs' }),
  U('Gates', 'zones', 'Boarding Zones', 'Back-to-front boarding: fewer aisle jams', 700, 1, 1, 'plane', { st: 'gate', unlock: 2 }),
  U('Gates', 'seats', 'Comfy Seats', '+10% patience in every line', 350, 1.7, 4, 'plane', { st: 'gate', inc: .1 }),
  U('Gates', 'incGate', 'Gate Services', 'Better services at the gate', 280, 1.7, 6, 'coin', { st: 'gate', inc: .15 }),
  U('Gates', 'sched', 'Flight Schedule', '-15% wait between flights', 400, 1.7, 4, 'clock', { st: 'gate' }),
  U('Aircraft', 'rows', 'Larger Aircraft', '+1 cabin row (4 more seats). A bigger plane arrives at 5 and at 8 rows', 600, 1.8, 7, 'plane', { st: 'gate', unlock: 3 }),
  U('Aircraft', 'cabin', 'Cabin Service', '+8% fares: friendlier crews', 500, 1.7, 4, 'star', { st: 'gate', inc: .08, unlock: 2 }),
  U('Aircraft', 'food', 'Better Inflight Food', '+10% fares: hot meals on board', 650, 1.7, 4, 'cup', { st: 'gate', inc: .1, unlock: 2 }),
  U('Aircraft', 'biz', 'Business Class', '+2 premium seats paying x3', 1800, 2.2, 3, 'star', { st: 'gate', inc: 0, unlock: 3 }),
  U('Aircraft', 'first', 'First Class', '+2 suites paying x6', 6000, 2.5, 2, 'star', { st: 'gate', inc: 0, unlock: 5 }),
  FREQ('taxiRate', 'taxi', 'More Taxis', 150), SIZE('taxiSize', 'taxi', 'Bigger Taxis', 200),
  U('Arrivals', 'van', 'Minibus Service', 'Minibuses bring groups of 3-6', 600, 1, 1, 'bus', { st: 'check', inc: 0, unlock: 2, chan: 'van' }),
  FREQ('vanRate', 'van', 'More Minibuses', 400, { req: 'van' }), SIZE('vanSize', 'van', 'Bigger Minibuses', 500, { req: 'van' }),
  U('Arrivals', 'bus', 'Airport Bus Line', 'Buses bring groups of 7-12', 2500, 1, 1, 'bus', { st: 'check', inc: 0, unlock: 3, chan: 'bus' }),
  FREQ('busRate', 'bus', 'More Buses', 1000, { req: 'bus' }), SIZE('busSize', 'bus', 'Bigger Buses', 1200, { req: 'bus' }),
  U('Arrivals', 'train', 'Train Station', 'A train brings 15-30 passengers at a time', 9000, 1, 1, 'link', { st: 'check', inc: 0, unlock: 5, chan: 'train' }),
  FREQ('trainRate', 'train', 'More Trains', 3000, { req: 'train' }), SIZE('trainSize', 'train', 'Longer Trains', 3500, { req: 'train' }),
  U('Arrivals', 'transfer', 'Transfer Hub', 'Connecting flights bring 5-9 passengers who shop more', 20000, 1, 1, 'link', { st: 'gate', inc: 0, unlock: 6, chan: 'xfer' }),
  FREQ('xferRate', 'xfer', 'More Connections', 7000, { req: 'transfer', st: 'gate' }), SIZE('xferSize', 'xfer', 'Bigger Connections', 8000, { req: 'transfer', st: 'gate' }),
  U('Arrivals', 'claim', 'Baggage Claim', '+1 baggage belt; about 40% of connecting passengers end their trip here and pay at the belt', 12000, 1.8, 0, 'bag', { st: 'gate', unlock: 6, req: 'transfer' }),
  SPEED('Arrivals', 'claimSpeed', 'Faster Baggage Belt', 600, 'gate', { req: 'claim' }),
  QUICK('Arrivals', 'claimQuick', 'Express Belt', 1200, 'gate', { req: 'claim' }),
  U('Arrivals', 'claimFees', 'Claim Fees', 'Charge a little more per collected bag', 700, 1.7, 6, 'coin', { st: 'gate', inc: .15, req: 'claim' }),
  U('Arrivals', 'ads', 'Marketing Campaign', '+10% passenger arrivals from every channel', 500, 1.8, 5, 'star', { st: 'check', unlock: 2 }),
  ...DECOR.map(d => U('Decor', d.id, d.name, d.eff, d.base, d.g, 0, d.icon, { unlock: d.unlock, inc: 0, args: { n: Math.round(d.income * 1000) / 10 } })),
];
export const upgradeById = (id: string) => UPGRADES.find(u => u.id === id)!;

export function maxLevel(u: UpgradeDef, def: AirportDef): number {
  if (u.max > 0) return u.max;
  if (u.tab === 'Decor') return decorRoom(def, u.id);
  const s = def.slots;
  return u.id === 'desk' ? s.desks - 1 : u.id === 'kiosk' ? s.kiosks : u.id === 'bag' ? s.bags : u.id === 'claim' ? s.claims : u.id === 'lane' ? s.lanes - 1 : u.id === 'intlGate' ? s.intl : s.gates - s.intl - 1;
}
export const upgradesFor = (def: AirportDef) =>
  UPGRADES.filter(u => (u.kind !== 'shop' || SHOPS.some(s => s.id === u.id && s.slot < def.slots.shopsPerRow)) && !(u.chan && def.noArr?.includes(u.chan)) && !((u.id === 'customs' || u.id === 'intlGate') && def.slots.intl === 0));
export const shopsFor = (def: AirportDef) => SHOPS.filter(s => s.slot < def.slots.shopsPerRow);
export const upCost = (u: UpgradeDef, level: number, def: AirportDef) => Math.max(5, Math.round(u.base * Math.pow(u.g, level) * def.costMul / 5) * 5);
export const incPct = (u: UpgradeDef) => u.inc ?? (u.st ? .04 : 0);

export const DAY_LEN = 120;
export const OFFLINE_CAP_HOURS = 12;
export const SAVE_VERSION = 2;
export const SAVE_KEY = 'cozy-terminal-save';
