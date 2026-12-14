import type { Pt } from '../sim/layout';
import { standC, hallSlot } from '../sim/planes';
import { upCost, upgradeById } from '../sim/config';
import { t } from '../i18n';
import { PERKS } from '../sim/perks';
import type { GameStore } from './store';

export type ViewName = 'landside' | 'terminal' | 'gates' | 'runway' | 'all';
export interface Hint {
  id: string; text: string;
  anchor: Pt | null;              // world position the bubble points at; null = a screen banner
  view?: ViewName;                // camera jump when the hint first appears (guided tour only)
  dur: number;                    // seconds before it fades; 0 = stays until `done`
  done?: (s: GameStore) => boolean;
  action?: 'world' | 'goals' | 'settings';
}

const upsBought = (s: GameStore) => Object.values(s.world.ap.up).reduce((a, b) => a + b, 0);
const canBuy = (s: GameStore, id: string) => s.save.coins >= upCost(upgradeById(id), s.upLevel(id), s.def);

/** Picks the single most useful hint for the current moment, or null. Hints are shown once per save (see SaveData.hints). */
export function pickHint(s: GameStore): Hint | null {
  const seen = s.save.hints, w = s.world, l = w.lay, has = (id: string) => seen.includes(id);
  const first = w.def.idx === 0, g0 = w.gates[0] ?? null;
  const ev = w.event;
  if (ev && !has(ev.kind)) {
    if (ev.kind === 'storm') return { id: 'storm', anchor: { x: l.tw.rx, y: 330 }, dur: 8, text: t('A storm closed the runway. Planes wait until it passes, and passengers pile up at the gates.') };
    if (ev.kind === 'rush') return { id: 'rush', anchor: { x: l.road.curb + 40, y: l.bays[1] }, dur: 8, text: t('Rush hour! Extra cars, vans and buses are arriving. Lines will grow for a while.') };
    const srv = [...w.chk.srv, ...w.sec.srv].find(x => x.down > 0);
    if (srv) return { id: 'strike', anchor: { x: srv.x, y: srv.y }, dur: 8, text: t('Staff break: this desk or lane is closed for a short time.') };
  }
  if (first && g0 && !has('buy')) { // guided tour of the first airport
    if (!has('controls')) return { id: 'controls', anchor: null, dur: 6, text: t('Drag to look around, pinch or scroll to zoom. The buttons at the top jump between areas.') };
    if (!has('arrive')) return { id: 'arrive', anchor: { x: l.road.curb + 36, y: l.bays[1] }, view: 'landside', dur: 7, text: t('Passengers arrive at the curb by car, taxi, van or bus. Groups travel together.') };
    if (!has('checkin')) return { id: 'checkin', anchor: { x: l.desks[0].x, y: l.desks[0].y }, view: 'terminal', dur: 8, text: t('Check-in: everyone joins one shared line and the next free desk or kiosk takes them.') };
    if (!has('security')) return { id: 'security', anchor: { x: l.lanes[0].x + 50, y: l.lanes[0].y }, dur: 8, text: t('Security works the same way: one shared line feeds every lane. Each station pays a fee per passenger.') };
    if (!has('gate')) return { id: 'gate', anchor: standC(l, g0), view: 'gates', dur: 9, text: t('Planes park nose-in at the gate. Tap a stand to watch that flight board.') };
    if (canBuy(s, 'desk') || upsBought(s) > 0) return { id: 'buy', anchor: { x: l.desks[1].x + 22, y: l.desks[1].y }, view: 'terminal', dur: 0, done: x => upsBought(x) > 0,
      text: t('You can afford an upgrade! Tap a dashed box to build it, or open Build for the full list.') };
  }
  const cq = w.chk.q.length + w.kiosks.reduce((a, k) => a + k.q.length, 0);
  if (!has('secLong') && w.sec.q.length >= 10) return { id: 'secLong', anchor: { x: l.secHead.x - 30, y: l.secHead.y + 60 }, dur: 9, text: t('The security line is getting long. Open another lane in Build > Security.') };
  if (!has('chkLong') && cq >= 10) return { id: 'chkLong', anchor: { x: l.chkHead.x - 30, y: l.chkHead.y + 60 }, dur: 9, text: t('The check-in line is long. Add a desk or a self-service kiosk.') };
  const full = w.gates.find(g => g.hall.length >= 16);
  if (!has('hallFull') && full) return { id: 'hallFull', anchor: hallSlot(l, full, 5), dur: 9, text: t('Passengers are piling up at the gates. Open another gate or buy a larger aircraft.') };
  const slot = l.shops[0];
  if (!has('shops') && w.shops.length === 0 && s.save.coins >= 500 && w.ap.pax >= 10) return { id: 'shops', anchor: { x: slot.x, y: slot.fy + (slot.top ? 8 : -8) }, dur: 0, done: x => x.world.shops.length > 0,
    text: t('Shops pay extra on top of the fees. About 45% of passengers stop to shop.') };
  if (!has('priority') && !w.pri && w.level >= 2 && canBuy(s, 'priority')) return { id: 'priority', anchor: { x: l.priLane.x + 52, y: l.priLane.y }, dur: 9, text: t('Priority Lane: about 15% of passengers use a fast lane that pays a premium fee.') };
  const ts = l.stands.find(x => x.transfer)!;
  if (!has('transfer') && !w.arrival && w.level >= 3 && canBuy(s, 'transfer')) return { id: 'transfer', anchor: standC(l, ts), dur: 9, text: t('Transfer Hub: connecting flights bring passengers who shop more, but still go through security.') };
  const quiet = cq < 2 && w.sec.q.length < 2 && w.gates.every(g => g.hall.length < 4);
  if (!has('arrivals') && quiet && w.ap.pax >= 40 && canBuy(s, 'taxiRate')) return { id: 'arrivals', anchor: { x: l.road.curb + 40, y: l.bays[2] }, dur: 10, text: t('Lines are short, so passengers are the limit. Open Build > Arrivals for more taxis, minibuses, buses and trains.') };
  if (!has('goals') && w.level >= 2) return { id: 'goals', anchor: null, dur: 14, action: 'goals', text: t('New: daily challenges and airport trials pay diamonds. Spend them on special upgrades in Goals.') };
  if (!has('spend') && s.save.gems >= Math.min(...PERKS.filter(p => p.kind === 'perk').map(p => p.base))) return { id: 'spend', anchor: null, dur: 12, action: 'goals', text: t('You have enough diamonds for a special upgrade! Open the Goals tab, then Diamond shop.') };
  if (!has('backup') && !s.save.backupAt && s.save.lifePax >= 300) return { id: 'backup', anchor: null, dur: 14, action: 'settings', text: t('Tip: make a backup of your game in Settings. Saves live in this browser only, so a backup protects your progress.') };
  if (!has('world') && s.hasAffordableAirport()) return { id: 'world', anchor: null, dur: 12, action: 'world', text: t('A new airport is for sale! Open the World map to buy it and grow your network.') };
  if (!has('decor') && w.level >= 3 && !s.upLevel('plants') && canBuy(s, 'plants')) { const sp = l.decor.find(x => x.id === 'plants')!; return { id: 'decor', anchor: { x: sp.x, y: sp.y }, view: 'terminal', dur: 10, text: t('Decor: plants, fountains and statues keep passengers calm and happy (they wait longer) and add income. Build > Decor.') }; }
  if (!has('bagdrop') && !w.bag && w.level >= 3 && canBuy(s, 'bag')) return { id: 'bagdrop', anchor: { x: l.bags[0].x, y: l.bags[0].y }, view: 'terminal', dur: 10, text: t('Baggage drop: about half of the passengers check a bag after check-in. Build counters in Build > Check-in; each bag pays a fee.') };
  return null;
}
