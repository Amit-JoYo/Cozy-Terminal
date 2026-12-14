import { AIRPORTS, AirportDef, Tab, airportById, maxLevel, upCost, upgradeById, upgradesFor } from '../sim/config';
import { setLang, t } from '../i18n';
import { World, Hooks } from '../sim/world';
import { termLevel } from '../sim/stats';
import type { SaveData, Settings } from '../sim/types';
import { AirportAudio } from '../game/audio';
import { ACHIEVEMENTS } from './achievements';
import { Hint, ViewName, pickHint } from './hints';
import { freshSave, loadSave, offlineEarnings, parseSave, persist } from './save';
import { DAILY_COUNT, TRIALS, bonusGems, dailyProgress, dateKey, describe, generateDaily, prevDate, trialProgress } from './challenges';
import { BOOST_SECONDS, WARP_MINUTES, perkById, perkCost } from '../sim/perks';

export interface Toast { id: number; msg: string }
export interface Away { coins: number; secs: number }
export type PanelName = 'status' | 'build' | 'goals' | 'stats' | 'settings';

/** Owns the save, the live airport simulation and everything the UI needs. React reads it through useStore(). */
export class GameStore {
  save: SaveData; world!: World; paused = false; speed = 1; ver = 0; cabSel = 0;
  hint: Hint | null = null; viewRequest: ViewName | null = null; private hintSince = 0;
  panel: PanelName = 'status'; buildTab: Tab = 'Check-in'; sheetOpen = false; worldOpen = false;
  toasts: Toast[] = []; away: Away | null = null; audio = new AirportAudio();
  clock: () => number = Date.now; goalsTab: 'daily' | 'trials' | 'shop' = 'daily'; private mgrT = 0; private notified = new Set<string>();
  private listeners = new Set<() => void>(); private acc = 0; private pubT = 0; private autoT = 0; private toastId = 0; private lastT = performance.now();

  constructor(private storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.save = this.storage ? loadSave(this.storage) : freshSave();
    setLang(this.save.settings.lang); this.audio.setVolumes(this.settings.music, this.settings.sfx, this.settings.muted); this.applyOffline(Date.now(), true);
    this.buildWorld(); this.rollDaily();
  }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  getVersion = () => this.ver;
  publish() { this.ver++; this.listeners.forEach(l => l()); }

  get def(): AirportDef { return this.world.def; }
  get settings(): Settings { return this.save.settings; }
  private hooks: Hooks = {
    earn: n => { this.save.coins += n; this.save.lifeCoins += n; this.track('coins', n); },
    track: (m, n) => this.track(m, n),
    served: () => { this.save.lifePax++; },
    toast: m => this.toast(m),
    sfx: n => this.audio.play(n),
    dayEnd: r => { if (r.missed === 0 && r.pax >= 20) this.track('cleanDay'); this.toast(t('{name} day {day} complete: {pax} passengers, {coins} coins', { name: t(this.def.name), day: r.day, pax: r.pax, coins: Math.round(r.coins).toLocaleString('en-US') })); this.persist(); },
  };
  private buildWorld() {
    this.world = new World(airportById(this.save.active), this.save.airports[this.save.active], this.hooks, undefined, this.save.perks);
    this.cabSel = 0;
  }
  toast(msg: string) {
    const tt = { id: this.toastId++, msg }; this.toasts = [...this.toasts.slice(-2), tt]; this.publish();
    setTimeout(() => { this.toasts = this.toasts.filter(x => x !== tt); this.publish(); }, 4200);
  }

  /** Coins for the time the game was closed: every airport earns its last coins/min, as if you were playing. */
  private applyOffline(now: number, startup: boolean) {
    if (!this.save.settings.offline) return;
    const o = offlineEarnings(this.save, now);
    if (o.secs < (startup ? 30 : 20) || o.coins < 1) return;
    this.save.coins += o.coins; this.save.lifeCoins += o.coins; this.away = { coins: o.coins, secs: o.secs };
  }
  onVisibility(hidden: boolean) {
    if (hidden) { this.persist(); return; }
    this.applyOffline(Date.now(), false); this.save.savedAt = Date.now(); this.publish();
  }
  dismissAway() { this.away = null; this.publish(); }

