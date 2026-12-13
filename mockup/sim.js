'use strict';
/* ===== world (not saved) ===== */
let pax = [], gates = [], vehicles = [], floaters = [], feedLog = [], shops = [], kioskPools = [];
const bays = BAY_Y.map(y => ({y, veh:null}));
let vehT = 1, rateAcc = 0, rateT = 0, pid = 0, partyId = 0, feedDirty = true;
const PCOLS = ['#E07A5F','#3D405B','#81B29A','#E9A23B','#6A4C93','#1982C4','#7BA428','#D1495B','#4D908E'];

function floater(x, y, txt, col){ if (!S.settings.reduced) floaters.push({x, y, txt, col, life:1.3}); }
function toast(msg){
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove();
  box.appendChild(d); setTimeout(() => d.remove(), 3900);
}
function feed(msg){ feedLog.unshift({d:S.day, t:Math.floor(S.dayT), msg}); feedLog.length = Math.min(feedLog.length, 8); feedDirty = true; }

/* ===== queue pools: one line feeding N servers (real-airport "snake" lines) ===== */
const serp = (h, len, sp, rsp, max) => (i, p) => {
  i = Math.min(i, max - 1); const r = Math.floor(i / len), k = i % len;
  return {x:h.x - (r % 2 ? len - 1 - k : k) * sp, y:h.y + r * rsp + (p ? p.j * .25 : 0)};
};
const mkPool = o => Object.assign({q:[], srv:[], pat:true}, o);
const mkSrv = (x, y, spot, o) => Object.assign({x, y, spot, cur:null, inb:null, t:0, dur:1}, o || {});
const busy = pl => pl.srv.reduce((a, s) => a + (s.cur || s.inb ? 1 : 0), 0);
const load = pl => pl.q.length + busy(pl);
const estWait = pl => (load(pl) + 1) / Math.max(1, pl.srv.length) * pl.svc(pl.srv[0] || {});

const chkPool = mkPool({name:'chk', slot:serp(CHK_HEAD, 8, 16, 17, 120), svc:() => checkT(), next:p => joinSec(p)});
const secPool = mkPool({name:'sec', slot:serp(SEC_HEAD, 8, 15, 17, 240), svc:() => scanT(),
  next:(p, s) => walk(p, [{x:SEC_EXIT, y:s.y + 12 + p.j}], afterSecurity)});

function syncStations(){
  while (chkPool.srv.length < nDesks()){ const y = DESK_Y[chkPool.srv.length]; chkPool.srv.push(mkSrv(CHK_X, y, {x:CHK_X - 17, y})); }
  while (kioskPools.length < nKiosks()){
    const x = KIOSK_X[kioskPools.length];
    kioskPools.push(mkPool({name:'kiosk', slot:(i, p) => ({x:x + p.j * .4, y:KIOSK_Y + 34 + Math.min(i, 9) * 15}),
      svc:() => checkT() * .55, next:p => joinSec(p), srv:[mkSrv(x, KIOSK_Y, {x, y:KIOSK_Y + 18})]}));
  }
  while (secPool.srv.length < nLanes()){ const y = LANE_Y[secPool.srv.length]; secPool.srv.push(mkSrv(LANE_X, y, {x:LANE_X - 8, y:y + 12})); }
  for (const d of SHOPS) if (L(d.id) > 0 && !shops.some(s => s.def.id === d.id)){
    const fy = d.top ? 412 : 1088, dir = d.top ? 1 : -1;
    shops.push(mkPool({name:'shop', def:d, pat:false, slot:(i, p) => ({x:d.x + p.j * .5, y:fy + dir * (12 + Math.min(i, 7) * 15)}),
      svc:() => d.svc, next:shopDone, srv:[mkSrv(d.x, fy, {x:d.x, y:fy})]}));
  }
  if (window.syncGates) syncGates();
}
function poolStep(pl, dt){
  for (const s of pl.srv){
    if (s.cur){ s.t -= dt; if (s.t <= 0){ const p = s.cur; s.cur = null; pl.next(p, s); } }
    else if (s.inb){
      const p = s.inb;
      if (p.dead){ s.inb = null; continue; }
      if (dist(p, s.spot) < 4){ s.inb = null; s.cur = p; p.st = 'svc'; s.dur = s.t = pl.svc(s) * rnd(.85, 1.15); }
    } else if (pl.q.length){
      const p = pl.q[0];
      if (dist(p, pl.slot(0, p)) < 30){ pl.q.shift(); s.inb = p; p.st = 'toSvc'; p.srv = s; }
    }
  }
}

