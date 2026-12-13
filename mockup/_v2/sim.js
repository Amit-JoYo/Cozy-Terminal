'use strict';
/* ===== world (not saved) ===== */
let pax = [], desks = [], kiosks = [], lanes = [], shops = [], gates = [], vehicles = [], floaters = [], feedLog = [];
const bays = BAY_Y.map(y => ({y, veh:null}));
const arrival = {state:'away', t:20, off:300, n:0, emit:0, party:null};
let vehT = 1, rateAcc = 0, rateT = 0, pid = 0, partyId = 0, feedDirty = true;
const PCOLS = ['#E07A5F','#3D405B','#81B29A','#E9A23B','#6A4C93','#1982C4','#7BA428','#D1495B','#4D908E'];
const LIVERY = ['#1F7A8C', '#F2A541', '#C8472F', '#6A4C93'];

const mkServer = (kind, x, y, o) => Object.assign({kind, x, y, q:[], cur:null, t:0, dur:1, dir:0}, o || {});
const qload = s => s.q.length + (s.cur ? 1 : 0);
const getCheckins = () => desks.concat(kiosks);
const slot = (s, i, p) => s.dir ? {x:s.x + p.j, y:s.y + s.dir * (14 + Math.min(i, 5) * 16)}
                                : {x:s.x - 28 - Math.min(i, 8) * 16, y:s.y + p.j * .6};
const spot = s => s.dir ? {x:s.x, y:s.y + s.dir * 4} : {x:s.x - 4, y:s.y};
const gatePx = g => PLANE_X + g.off;
const hallSlot = (g, i) => ({x:868 - Math.min(Math.floor(i / 4), 7) * 14, y:g.dy + [-42, -26, 26, 42][i % 4]});
const gqSlot = (g, i) => ({x:884 - i * 14, y:g.dy});
const seatX = seat => 330 + Math.floor(seat / 4) * 70;
const seatY = seat => 90 + [-50, -26, 26, 50][seat % 4];

function floater(x, y, txt, col){ if (!S.settings.reduced) floaters.push({x, y, txt, col, life:1.3}); }
function toast(msg){
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove();
  box.appendChild(d); setTimeout(() => d.remove(), 3900);
}
function feed(msg){ feedLog.unshift({d:S.day, t:Math.floor(S.dayT), msg}); feedLog.length = Math.min(feedLog.length, 8); feedDirty = true; }

function syncStations(){
  while (desks.length < nDesks()) desks.push(mkServer('desk', DESK_X, DESK_Y[desks.length]));
  while (kiosks.length < nKiosks()) kiosks.push(mkServer('kiosk', DESK_X, KIOSK_Y[kiosks.length]));
  while (lanes.length < nLanes()) lanes.push(mkServer('sec', LANE_X, LANE_Y[lanes.length]));
  for (const d of SHOPS) if (L(d.id) > 0 && !shops.some(s => s.id === d.id))
    shops.push(mkServer('shop', d.x, d.y, {id:d.id, def:d, dir:d.dir, svcT:d.svc, spend:d.spend, visit:d.visit}));
  while (gates.length < nGates()){
    const i = gates.length;
    gates.push({i, name:'B' + (i + 1), cy:GATE_CY[i], dy:GATE_DY[i], hall:[], gq:[], cab:[], state:'away', t:3 + i * 6,
      off:300, called:0, seated:0, cap:12, order:[], call:0, scanning:null, scan:0});
  }
}

/* ===== passengers & routing ===== */
const newParty = size => ({id:partyId++, size, col:PCOLS[ri(0, PCOLS.length - 1)], chk:null, sec:null});
const newPax = (x, y, party, transfer) => ({id:pid++, x, y, party, transfer:!!transfer, st:'walk', route:[], done:null,
  qt:0, age:0, srv:null, gate:null, noPat:false, j:rnd(-5, 5), ph:rnd(0, 6), col:party.col, seat:0});