  /** Advance the game by real seconds; called every frame by the Phaser scene. Without an argument it measures the real time since the last call. */
  tick(real?: number) {
    const now = performance.now();
    if (real === undefined) real = (now - this.lastT) / 1000;
    this.lastT = now;
    const dt = Math.min(real, .1);
    this.audio.tick(performance.now() / 1000);
    if (!this.paused) {
      this.acc += dt * this.speed; this.world.boost = this.save.boostT > 0 ? 2 : 1; this.save.boostT = Math.max(0, this.save.boostT - dt);
      this.mgrT += dt; if (this.mgrT >= 3) { this.mgrT = 0; if (this.save.perks.manager && this.settings.manager) this.autoManage(); }
      let n = 0; while (this.acc >= .05 && n++ < 40) { this.world.step(.05); this.acc -= .05; }
      for (const a of AIRPORTS) { // unlocked airports you are not watching keep earning at their last rate
        const ap = this.save.airports[a.id];
        if (ap.unlocked && a.id !== this.save.active) { const c = ap.rate / 60 * dt * this.speed; ap.coins += c; this.save.coins += c; this.save.lifeCoins += c; this.addCounter('coins', c); this.addCounter('coins@' + a.id, c); }
      }
    }
    this.pubT += real; this.autoT += real;
    if (this.pubT >= .25) { this.pubT = 0; this.audio.setCrowd(this.world.pax.length); this.checkAchievements(); this.rollDaily(); this.checkChallenges(); this.updateHint(now); this.publish(); }
    if (this.save.settings.autosave > 0 && this.autoT >= this.save.settings.autosave) { this.autoT = 0; this.persist(); }
  }
  private checkAchievements() {
    for (const a of ACHIEVEMENTS) if (!this.save.achievements.includes(a.id) && a.test(this.save)) {
      this.save.achievements.push(a.id); this.save.coins += a.reward; this.save.lifeCoins += a.reward;
      this.toast(t('Achievement: {name} (+{n} coins)', { name: t(a.name), n: a.reward.toLocaleString('en-US') })); this.audio.play('levelup');
    }
  }
  /** Chooses the on-map hint, fades timed hints and records finished ones so they are shown only once. */
  private updateHint(now: number) {
    if (this.paused || this.away) return;
    const cur = this.hint, h = pickHint(this);
    if (cur && (cur.done?.(this) || (cur.dur > 0 && now - this.hintSince > cur.dur * 1000))) { this.finishHint(cur.id); this.hint = null; return; }
    if (h?.id === cur?.id) return;
    this.hint = h; this.hintSince = now; if (h?.view) this.viewRequest = h.view;
  }
  private finishHint(id: string) { if (!this.save.hints.includes(id)) this.save.hints.push(id); }
  dismissHint() { if (this.hint) { this.finishHint(this.hint.id); this.hint = null; this.publish(); } }
  hasAffordableAirport() { return AIRPORTS.some(a => { const s = this.airportStatus(a); return !s.unlocked && s.affordable; }); }
  persist() { if (this.storage) persist(this.save, this.storage); }