/* ===== passengers & routing ===== */
const newParty = size => ({id:partyId++, size, col:PCOLS[ri(0, PCOLS.length - 1)], chk:null});
const newPax = (x, y, party, transfer) => ({id:pid++, x, y, party, transfer:!!transfer, st:'walk', route:[], done:null,
  qt:0, age:0, srv:null, pool:null, gate:null, j:rnd(-5, 5), ph:rnd(0, 6), col:party.col, seat:0});
function walk(p, pts, done){ p.st = 'walk'; p.route = pts; p.done = done; }
function enqueue(p, pl){ pl.q.push(p); p.pool = pl; p.qt = 0; p.st = 'q'; }
const pierExit = p => p.x > PIER.x0 + 4 ? [{x:p.x, y:PC + p.j}, {x:PIER.x0 - 12, y:PC + p.j}] : [];
function joinChk(p){
  const opts = [chkPool].concat(kioskPools);
  if (!opts.includes(p.party.chk)) p.party.chk = opts.reduce((a, b) => estWait(a) <= estWait(b) ? a : b);
  enqueue(p, p.party.chk);
}
function joinSec(p){ enqueue(p, secPool); }
function afterSecurity(p){
  const cand = shops.filter(s => s.q.length < 6 && Math.random() < s.def.visit * (p.transfer ? 1.5 : 1));
  if (cand.length){ const s = cand[ri(0, cand.length - 1)]; walk(p, pierExit(p), q => enqueue(q, s)); }
  else toHall(p);
}
function shopDone(p){
  const s = p.pool, sp = s.def.spend * rnd(.8, 1.25);
  S.coins += sp; S.lifeCoins += sp; S.today.coins += sp; rateAcc += sp; S.sat = clamp(S.sat + 1.2, 0, 100);
  floater(s.def.x, s.srv[0].y + (s.def.top ? 30 : -30), '+' + Math.round(sp), '#6a4c93');
  toHall(p);
}
function toHall(p){
  const n = g => g.hall.length + g.gq.length + g.coming;
  const g = gates.reduce((a, b) => n(a) <= n(b) ? a : b);
  p.gate = g; g.coming++;
  const pts = p.x < PIER.x0 ? [{x:PIER.x0 + 10, y:PC + p.j}] : [];
  pts.push({x:g.gx + (g.top ? -40 : 40), y:PC + p.j});
  walk(p, pts, q => { g.coming--; g.hall.push(q); q.st = 'hall'; });
}
function leave(p){
  const dy = DOORS.reduce((a, b) => Math.abs(b - p.y) < Math.abs(a - p.y) ? b : a);
  p.noPat = true; p.leaving = true;
  walk(p, [{x:TERM.x0 + 20, y:dy}, {x:TERM.x0 - 20, y:dy}, {x:ROAD.curb, y:dy + rnd(-20, 20)}, {x:110, y:dy + rnd(-60, 60)}], q => { q.dead = true; });
}