function pick(list){
  if (L('marshal')) return list.reduce((a, b) => qload(a) <= qload(b) ? a : b);
  return list[ri(0, list.length - 1)];
}
function enqueue(p, s, noPat){ s.q.push(p); p.srv = s; p.qt = 0; p.st = 'q'; p.noPat = !!noPat; }
function joinChk(p){
  const list = getCheckins();
  if (!p.party.chk || !list.includes(p.party.chk)) p.party.chk = pick(list);
  enqueue(p, p.party.chk);
}
function joinSec(p){
  if (!p.party.sec || !lanes.includes(p.party.sec)) p.party.sec = pick(lanes);
  enqueue(p, p.party.sec);
}
function afterSecurity(p){
  const cand = shops.filter(s => s.q.length < 5 && Math.random() < s.visit * (p.transfer ? 1.5 : 1));
  if (cand.length) enqueue(p, cand[ri(0, cand.length - 1)], true);
  else toHall(p);
}
function shopDone(p, s){
  const sp = s.spend * rnd(.8, 1.25);
  S.coins += sp; S.lifeCoins += sp; S.today.coins += sp; rateAcc += sp; S.sat = clamp(S.sat + 1.2, 0, 100);
  floater(s.x, s.y + s.dir * 34, '+' + Math.round(sp), '#6a4c93');
  toHall(p);
}
function toHall(p){
  const g = gates.reduce((a, b) => a.hall.length + a.gq.length <= b.hall.length + b.gq.length ? a : b);
  p.gate = g; g.hall.push(p); p.st = 'hall';
}
function leave(p){
  p.st = 'walk'; p.noPat = true; p.leaving = true;
  p.route = [{x:DOOR.x + 16, y:DOOR.y}, {x:110, y:DOOR.y + rnd(-10, 10)}, {x:28, y:DOOR.y + rnd(-30, 30)}];
  p.done = q => { q.dead = true; };
}

/* ===== curb vehicles ===== */
const VT = {
  car: {w:24, h:44, min:1, max:3, cols:['#c8472f', '#3d405b', '#2f6f8f', '#6b8e5a', '#8c8c8c', '#a0522d'], label:'A car'},
  taxi:{w:24, h:44, min:1, max:2, cols:['#f2c230'], label:'A taxi'},
  van: {w:28, h:60, min:3, max:6, cols:['#f4f4f0'], label:'A shuttle van'},
  bus: {w:32, h:96, min:7, max:12, cols:['#1F7A8C'], label:'An airport bus'}
};
function spawnVehicle(){
  const free = bays.filter(b => !b.veh);
  if (!free.length || pax.length > 80) return false;
  const r = Math.random();
  const type = r < .4 ? 'car' : r < .62 ? 'taxi' : (r < .85 || !L('bus')) ? 'van' : 'bus';
  const t = VT[type], bay = free[ri(0, free.length - 1)], n = ri(t.min, t.max);
  const v = {type, w:t.w, h:t.h, col:t.cols[ri(0, t.cols.length - 1)], x:40, y:-100, bay, state:'in', n, k:0, tu:0, party:newParty(n)};
  bay.veh = v; vehicles.push(v);
  return true;
}
function stepVehicles(dt){
  for (const v of vehicles){
    if (v.state === 'in'){
      v.y += 130 * dt; v.x = 40 + 48 * clamp((v.y - (v.bay.y - 120)) / 70, 0, 1);
      if (v.y >= v.bay.y){ v.y = v.bay.y; v.x = 88; v.state = 'unload'; v.k = v.n; v.tu = .4;
        feed(`${VT[v.type].label} dropped off ${v.n} passenger${v.n > 1 ? 's' : ''}`); }
    } else if (v.state === 'unload'){
      v.tu -= dt;
      if (v.k > 0 && v.tu <= 0){
        const p = newPax(v.x + v.w / 2 + 5, v.y + rnd(-v.h * .3, v.h * .3), v.party, false);
        p.route = [{x:DOOR.x + 16, y:DOOR.y}]; p.done = joinChk; pax.push(p); v.k--; v.tu = .32;
      }
      if (v.k === 0 && v.tu < -.9){ v.state = 'out'; v.bay.veh = null; }
    } else {
      v.y += 130 * dt; v.x = 88 - 48 * clamp((v.y - v.bay.y) / 70, 0, 1);
      if (v.y > H + 120) v.dead = true;
    }
  }
  vehicles = vehicles.filter(v => !v.dead);
}

/* ===== service stations ===== */
function runServers(list, svc, next, dt){
  for (const s of list){
    if (s.cur){
      s.t -= dt;
      if (s.t <= 0){ const p = s.cur; s.cur = null; next(p, s); }
    } else if (s.q.length){
      const p = s.q[0], sl = slot(s, 0, p);
      if (Math.hypot(p.x - sl.x, p.y - sl.y) < 5){ s.q.shift(); s.cur = p; p.st = 'svc'; s.dur = s.t = svc(s) * rnd(.85, 1.15); }
    }
  }
}
const svcCheck = s => s.kind === 'kiosk' ? checkT() * .55 : checkT();