  /* ----- actions ----- */
  level(): number { return this.world.level; }
  upLevel(id: string): number { return this.world.ap.up[id] ?? 0; }
  upgradeState(id: string) {
    const u = upgradeById(id), l = this.upLevel(id), max = maxLevel(u, this.def), cost = upCost(u, l, this.def);
    const gateUp = upgradeById('gate'), need = u.req && !this.upLevel(u.req) ? upgradeById(u.req).name : u.id === 'customs' && this.upLevel('gate') < maxLevel(gateUp, this.def) ? gateUp.name : '', locked = (u.unlock ?? 0) > this.level() || !!need;
    return { u, l, max, cost, locked, need, maxed: l >= max, affordable: !locked && l < max && this.save.coins >= cost };
  }
  buy(id: string, silent = false): boolean {
    const s = this.upgradeState(id);
    if (s.locked || s.maxed || this.save.coins < s.cost) return false;
    this.save.coins -= s.cost; this.world.ap.up[id] = s.l + 1; this.world.sync();
    this.track('buys'); this.audio.play('buy');
    const msg = s.u.max === 1 ? t('{name} built', { name: t(s.u.name) }) : t('{name} is now level {n}', { name: t(s.u.name), n: s.l + 1 });
    this.toast(silent ? t('Manager: {text}', { text: msg }) : msg); this.persist(); this.publish();
    return true;
  }
  airportStatus(a: AirportDef) {
    const ap = this.save.airports[a.id];
    const req = a.requires, reqLevel = req ? termLevel(this.save.airports[req.airport].pax, airportById(req.airport)) : 99;
    const reqMet = !req || reqLevel >= req.level;
    return { ap, unlocked: ap.unlocked, reqMet, reqText: req ? t('{name} terminal level {n}', { name: t(airportById(req.airport).name), n: req.level }) : '', affordable: reqMet && this.save.coins >= a.unlockCost };
  }
  unlockAirport(id: string): boolean {
    const a = airportById(id), s = this.airportStatus(a);
    if (s.unlocked || !s.affordable) return false;
    this.save.coins -= a.unlockCost; s.ap.unlocked = true; s.ap.pax = Math.max(s.ap.pax, 3 * (this.save.perks.headstart ?? 0) * a.paxPerLevel); this.audio.play('levelup'); this.toast(t('{name} is open for business!', { name: t(a.name) }));
    this.switchAirport(id); return true;
  }
  switchAirport(id: string) {
    if (!this.save.airports[id]?.unlocked || id === this.save.active) return;
    this.save.active = id; this.buildWorld(); this.persist(); this.publish();
  }
  setSettings(p: Partial<Settings>) {
    Object.assign(this.save.settings, p); if (p.lang) { setLang(p.lang); this.hint = null; } this.audio.setVolumes(this.settings.music, this.settings.sfx, this.settings.muted); this.persist(); this.publish();
  }
  setPaused(v: boolean) { this.paused = v; this.publish(); }
  setPanel(p: PanelName, open = true) { this.panel = p; this.sheetOpen = open; this.publish(); }
  closeSheet() { this.sheetOpen = false; this.publish(); }
  openWorld(open = true) { this.worldOpen = open; this.publish(); }
  requestBuild(tab: string) { this.buildTab = tab as Tab; this.setPanel('build'); }
  setSpeed(n: number) { if (n === 8 && !this.save.perks.turbo) return; this.speed = n; this.paused = false; this.publish(); }
  selectGate(i: number) { this.cabSel = i; this.publish(); }
  exportText() { this.persist(); return JSON.stringify(this.save); }
  /** Remember that the player made a backup, so the reminder stops. */
  markBackup() { this.save.backupAt = Date.now(); this.persist(); this.publish(); }
  importText(text: string) { this.save = parseSave(text); setLang(this.save.settings.lang); this.buildWorld(); this.rollDaily(); this.persist(); this.publish(); }
  reset() { this.save = freshSave(); setLang(this.save.settings.lang); this.buildWorld(); this.rollDaily(); this.persist(); this.publish(); }

