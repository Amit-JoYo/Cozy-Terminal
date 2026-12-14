import { it } from 'vitest';
import { AIRPORTS, airportById } from '../src/sim/config';
import { termLevel } from '../src/sim/stats';
import { GameStore } from '../src/state/store';

/**
 * Balance bot, skipped unless BOT=1. It plays the whole game the way a patient player would: the Airport Manager's
 * purchases every 3 s, saving for the next airport (at most 40% of income spent while saving), and writes the unlock
 * timeline plus any stall (an active airport that stops earning) to the file in BOT_OUT.
 *   PowerShell: $env:BOT='1'; $env:BOT_HOURS='10'; $env:BOT_OUT='bot.txt'; npx vitest run tests/progression-bot.test.ts
 */
declare const require: (m: string) => { writeFileSync: (p: string, s: string) => void };
const env = (globalThis as unknown as { process: { env: Record<string, string> } }).process.env;
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };

it.runIf(env.BOT)('progression bot', () => {
  const g = new GameStore(mem()); g.dismissAway();
  const hours = Number(env.BOT_HOURS ?? 8);
  let t = 0, ctl = 0, spent = 0, earn0 = 0, since = 0, zeroFor = 0; const log: string[] = [];
  const stamp = () => `${Math.floor(t / 3600)}h${String(Math.floor(t / 60) % 60).padStart(2, '0')}`;
  const target = () => AIRPORTS.filter(a => !g.save.airports[a.id].unlocked).sort((a, b) => a.unlockCost - b.unlockCost)[0];
  const lvl = (id: string) => termLevel(g.save.airports[id].pax, airportById(id));
  while (t < hours * 3600) {
    g.tick(.1); t += .1; ctl += .1;
    if (ctl >= 3) {
      ctl = 0; const tg = target();
      let want = AIRPORTS.filter(a => g.save.airports[a.id].unlocked).sort((a, b) => b.unlockCost - a.unlockCost)[0].id;
      if (tg?.requires && lvl(tg.requires.airport) < tg.requires.level) want = tg.requires.airport;
      if (want !== g.save.active) { g.switchAirport(want); since = t; }
      if (tg && g.unlockAirport(tg.id)) { spent = 0; earn0 = g.save.lifeCoins; since = t; log.push(`${stamp()}  UNLOCK ${tg.id}`); }
      const saving = tg && (!tg.requires || lvl(tg.requires.airport) >= tg.requires.level);
      if (!saving) { g.autoManage(); spent = 0; earn0 = g.save.lifeCoins; }
      else if (spent < .4 * (g.save.lifeCoins - earn0)) { const c0 = g.save.coins; g.autoManage(); spent += Math.max(0, c0 - g.save.coins); }
      zeroFor = g.save.airports[g.save.active].rate < 1 && t - since > 300 ? zeroFor + 3 : 0;
      if (zeroFor === 60) log.push(`STALL ${stamp()} on ${g.save.active}`);
    }
    if (Math.round(t * 10) % 36000 === 0) log.push(`${stamp()}  active ${g.save.active} rate/min ${Math.round(g.save.airports[g.save.active].rate)}`);
  }
  require('node:fs').writeFileSync(env.BOT_OUT, log.join('\n'));
}, 1800000);