/* ===== gates, boarding, cabin ===== */
function makeOrder(cap){
  const a = [...Array(cap).keys()];
  for (let i = a.length - 1; i > 0; i--){ const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  if (L('zones')) a.sort((x, y) => Math.floor(y / 4) - Math.floor(x / 4));
  return a;
}
function pay(p, g){
  const q = clamp(1 - Math.max(0, p.age - 70) / 200, .5, 1);
  const fare = 10 * fareMul() * q * (p.transfer ? 1.15 : 1);
  S.coins += fare; S.lifeCoins += fare; S.today.coins += fare; rateAcc += fare;
  S.today.pax++; S.today.wait += p.age; S.lifePax++;
  S.sat = clamp(S.sat + (100 * q - S.sat) * .04, 0, 100);
  floater(gatePx(g) - 13, g.dy - 12, '+' + Math.round(fare), '#9a5b00');
  if (1 + Math.floor(S.lifePax / 80) > 1 + Math.floor((S.lifePax - 1) / 80)){
    toast(`Terminal level ${lvl()}!` + (lvl() === 3 || lvl() === 4 ? ' New builds unlocked.' : '')); if (window.renderUpgrades) renderUpgrades();
  }
}
function cabinStep(g, dt){
  let ahead = null;
  for (const c of g.cab){
    c.age += dt;
    if (c.cs === 'aisle'){
      const tx = seatX(c.seat), maxX = ahead ? ahead.cx - 15 : 1e9, nx = Math.min(tx, c.cx + 60 * dt, maxX);
      if (nx > c.cx) c.cx = nx;
      if (c.cx >= tx - .5){ c.cs = 'stow'; c.ts = .9; }
      ahead = c;
    } else if (c.cs === 'stow'){
      c.ts -= dt; if (c.ts <= 0) c.cs = 'seatin';
      ahead = c;
    } else if (c.cs === 'seatin'){
      const ty = seatY(c.seat), d = ty - c.cy, stp = 55 * dt;
      if (Math.abs(d) <= stp){ c.cy = ty; c.cs = 'seated'; g.seated++; pay(c, g); }
      else c.cy += Math.sign(d) * stp;
    }
  }
}
function runGates(dt){
  for (const g of gates){
    g.t -= dt;
    if (g.state === 'away'){ if (g.t <= 0){ g.state = 'arriving'; g.t = 2.6; } }
    else if (g.state === 'arriving'){
      g.off = 300 * Math.pow(clamp(g.t / 2.6, 0, 1), 1.6);
      if (g.t <= 0){ Object.assign(g, {state:'boarding', t:16, called:0, seated:0, cap:planeRows() * 4, call:0, off:0, cab:[], scanning:null});
        g.order = makeOrder(g.cap); }
    } else if (g.state === 'boarding'){
      g.call -= dt;
      if (g.t > 0 && g.called < g.cap && g.hall.length && g.gq.length < 4 && g.call <= 0){
        const p = g.hall.shift(); p.st = 'gq'; p.seat = g.order[g.called++]; g.gq.push(p); g.call = .35;
      }
      if (!g.scanning && g.gq.length){
        const p = g.gq[0], sl = gqSlot(g, 0);
        if (Math.hypot(p.x - sl.x, p.y - sl.y) < 5){ g.scanning = p; g.scan = agentT(); }
      }
      if (g.scanning){
        g.scan -= dt;
        if (g.scan <= 0){ const p = g.scanning; g.scanning = null; g.gq.shift(); p.st = 'bridge'; }
      }
      cabinStep(g, dt);
      const busy = g.gq.length || g.cab.some(c => c.cs !== 'seated') || pax.some(p => p.st === 'bridge' && p.gate === g);
      if ((g.t <= 0 || g.seated >= g.cap) && !busy){ g.state = 'departing'; g.t = 2.8; }
    } else if (g.state === 'departing'){
      g.off = 300 * Math.pow(clamp(1 - g.t / 2.8, 0, 1), 1.6);
      if (g.t <= 0){ g.state = 'away'; g.t = gateWait(); g.cab = []; g.off = 300; }
    }
  }
}

/* ===== connecting flights (Transfer Hub) ===== */
function runArrival(dt){
  if (!L('transfer')) return;
  const a = arrival; a.t -= dt;
  if (a.state === 'away'){ if (a.t <= 0){ a.state = 'arriving'; a.t = 2.6; } }
  else if (a.state === 'arriving'){
    a.off = 300 * Math.pow(clamp(a.t / 2.6, 0, 1), 1.6);
    if (a.t <= 0){ a.state = 'deplane'; a.n = ri(5, 9); a.emit = .3; a.off = 0; a.party = newParty(a.n);
      feed(`Connecting flight landed: ${a.n} transfer passengers`); toast(`Connecting flight landed with ${a.n} passengers`); }
  } else if (a.state === 'deplane'){
    a.emit -= dt;
    if (a.n > 0 && a.emit <= 0){
      const p = newPax(904, ARR.dy + rnd(-4, 4), a.party, true); p.route = [{x:872, y:ARR.dy}]; p.done = afterSecurity; pax.push(p);
      a.n--; a.emit = .45;
    }
    if (a.n === 0 && a.emit < -1.2){ a.state = 'departing'; a.t = 2.8; }
  } else if (a.state === 'departing'){
    a.off = 300 * Math.pow(clamp(1 - a.t / 2.8, 0, 1), 1.6);
    if (a.t <= 0){ a.state = 'away'; a.t = 45 * rnd(.9, 1.1); a.off = 300; }
  }
}

/* ===== days & main step ===== */
function missed(p){
  S.today.missed++; S.sat = clamp(S.sat - S.sat * .08, 0, 100); floater(p.x, p.y - 10, '!', '#C8472F');
}
function endDay(){
  const t = S.today;
  S.reports.unshift({day:S.day, pax:t.pax, coins:Math.round(t.coins), wait:t.pax ? t.wait / t.pax : 0, missed:t.missed});
  S.reports = S.reports.slice(0, 30);
  toast(`Day ${S.day} complete: ${t.pax} passengers, ${fmt(t.coins)} coins.`);
  S.day++; S.dayT = 0; S.today = {pax:0, coins:0, wait:0, missed:0};
  if (window.renderReports) renderReports();
  save();
}
function step(dt){
  syncStations();
  S.dayT += dt;
  vehT -= dt;
  if (vehT <= 0) vehT = spawnVehicle() ? 8 / (1 + .1 * (S.day - 1)) * rnd(.7, 1.3) : 1;
  stepVehicles(dt);
  runServers(getCheckins(), svcCheck, joinSec, dt);
  runServers(lanes, scanT, afterSecurity, dt);
  runServers(shops, s => s.svcT, shopDone, dt);
  runGates(dt);
  runArrival(dt);

  for (const p of pax){
    p.age += dt;
    let tg = null;
    if (p.st === 'walk'){
      tg = p.route[0];
      if (!tg){ if (p.done) p.done(p); else p.dead = true; continue; }
    } else if (p.st === 'q'){
      const s = p.srv, i = s.q.indexOf(p); tg = slot(s, i, p); p.qt += dt;
      if (!p.noPat && p.qt > patience()){ s.q.splice(i, 1); missed(p); leave(p); continue; }
    } else if (p.st === 'svc') tg = spot(p.srv);
    else if (p.st === 'hall') tg = hallSlot(p.gate, p.gate.hall.indexOf(p));
    else if (p.st === 'gq') tg = gqSlot(p.gate, p.gate.gq.indexOf(p));
    else if (p.st === 'bridge') tg = {x:gatePx(p.gate) - 13, y:p.gate.dy};
    if (!tg) continue;
    const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy), sp = (p.leaving ? 95 : 75) * dt;
    if (d <= sp){
      p.x = tg.x; p.y = tg.y;
      if (p.st === 'walk') p.route.shift();
      else if (p.st === 'bridge'){ p.dead = true; Object.assign(p, {cs:'aisle', cx:250, cy:90}); p.gate.cab.push(p); }
    } else { p.x += dx / d * sp; p.y += dy / d * sp; }
  }
  pax = pax.filter(p => !p.dead);
  for (const f of floaters){ f.life -= dt; f.y -= 16 * dt; }
  floaters = floaters.filter(f => f.life > 0);
  rateT += dt;
  if (rateT >= 1){ S.rate = S.rate * .95 + rateAcc * 60 * .05; rateAcc = 0; rateT = 0; }
  if (S.dayT >= DAY_LEN) endDay();
}
function resetWorld(){
  pax = []; desks = []; kiosks = []; lanes = []; shops = []; gates = []; vehicles = []; floaters = []; feedLog = [];
  bays.forEach(b => b.veh = null); arrival.state = 'away'; arrival.t = 20; arrival.off = 300; vehT = 1; feedDirty = true;
  syncStations();
}