/* ===== curb vehicles (drive down the landside road, stop at a bay) ===== */
const VT = {
  car: {w:24, h:44, min:1, max:3, cols:['#c8472f', '#3d405b', '#2f6f8f', '#6b8e5a', '#8c8c8c', '#a0522d'], label:'A car'},
  taxi:{w:24, h:44, min:1, max:2, cols:['#f2c230'], label:'A taxi'},
  van: {w:28, h:60, min:3, max:6, cols:['#f4f4f0'], label:'A shuttle van'},
  bus: {w:32, h:96, min:7, max:12, cols:['#1F7A8C'], label:'An airport bus'}
};
function spawnVehicle(){
  const free = bays.filter(b => !b.veh);
  if (!free.length || pax.length > 150) return false;
  const r = Math.random();
  const type = r < .4 ? 'car' : r < .62 ? 'taxi' : (r < .85 || !L('bus')) ? 'van' : 'bus';
  const t = VT[type], bay = free[ri(0, free.length - 1)], n = ri(t.min, t.max);
  const v = {type, w:t.w, h:t.h, col:t.cols[ri(0, t.cols.length - 1)], x:ROAD.thru, y:-120, bay, state:'in', n, k:0, tu:0, party:newParty(n)};
  bay.veh = v; vehicles.push(v);
  return true;
}
function stepVehicles(dt){
  const dx = ROAD.curb - ROAD.thru;
  for (const v of vehicles){
    if (v.state === 'in'){
      v.y += 150 * dt; v.x = ROAD.thru + dx * clamp((v.y - (v.bay.y - 170)) / 100, 0, 1);
      if (v.y >= v.bay.y){ v.y = v.bay.y; v.x = ROAD.curb; v.state = 'unload'; v.k = v.n; v.tu = .4;
        feed(`${VT[v.type].label} dropped off ${v.n} passenger${v.n > 1 ? 's' : ''}`); }
    } else if (v.state === 'unload'){
      v.tu -= dt;
      if (v.k > 0 && v.tu <= 0){
        const p = newPax(v.x + v.w / 2 + 6, v.y + rnd(-v.h * .3, v.h * .3), v.party, false);
        const dy = DOORS.reduce((a, b) => Math.abs(b - v.y) < Math.abs(a - v.y) ? b : a);
        walk(p, [{x:400, y:p.y}, {x:TERM.x0 - 6, y:dy + p.j * 2}, {x:TERM.x0 + 24, y:dy + p.j * 2}], joinChk);
        pax.push(p); v.k--; v.tu = .32;
      }
      if (v.k === 0 && v.tu < -.9){ v.state = 'out'; v.bay.veh = null; }
    } else {
      v.y += 150 * dt; v.x = ROAD.curb - dx * clamp((v.y - v.bay.y) / 100, 0, 1);
      if (v.y > H + 150) v.dead = true;
    }
  }
  vehicles = vehicles.filter(v => !v.dead);
}

/* ===== days & main step ===== */
function missed(p){ S.today.missed++; S.sat = clamp(S.sat - S.sat * .08, 0, 100); floater(p.x, p.y - 10, '!', '#C8472F'); }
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
  poolStep(chkPool, dt); kioskPools.forEach(k => poolStep(k, dt));
  poolStep(secPool, dt); shops.forEach(s => poolStep(s, dt));
  runGates(dt); runArrival(dt); stepPlanes(dt);

  for (const p of pax){
    p.age += dt;
    let tg = null;
    if (p.st === 'walk'){
      tg = p.route[0];
      if (!tg){ if (p.done){ const d = p.done; p.done = null; d(p); } else p.dead = true; continue; }
    } else if (p.st === 'q'){
      const pl = p.pool, i = pl.q.indexOf(p); tg = pl.slot(i, p); p.qt += dt;
      if (pl.pat && !p.noPat && p.qt > patience()){ pl.q.splice(i, 1); missed(p); leave(p); continue; }
    } else if (p.st === 'toSvc' || p.st === 'svc') tg = p.srv.spot;
    else if (p.st === 'hall') tg = hallSlot(p.gate, p.gate.hall.indexOf(p));
    else if (p.st === 'gq') tg = gqSlot(p.gate, p.gate.gq.indexOf(p));
    if (!tg) continue;
    const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy), sp = (p.leaving ? 95 : p.st === 'toSvc' ? 85 : 75) * dt;
    if (d <= sp){ p.x = tg.x; p.y = tg.y; if (p.st === 'walk') p.route.shift(); }
    else { p.x += dx / d * sp; p.y += dy / d * sp; }
  }
  pax = pax.filter(p => !p.dead);
  for (const f of floaters){ f.life -= dt; f.y -= 16 * dt; }
  floaters = floaters.filter(f => f.life > 0);
  rateT += dt;
  if (rateT >= 1){ S.rate = S.rate * .95 + rateAcc * 60 * .05; rateAcc = 0; rateT = 0; }
  if (S.dayT >= DAY_LEN) endDay();
}
function resetWorld(){
  pax = []; vehicles = []; floaters = []; feedLog = []; shops = []; kioskPools = []; gates = []; planes = [];
  for (const pl of [chkPool, secPool]){ pl.q = []; pl.srv = []; }
  bays.forEach(b => b.veh = null); resetArrival(); vehT = 1; feedDirty = true;
  syncStations();
}