  /* ----- challenges, diamonds and perks ----- */
  private addCounter(key: string, n: number) { const c = this.save.counters; c[key] = (c[key] ?? 0) + n; }
  /** Counts something that happened (a passenger served, a flight sent off...) globally and for the airport being watched. */
  track(metric: string, n = 1) { this.addCounter(metric, n); this.addCounter(`${metric}@${this.save.active}`, n); }
  /** A new real-world day brings new daily challenges; a streak survives only if yesterday was fully completed. */
  rollDaily() {
    const today = dateKey(this.clock()), d = this.save.daily;
    if (d.date === today) return;
    const streak = d.lastFull === prevDate(today) ? d.streak : 0;
    this.save.daily = { date: today, items: generateDaily(this.save, today), bonusClaimed: false, streak, lastFull: d.lastFull };
  }
  private checkChallenges() {
    for (const it of this.save.daily.items) if (!it.claimed && !it.notified && dailyProgress(this.save, it) >= it.target) {
      it.notified = true; this.toast(t('Daily challenge done: {text}. Claim {n} diamonds in Goals.', { text: describe(it.metric, it.target), n: it.reward })); this.audio.play('levelup');
    }
    for (const tr of TRIALS) if (!this.save.trials.includes(tr.id) && !this.notified.has(tr.id) && this.save.airports[tr.airport].unlocked && trialProgress(this.save, tr) >= tr.target) {
      this.notified.add(tr.id); this.toast(t('Trial complete: {name}. Claim {n} diamonds in Goals.', { name: t(tr.name), n: tr.gems })); this.audio.play('levelup');
    }
  }
  addGems(n: number) { this.save.gems += n; this.save.lifeGems += n; }
  claimDaily(i: number): boolean {
    const it = this.save.daily.items[i]; if (!it || it.claimed || dailyProgress(this.save, it) < it.target) return false;
    it.claimed = true; this.addGems(it.reward); this.audio.play('coin'); this.persist(); this.publish(); return true;
  }
  dailyAllClaimed() { const d = this.save.daily; return d.items.length === DAILY_COUNT && d.items.every(i => i.claimed); }
  /** Reward for finishing all three dailies today; grows with consecutive days. */
  claimBonus(): boolean {
    const d = this.save.daily; if (d.bonusClaimed || !this.dailyAllClaimed()) return false;
    const streak = (d.lastFull === prevDate(d.date) ? d.streak : 0) + 1;
    d.bonusClaimed = true; d.streak = streak; d.lastFull = d.date; this.addGems(bonusGems(streak));
    this.toast(t('All daily challenges done! Streak {streak}: +{n} diamonds', { streak, n: bonusGems(streak) })); this.audio.play('levelup'); this.persist(); this.publish(); return true;
  }
  claimTrial(id: string): boolean {
    const tr = TRIALS.find(x => x.id === id); if (!tr || this.save.trials.includes(id) || trialProgress(this.save, tr) < tr.target) return false;
    this.save.trials.push(id); this.addGems(tr.gems); this.audio.play('levelup'); this.persist(); this.publish(); return true;
  }
  /** Number of rewards waiting to be claimed, shown as a dot on the Goals tab. */
  claimable(): number {
    const d = this.save.daily; let n = d.items.filter(i => !i.claimed && dailyProgress(this.save, i) >= i.target).length;
    if (this.dailyAllClaimed() && !d.bonusClaimed) n++;
    return n + TRIALS.filter(tr => !this.save.trials.includes(tr.id) && this.save.airports[tr.airport].unlocked && trialProgress(this.save, tr) >= tr.target).length;
  }
  perkState(id: string) {
    const p = perkById(id), l = this.save.perks[id] ?? 0, cost = perkCost(p, l), maxed = p.kind === 'perk' && l >= p.max;
    return { p, l, cost, maxed, affordable: !maxed && this.save.gems >= cost };
  }
  buyPerk(id: string): boolean {
    const s = this.perkState(id); if (s.p.kind !== 'perk' || !s.affordable) return false;
    this.save.gems -= s.cost; this.save.perks[id] = s.l + 1; this.world.sync(); this.audio.play('buy'); this.toast(t('{name} is now level {n}', { name: t(s.p.name), n: s.l + 1 })); this.persist(); this.publish(); return true;
  }
  /** Time Warp: 30 minutes of income from every unlocked airport, right now. */
  useWarp(): boolean {
    const s = this.perkState('warp'); let perMin = 0;
    for (const a of AIRPORTS) if (this.save.airports[a.id].unlocked) perMin += this.save.airports[a.id].rate;
    const coins = Math.floor(perMin * WARP_MINUTES); if (!s.affordable || coins < 1) return false;
    this.save.gems -= s.cost; this.save.coins += coins; this.save.lifeCoins += coins; this.addCounter('coins', coins);
    this.toast(t('Time Warp: +{n} coins', { n: coins.toLocaleString('en-US') })); this.audio.play('levelup'); this.persist(); this.publish(); return true;
  }
  useDouble(): boolean {
    const s = this.perkState('double'); if (!s.affordable) return false;
    this.save.gems -= s.cost; this.save.boostT += BOOST_SECONDS; this.toast(t('Double income for one hour!')); this.audio.play('levelup'); this.persist(); this.publish(); return true;
  }
  /** Airport Manager: spends coins on whatever relieves the longest line, and keeps a reserve for everything else. */
  autoManage(): string | null {
    const w = this.world, avg = (a: number, n: number) => a / Math.max(1, n);
    const hall = avg(w.gates.reduce((a, g) => a + g.hall.length, 0), w.gates.length);
    const chk = avg(w.chk.q.length + w.kiosks.reduce((a, k) => a + k.q.length, 0), w.chk.srv.length + w.kiosks.length), sec = avg(w.sec.q.length, w.sec.srv.length);
    const pick = (...ids: string[]) => { for (const id of ids) if (this.upgradeState(id).affordable) return id; return null; };
    let id: string | null = null;
    if (hall > 12) { const gs = this.upgradeState('gate'); if (!gs.maxed && !gs.affordable && !gs.locked) return null; id = pick('gate', 'rows', 'board', 'sched'); }
    if (!id && sec > 4) id = pick('lane', 'scan');
    if (!id && chk > 4) id = pick('desk', 'kiosk', 'speedc');
    if (!id) {
      const c = this.cheapest();
      if (c && this.save.coins > c.cost * 1.5) id = c.u.id;
    }
    if (id && this.buy(id, true)) return id;
    return null;
  }
  private cheapest() {
    return upgradesFor(this.def).map(u => this.upgradeState(u.id)).filter(s => s.affordable && !['gate', 'lane', 'desk'].includes(s.u.id)).sort((a, b) => a.cost - b.cost)[0] ?? null;
  }
}
