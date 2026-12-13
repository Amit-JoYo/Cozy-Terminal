'use strict';
/* ===== stands & gate geometry: everything is defined for a top-side gate and point-mirrored for the bottom side ===== */
let planes = [];
const LIVERY = ['#1F7A8C', '#F2A541', '#C8472F', '#6A4C93', '#2E8B57', '#1982C4'];
const P = (g, dx, dy) => { const s = g.top ? 1 : -1; return {x:g.gx + s * dx, y:PC + s * dy}; };
const my = (g, y) => g.top ? y : H - y;
const standC = g => P(g, 0, -190);          // aircraft centre: nose points at the pier
const doorPt = g => P(g, 13, -155);         // front-left cabin door
const rotPt = g => P(g, 60, -98);           // jet-bridge rotunda on the pier wall
const hallSlot = (g, i) => i < 30 ? P(g, -112 + (i % 10) * 12.5, -74 + Math.floor(i / 10) * 16) : P(g, -112 + ((i - 30) % 16) * 9, -6);
const gqSlot = (g, i) => P(g, 38 - Math.min(i, 5) * 13, -27);
const seatX = seat => 330 + Math.floor(seat / 4) * 70;
const seatY = seat => 90 + [-50, -26, 26, 50][seat % 4];
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

function syncGates(){
  while (gates.length < nGates()){
    const i = gates.length;
    gates.push(Object.assign({}, STANDS[i], {i, hall:[], gq:[], cab:[], coming:0, state:'away', t:1 + i * 5, plane:null, br:0,
      called:0, seated:0, cap:12, order:[], call:0, scanning:null, scan:0}));
  }
}

