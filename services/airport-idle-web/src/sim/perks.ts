/** Diamond shop: permanent perks (levels) and consumables. Diamonds are earned only by completing challenges. */
export interface PerkDef { id: string; name: string; desc: string; icon: string; base: number; g: number; max: number; kind: 'perk' | 'consumable' }

export const PERKS: PerkDef[] = [
  { id: 'passport', name: 'Golden Passport', desc: '+10% income at every station of every airport', icon: 'star', base: 8, g: 1.5, max: 10, kind: 'perk' },
  { id: 'vip', name: 'VIP Shopping', desc: '+15% shop spending per level', icon: 'bag', base: 8, g: 1.5, max: 5, kind: 'perk' },
  { id: 'express', name: 'Express Pass', desc: '+5% of passengers use the Priority Lane (needs the lane)', icon: 'shield', base: 10, g: 1.6, max: 4, kind: 'perk' },
  { id: 'calm', name: 'Calming Music', desc: '+20% patience in every line', icon: 'bot', base: 10, g: 1.6, max: 3, kind: 'perk' },
  { id: 'lucky', name: 'Lucky Charm', desc: '+3% chance that a fare pays five times as much', icon: 'star', base: 12, g: 1.5, max: 5, kind: 'perk' },
  { id: 'night', name: 'Night Shift', desc: 'Offline earnings +25% and 3 more hours of offline time', icon: 'clock', base: 12, g: 1.7, max: 4, kind: 'perk' },
  { id: 'headstart', name: 'Seed Capital', desc: 'New airports open with 3 extra terminal levels per level', icon: 'globe', base: 15, g: 2, max: 3, kind: 'perk' },
  { id: 'turbo', name: 'Turbo Clock', desc: 'Unlocks 8x game speed', icon: 'bolt', base: 25, g: 1, max: 1, kind: 'perk' },
  { id: 'manager', name: 'Airport Manager', desc: 'Automatically buys the upgrade that fixes your biggest bottleneck', icon: 'bot', base: 40, g: 1, max: 1, kind: 'perk' },
  { id: 'warp', name: 'Time Warp', desc: 'Instantly collect 30 minutes of income from all your airports', icon: 'clock', base: 6, g: 1, max: 0, kind: 'consumable' },
  { id: 'double', name: 'Double Income', desc: 'Twice the income for one hour of play', icon: 'bolt', base: 8, g: 1, max: 0, kind: 'consumable' },
];
export const perkById = (id: string) => PERKS.find(p => p.id === id)!;
export const perkCost = (p: PerkDef, level: number) => Math.round(p.base * Math.pow(p.g, level));
export const BOOST_SECONDS = 3600, WARP_MINUTES = 30;
export const SPEEDS = (perks: Record<string, number>) => perks.turbo ? [1, 2, 4, 8] : [1, 2, 4];