/* ===== aircraft movement along smoothed taxi paths ===== */
const ACC = 170;
function smooth(pts, r){
  r = r || 70; const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++){
    const A = pts[i - 1], B = pts[i], C = pts[i + 1], d1 = dist(A, B), d2 = dist(B, C), rr = Math.min(r, d1 / 2, d2 / 2);
    const p1 = {x:B.x + (A.x - B.x) / d1 * rr, y:B.y + (A.y - B.y) / d1 * rr, v:B.v, a:B.a};
    const p2 = {x:B.x + (C.x - B.x) / d2 * rr, y:B.y + (C.y - B.y) / d2 * rr};
    const ang = Math.abs(wrapA(Math.atan2(C.y - B.y, C.x - B.x) - Math.atan2(B.y - A.y, B.x - A.x)));
    const cv = Math.min(B.v || 120, C.v || 120, ang > .3 ? 140 - ang * 30 : 999);
    out.push(p1);
    for (let k = 1; k <= 6; k++){
      const t = k / 6, u = 1 - t;
      out.push({x:u * u * p1.x + 2 * u * t * B.x + t * t * p2.x, y:u * u * p1.y + 2 * u * t * B.y + t * t * p2.y, v:cv, a:B.a});
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function mkPath(pts, free){
  let len = 0; const seg = [0];
  for (let i = 1; i < pts.length; i++){ len += dist(pts[i], pts[i - 1]); seg.push(len); }
  return {pts, seg, len, free};
}
function posAt(pa, s){
  s = clamp(s, 0, pa.len); let i = 1;
  while (i < pa.pts.length - 1 && pa.seg[i] < s) i++;
  const a = pa.pts[i - 1], b = pa.pts[i], f = (s - pa.seg[i - 1]) / ((pa.seg[i] - pa.seg[i - 1]) || 1);
  return {x:a.x + (b.x - a.x) * f, y:a.y + (b.y - a.y) * f, alt:(a.a || 0) + ((b.a || 0) - (a.a || 0)) * f, i};
}
function follow(pl, pts, o){ o = o || {}; pl.pa = mkPath(pts, o.free); pl.s = 0; pl.rev = !!o.rev; pl.done = o.done || null; pl.moving = true; }
function spawnPlane(col, pts, done){
  const pl = {col, v:pts[1].v || 100, hdg:Math.atan2(pts[1].x - pts[0].x, -(pts[1].y - pts[0].y)), alt:pts[0].a || 0, x:pts[0].x, y:pts[0].y};
  follow(pl, pts, {done}); planes.push(pl); return pl;
}
function stepPlanes(dt){
  for (const pl of planes){
    if (!pl.moving) continue;
    const pa = pl.pa, i = posAt(pa, pl.s).i;
    const segV = pa.pts[i].v || 120, nextV = i + 1 < pa.pts.length ? (pa.pts[i + 1].v || 120) : (pa.free ? segV : 0);
    let tgt = Math.min(segV, Math.sqrt(nextV * nextV + 2 * ACC * Math.max(0, pa.seg[i] - pl.s)));
    const mv = pl.rev ? pl.hdg + Math.PI : pl.hdg, hx = Math.sin(mv), hy = -Math.cos(mv);
    if (pl.alt < .2) for (const o of planes){           // hold behind traffic ahead
      if (o === pl || o.alt > .2) continue;
      const d = dist(o, pl); if (d > 185 || d < 1) continue;
      const ahead = ((o.x - pl.x) * hx + (o.y - pl.y) * hy) / d, omv = o.rev ? o.hdg + Math.PI : o.hdg;
      if (ahead > .8 && (Math.cos(omv - mv) > .3 || !o.moving || o.v < 60)) tgt = Math.min(tgt, d < 165 ? 0 : o.v);
    }
    pl.v = pl.v < tgt ? Math.min(tgt, pl.v + ACC * dt) : tgt;
    if (tgt > 0) pl.v = Math.max(pl.v, 6);
    pl.s = Math.min(pa.len, pl.s + pl.v * dt);
    const p = posAt(pa, pl.s), a = posAt(pa, pl.s - 6), b = posAt(pa, pl.s + 12);
    pl.x = p.x; pl.y = p.y; pl.alt = p.alt;
    if (dist(a, b) > 2){
      const th = Math.atan2(b.x - a.x, -(b.y - a.y)) + (pl.rev ? Math.PI : 0);
      pl.hdg += clamp(wrapA(th - pl.hdg), -4 * dt, 4 * dt);
    }
    if (pl.s >= pa.len){ pl.moving = false; pl.v = 0; const d = pl.done; pl.done = null; if (d) d(pl); }
  }
  planes = planes.filter(p => !p.dead);
}
// land on the runway, vacate via the high-speed exit, taxi in and park nose-in
const inbound = g => { const ti = my(g, TW.in), R = TW.rx;
  return smooth([{x:R, y:-320, a:1}, {x:R, y:170, v:430, a:0}, {x:R, y:620, v:320}, {x:R - 80, y:PC, v:150}, {x:TW.inX, y:PC, v:160},
    {x:TW.inX, y:ti, v:240}, {x:g.gx, y:ti, v:240}, Object.assign(standC(g), {v:60})]); };
// tug pushes the aircraft tail-first onto the outer taxiway
const pushback = g => smooth([standC(g), {x:g.gx, y:my(g, 400), v:50}, {x:g.gx - 40, y:my(g, 300), v:50}, {x:g.gx - 70, y:my(g, TW.out), v:40}]);
const outbound = g => { const R = TW.rx, to = my(g, TW.out);
  return smooth([{x:g.gx - 70, y:to}, {x:TW.outX, y:to, v:240}, {x:TW.outX, y:150, v:240}, {x:R - 50, y:105, v:90}, {x:R, y:150, v:80},
    {x:R, y:1000, v:560, a:0}, {x:R, y:1950, v:660, a:1}]); };
function depart(g, after){
  follow(g.plane, pushback(g), {rev:true, done:pl => { g.plane = null; after(); follow(pl, outbound(g), {free:true, done:q => { q.dead = true; }}); }});
}

/* ===== boarding & cabin ===== */
function makeOrder(cap){
  const a = [...Array(cap).keys()];
  for (let i = a.length - 1; i > 0; i--){ const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  if (L('zones')) a.sort((x, y) => Math.floor(y / 4) - Math.floor(x / 4));
  return a;
}
function pay(p, g){
  const q = clamp(1 - Math.max(0, p.age - 80) / 200, .5, 1);
  const fare = 10 * fareMul() * q * (p.transfer ? 1.15 : 1), c = standC(g);
  S.coins += fare; S.lifeCoins += fare; S.today.coins += fare; rateAcc += fare;
  S.today.pax++; S.today.wait += p.age; S.lifePax++;
  S.sat = clamp(S.sat + (100 * q - S.sat) * .04, 0, 100);
  floater(c.x, c.y, '+' + Math.round(fare), '#9a5b00');
  if (1 + Math.floor(S.lifePax / 80) > 1 + Math.floor((S.lifePax - 1) / 80)){
    toast(`Terminal level ${lvl()}!` + (lvl() <= 4 ? ' New builds unlocked.' : '')); if (window.renderUpgrades) renderUpgrades();
  }
}
function enterCabin(p, g){ p.dead = true; p.boarding = null; Object.assign(p, {cs:'aisle', cx:250, cy:90}); g.cab.push(p); }
function cabinStep(g, dt){
  let ahead = null;
  for (const c of g.cab){
    c.age += dt;
    if (c.cs === 'aisle'){
      const tx = seatX(c.seat), maxX = ahead ? ahead.cx - 15 : 1e9, nx = Math.min(tx, c.cx + 60 * dt, maxX);
      if (nx > c.cx) c.cx = nx;
      if (c.cx >= tx - .5){ c.cs = 'stow'; c.ts = .9; }
      ahead = c;
    } else if (c.cs === 'stow'){ c.ts -= dt; if (c.ts <= 0) c.cs = 'seatin'; ahead = c; }
    else if (c.cs === 'seatin'){
      const ty = seatY(c.seat), d = ty - c.cy, stp = 55 * dt;
      if (Math.abs(d) <= stp){ c.cy = ty; c.cs = 'seated'; g.seated++; pay(c, g); } else c.cy += Math.sign(d) * stp;
    }
  }
}
function runGates(dt){
  for (const g of gates){
    g.t -= dt;
    g.br = clamp(g.br + (g.state === 'boarding' ? 1.2 : -1.2) * dt, 0, 1);
    if (g.state === 'away'){
      if (g.t <= 0){ g.state = 'arriving';
        g.plane = spawnPlane(LIVERY[g.i % LIVERY.length], inbound(g), () => {
          Object.assign(g, {state:'boarding', t:18, called:0, seated:0, cap:planeRows() * 4, call:0, cab:[], scanning:null}); g.order = makeOrder(g.cap); }); }
    } else if (g.state === 'boarding'){
      if (g.br < 1) continue;
      g.call -= dt;
      if (g.t > 0 && g.called < g.cap && g.hall.length && g.gq.length < 5 && g.call <= 0){
        const p = g.hall.shift(); p.st = 'gq'; p.seat = g.order[g.called++]; g.gq.push(p); g.call = .35;
      }
      if (!g.scanning && g.gq.length && dist(g.gq[0], gqSlot(g, 0)) < 5){ g.scanning = g.gq[0]; g.scan = agentT(); }
      if (g.scanning){
        g.scan -= dt;
        if (g.scan <= 0){ const p = g.scanning; g.scanning = null; g.gq.shift(); p.boarding = g;
          walk(p, [P(g, 60, -50), rotPt(g), doorPt(g)], q => enterCabin(q, g)); }
      }
      cabinStep(g, dt);
      const busy = g.gq.length || g.cab.some(c => c.cs !== 'seated') || pax.some(p => p.boarding === g);
      if ((g.t <= 0 || g.seated >= g.cap) && !busy){ g.state = 'closing'; feed(`Flight from ${g.name} departing with ${g.seated} passengers`); }
    } else if (g.state === 'closing'){
      if (g.br <= 0){ g.state = 'pushback'; depart(g, () => { g.state = 'away'; g.t = gateWait(); }); }
    }
  }
}

/* ===== connecting flights (Transfer Hub at stand A1) ===== */
const arrival = Object.assign({}, A1, {i:5, state:'away', t:20, plane:null, br:0, n:0, emit:0, party:null});
function resetArrival(){ Object.assign(arrival, {state:'away', t:20, plane:null, br:0, n:0}); }
function runArrival(dt){
  if (!L('transfer')) return;
  const a = arrival; a.t -= dt;
  a.br = clamp(a.br + (a.state === 'deplane' ? 1.2 : -1.2) * dt, 0, 1);
  if (a.state === 'away'){
    if (a.t <= 0){ a.state = 'arriving';
      a.plane = spawnPlane(LIVERY[5], inbound(a), () => { a.state = 'deplane'; a.n = ri(5, 9); a.emit = .3; a.party = newParty(a.n);
        feed(`Connecting flight parked at A1: ${a.n} transfer passengers`); toast(`Connecting flight arrived with ${a.n} passengers`); }); }
  } else if (a.state === 'deplane'){
    if (a.br < 1) return;
    a.emit -= dt;
    if (a.n > 0 && a.emit <= 0){
      const d = doorPt(a), p = newPax(d.x, d.y, a.party, true);
      walk(p, [rotPt(a), P(a, 60, -50), P(a, 60, -8)], afterSecurity); pax.push(p); a.n--; a.emit = .45;
    }
    if (a.n === 0 && a.emit < -1.2) a.state = 'closing';
  } else if (a.state === 'closing'){
    if (a.br <= 0){ a.state = 'pushback'; depart(a, () => { a.state = 'away'; a.t = 45 * rnd(.9, 1.1); }); }
  }
}
