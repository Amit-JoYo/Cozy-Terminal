'use strict';
const cam = {x:0, y:0, z:.72};
let cabSel = 0;
const minZ = () => Math.min(VW / W, VH / H);
function clampCam(){
  cam.z = clamp(cam.z, minZ(), 2);
  const vw = VW / cam.z, vh = VH / cam.z;
  cam.x = vw >= W ? (W - vw) / 2 : clamp(cam.x, 0, W - vw);
  cam.y = vh >= H ? (H - vh) / 2 : clamp(cam.y, 0, H - vh);
}
function lookAt(x, y, z){ if (z) cam.z = z; cam.x = x - VW / cam.z / 2; cam.y = y - VH / cam.z / 2; clampCam(); }

function ghost(c, x, y, w, h, label, sub){
  c.fillStyle = 'rgba(251,246,236,.55)'; rr(c, x, y, w, h, 6); c.fill();
  c.save(); c.setLineDash([6, 4]); c.strokeStyle = '#a8966b'; c.lineWidth = 1.6; rr(c, x, y, w, h, 6); c.stroke(); c.restore();
  if (label) txt(c, label, x + w / 2, y + h / 2 - (sub ? 2 : -4), '#7d6c44', 11, 'center', 800);
  if (sub) txt(c, sub, x + w / 2, y + h / 2 + 11, '#7d6c44', 10, 'center', 700);
}
const price = id => { const u = UPS.find(u => u.id === id); return (u.unlock || 0) > lvl() ? 'Lv ' + u.unlock : fmt(cost(u)) + ' coins'; };
function ring(x, y, r, frac){ ctx.strokeStyle = '#2E8B57'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, -1.57, -1.57 + 6.28 * clamp(frac, 0, 1)); ctx.stroke(); }
function staff(x, y){ ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#f1c9a4'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
function pill(x, y, t, col){
  ctx.font = '800 11px system-ui,sans-serif'; const w = ctx.measureText(t).width + 14;
  ctx.fillStyle = col || '#263544'; rr(ctx, x - w / 2, y - 9, w, 18, 9); ctx.fill(); txt(ctx, t, x, y + 4, '#fff', 11, 'center', 800);
}

function drawCheckin(){
  DESK_Y.forEach((y, i) => {
    const s = chkPool.srv[i];
    if (!s){ if (i === chkPool.srv.length) ghost(ctx, CHK_X - 8, y - 18, 44, 36, '+ Desk', price('desk')); return; }
    ctx.fillStyle = '#1F7A8C'; rr(ctx, CHK_X - 6, y - 17, 16, 34, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(CHK_X - 2, y - 6, 7, 9);
    staff(CHK_X + 14, y);
    if (s.cur){ ring(CHK_X + 14, y, 10, 1 - s.t / s.dur); ctx.fillStyle = '#7a5a3a'; rr(ctx, CHK_X + 23, y - 22 - ((performance.now() / 40) % 20), 10, 10, 2); ctx.fill(); }
  });
  KIOSK_X.forEach((x, i) => {
    const k = kioskPools[i];
    if (!k){ if (i === kioskPools.length && lvl() >= 2) ghost(ctx, x - 22, KIOSK_Y - 18, 44, 36, '+ Kiosk', price('kiosk')); return; }
    const s = k.srv[0];
    ctx.fillStyle = '#3b4a54'; rr(ctx, x - 9, KIOSK_Y - 14, 18, 26, 4); ctx.fill();
    ctx.fillStyle = s.cur ? '#ffd36b' : '#7fd1e0'; ctx.fillRect(x - 6, KIOSK_Y - 10, 12, 12);
    if (s.cur) ring(x, KIOSK_Y - 2, 14, 1 - s.t / s.dur);
  });
}
function drawSecurity(t){
  LANE_Y.forEach((y, i) => {
    const s = secPool.srv[i];
    if (!s){ if (i === secPool.srv.length) ghost(ctx, LANE_X - 4, y - 20, 112, 48, `Lane ${i + 1}`, price('lane')); return; }
    ctx.fillStyle = '#9aa5ab'; rr(ctx, LANE_X + 4, y - 10, 100, 12, 3); ctx.fill();
    ctx.fillStyle = '#6fa9ba'; for (let k = 0; k < 4; k++) ctx.fillRect(LANE_X + 8 + ((k * 24 + (s.cur ? t * 30 : 0)) % 92), y - 8, 12, 8);
    ctx.fillStyle = '#2f3b44'; rr(ctx, LANE_X + 32, y - 16, 34, 24, 5); ctx.fill();
    ctx.fillStyle = '#e8c65a'; ctx.fillRect(LANE_X + 32, y - 12, 4, 16); ctx.fillRect(LANE_X + 62, y - 12, 4, 16);
    ctx.strokeStyle = '#9fb0b8'; ctx.lineWidth = 4; ctx.strokeRect(LANE_X + 40, y + 6, 18, 18);
    ctx.fillStyle = s.cur ? (Math.floor(t * 4) % 2 ? '#F2A541' : '#fff2cc') : '#2E8B57'; ctx.beginPath(); ctx.arc(LANE_X + 49, y + 6, 3.5, 0, 7); ctx.fill();
    staff(LANE_X + 80, y + 32);
    if (s.cur) ring(LANE_X + 80, y + 32, 10, 1 - s.t / s.dur);
  });
}
function drawShops(){
  for (const d of SHOPS){
    const by = d.top ? 336 : 1100, x = d.x - 40;
    if (!L(d.id)){ ghost(ctx, x, by, 80, 64, d.name, price(d.id)); continue; }
    const s = shops.find(z => z.def.id === d.id);
    ctx.fillStyle = '#fbf7ee'; rr(ctx, x, by, 80, 64, 6); ctx.fill();
    ctx.fillStyle = d.col; ctx.globalAlpha = .18; ctx.fillRect(x + 4, by + 4, 72, 56); ctx.globalAlpha = 1;
    const ay = d.top ? by + 48 : by;
    for (let k = 0; k < 10; k++){ ctx.fillStyle = k % 2 ? '#fff' : d.col; ctx.fillRect(x + k * 8, ay, 8, 16); }
    txt(ctx, d.name.toUpperCase(), d.x, d.top ? by + 22 : by + 46, d.col, 10, 'center', 900);
    staff(d.x + 22, d.top ? by + 36 : by + 28);
    if (s && s.srv[0].cur){ const sv = s.srv[0]; ctx.fillStyle = '#2E8B57'; ctx.fillRect(x + 6, d.top ? by + 68 : by - 8, 68 * (1 - sv.t / sv.dur), 3); }
  }
}
function gse(x, y, w, h, col, a){ ctx.save(); ctx.translate(x, y); ctx.rotate(a || 0); ctx.fillStyle = col; rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill(); ctx.restore(); }
function drawStand(g, active, open){
  const r0 = rotPt(g), docked = g.plane && !g.plane.moving;
  const e0 = P(g, 46, -132), e1 = P(g, 22, -153), f = docked ? g.br : 0, e = {x:e0.x + (e1.x - e0.x) * f, y:e0.y + (e1.y - e0.y) * f};
  if (docked && open){
    gse(P(g, -26, -232).x, P(g, -26, -232).y, 10, 34, '#e8c65a', .5);
    for (let k = 0; k < 3; k++){ const q = P(g, -48 - k * 20, -262); gse(q.x, q.y, 14, 18, '#c9d1d6'); }
    const fu = P(g, 78, -196); gse(fu.x, fu.y, 16, 40, '#e6e9eb'); gse(fu.x, fu.y + (g.top ? -16 : 16), 14, 10, '#c8472f');
  }
  line(ctx, [[r0.x, r0.y], [e.x, e.y]], 15, '#8f9ca3'); line(ctx, [[r0.x, r0.y], [e.x, e.y]], 11, '#c3ccd1');
  ctx.fillStyle = '#7f8c93'; ctx.beginPath(); ctx.arc(r0.x, r0.y, 10, 0, 7); ctx.fill(); gse(e.x, e.y, 16, 16, '#8f9ca3');
  if (active){ const a = P(g, 58, -50); staff(a.x, a.y); if (g.scanning) ring(a.x, a.y, 10, 1 - g.scan / agentT()); }
}
const stateTxt = g => g.state === 'boarding' ? `boarding ${g.seated}/${g.cap}` : g.state === 'away' ? 'next flight ' + Math.max(0, Math.ceil(g.t)) + 's'
  : g.state === 'arriving' ? 'aircraft taxiing in' : g.state === 'closing' ? 'doors closing' : g.state === 'deplane' ? 'deplaning' : 'pushback';
function drawGates(){
  STANDS.forEach((s, i) => {
    const g = gates[i];
    if (!g){
      const y0 = s.top ? 440 : 840, h0 = P(s, -122, -88), h1 = P(s, 70, -8);
      ctx.fillStyle = 'rgba(80,70,50,.16)'; ctx.fillRect(Math.min(h0.x, h1.x), Math.min(h0.y, h1.y), Math.abs(h1.x - h0.x), Math.abs(h1.y - h0.y));
      ghost(ctx, s.gx - 100, y0 + 60, 200, 100, 'Gate ' + s.name + (i === gates.length ? '' : ' · locked'), i === gates.length ? price('gate') : 'open earlier gates first');
      return;
    }
    drawStand(g, true, g.state === 'boarding');
    const lp = P(g, -50, -102); pill(lp.x, lp.y, `${g.name} · ${stateTxt(g)}`, g === gates[cabSel] ? '#1F7A8C' : '#263544');
  });
  const a = arrival;
  if (!L('transfer')){ ghost(ctx, A1.gx - 100, 900, 200, 100, 'A1 · Transfer Hub', price('transfer')); return; }
  drawStand(a, false, a.state === 'deplane');
  const lp = P(a, -50, -102); pill(lp.x, lp.y, `A1 · ${stateTxt(a)}`, '#6a4c93');
}
function drawPlane(pl){
  planeShape(ctx, pl.x, pl.y, 1, pl.col, pl.hdg, pl.alt);
  if (pl.rev && pl.moving){ const tx = pl.x + Math.sin(pl.hdg) * 84, ty = pl.y - Math.cos(pl.hdg) * 84; gse(tx, ty, 14, 22, '#e8c65a', pl.hdg); }
}
function drawVeh(v){
  const c = ctx, w = v.w, h = v.h;
  c.save(); c.translate(v.x, v.y);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, -w / 2 + 3, -h / 2 + 3, w, h, 6); c.fill();
  c.fillStyle = v.col; rr(c, -w / 2, -h / 2, w, h, 6); c.fill();
  c.fillStyle = 'rgba(28,40,50,.85)'; rr(c, -w / 2 + 3, h / 2 - 15, w - 6, 9, 3); c.fill(); rr(c, -w / 2 + 3, -h / 2 + 5, w - 6, 6, 2); c.fill();
  if (v.type === 'bus' || v.type === 'van'){
    c.fillStyle = v.type === 'bus' ? '#f2e6c8' : '#1F7A8C'; c.fillRect(-w / 2 + 6, -h / 2 + 14, w - 12, h - 36);
    if (v.type === 'bus'){ c.save(); c.rotate(-Math.PI / 2); txt(c, 'AIRPORT', 0, 3, '#1F7A8C', 9, 'center', 800); c.restore(); }
  } else {
    c.fillStyle = 'rgba(255,255,255,.22)'; rr(c, -w / 2 + 4, -h / 2 + 13, w - 8, h - 30, 5); c.fill();
    if (v.type === 'taxi'){ c.fillStyle = '#222'; c.fillRect(-5, -3, 10, 6); }
  }
  c.fillStyle = '#ffe9a0'; c.fillRect(-w / 2 + 2, h / 2 - 2, 5, 2); c.fillRect(w / 2 - 7, h / 2 - 2, 5, 2);
  if (v.state === 'unload'){ c.fillStyle = '#c8472f'; c.fillRect(-w / 2 + 2, -h / 2, 5, 2); c.fillRect(w / 2 - 7, -h / 2, 5, 2); c.fillStyle = '#fff'; c.fillRect(w / 2, -6, 6, 12); }
  c.restore();
}
function drawPax(p, t){
  const imp = p.st === 'q' && p.pool.pat && !p.noPat ? clamp(p.qt / patience(), 0, 1) : 0;
  const bob = S.settings.reduced ? 0 : Math.sin(t * 9 + p.ph) * 1.1;
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 5.5, 2.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b5236'; ctx.fillRect(p.x + 5, p.y, 4, 6);
  ctx.fillStyle = imp > .6 ? '#C8472F' : p.col; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f1c9a4'; ctx.beginPath(); ctx.arc(p.x, p.y - 5.5 + bob, 3.4, 0, 7); ctx.fill();
  if (imp > .8) txt(ctx, '!', p.x, p.y - 13, '#C8472F', 13, 'center', 900);
}
const MM = () => ({w:mini.width, h:mini.height, x:VW - mini.width - 12, y:VH - mini.height - 12});
function drawMini(){
  const m = MM(), k = m.w / W;
  ctx.fillStyle = 'rgba(38,50,59,.55)'; rr(ctx, m.x - 4, m.y - 18, m.w + 8, m.h + 22, 8); ctx.fill();
  txt(ctx, 'MAP · drag to pan · wheel to zoom', m.x + m.w / 2, m.y - 6, '#fff', 9, 'center', 700);
  ctx.drawImage(mini, m.x, m.y);
  ctx.fillStyle = '#fff'; for (const pl of planes){ ctx.beginPath(); ctx.arc(m.x + pl.x * k, m.y + pl.y * k, 2.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#F2A541'; for (const v of vehicles) ctx.fillRect(m.x + v.x * k - 1, m.y + v.y * k - 2, 2, 4);
  ctx.strokeStyle = '#F2A541'; ctx.lineWidth = 2; ctx.strokeRect(m.x + cam.x * k, m.y + cam.y * k, VW / cam.z * k, VH / cam.z * k);
}
function draw(t){
  if (!bg) buildBg();
  clampCam();
  const vw = VW / cam.z, vh = VH / cam.z, inView = o => o.x > cam.x - 90 && o.x < cam.x + vw + 90 && o.y > cam.y - 90 && o.y < cam.y + vh + 90;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#b9d29a'; ctx.fillRect(0, 0, VW, VH);
  ctx.setTransform(cam.z, 0, 0, cam.z, -cam.x * cam.z, -cam.y * cam.z);
  ctx.drawImage(bg, 0, 0);
  drawCheckin(); drawSecurity(t); drawShops();
  for (const pl of planes) if (pl.alt < .3 && inView(pl)) drawPlane(pl);
  drawGates();
  for (const v of vehicles) if (inView(v)) drawVeh(v);
  for (const p of pax.filter(inView).sort((a, b) => a.y - b.y)) drawPax(p, t);
  const fs = Math.round(14 / Math.min(1, cam.z));
  for (const f of floaters){ ctx.globalAlpha = clamp(f.life, 0, 1); txt(ctx, f.txt, f.x, f.y, f.col, fs, 'center', 900); }
  ctx.globalAlpha = 1;
  for (const pl of planes) if (pl.alt >= .3) drawPlane(pl);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawMini();
  drawCabin(t);
}

/* ===== boarding strip: gate queue -> jet bridge -> cabin ===== */
function drawCabin(t){
  const c = cctx, g = gates[cabSel] || gates[0]; if (!g) return;
  c.clearRect(0, 0, 1200, 180);
  c.fillStyle = '#e9eff0'; c.fillRect(0, 0, 1200, 180);
  c.fillStyle = '#d9e7e3'; c.fillRect(0, 0, 150, 180);
  txt(c, 'GATE ' + g.name, 14, 20, '#1F7A8C', 13, 'left', 800);
  txt(c, g.hall.length + ' waiting in hall', 14, 168, '#5b6a73', 11, 'left', 700);
  c.fillStyle = '#1F7A8C'; rr(c, 126, 62, 10, 36, 3); c.fill();
  c.fillStyle = '#F2A541'; c.beginPath(); c.arc(131, 112, 6, 0, 7); c.fill();
  c.fillStyle = '#aeb9bf'; rr(c, 150, 76, 100, 28, 6); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; for (let x = 158; x < 250; x += 10){ c.beginPath(); c.moveTo(x, 76); c.lineTo(x, 104); c.stroke(); }
  txt(c, 'JET BRIDGE', 200, 70, '#6b7a86', 10);
  c.fillStyle = '#fffdf8'; c.strokeStyle = '#a9b6bc'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(250, 8); c.lineTo(1050, 8); c.quadraticCurveTo(1190, 8, 1190, 90); c.quadraticCurveTo(1190, 172, 1050, 172); c.lineTo(250, 172); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e4ecee'; c.fillRect(256, 85, 920, 10);
  c.fillStyle = '#9ec6d0'; for (let x = 300; x < 1150; x += 40){ c.fillRect(x, 4, 18, 5); c.fillRect(x, 171, 18, 5); }
  c.fillStyle = '#F2A541'; c.fillRect(246, 78, 8, 24);
  const rows = g.state === 'boarding' ? g.cap / 4 : planeRows();
  const occ = {}; for (const p of g.cab) if (p.cs === 'seated') occ[p.seat] = p;
  for (let r = 0; r < rows; r++){
    txt(c, String(r + 1), seatX(r * 4), 22, '#8a979f', 10);
    for (let k = 0; k < 4; k++){
      const s = r * 4 + k, x = seatX(s), y = seatY(s);
      c.fillStyle = '#bcd7de'; rr(c, x - 14, y - 11, 28, 22, 5); c.fill();
      c.fillStyle = '#8fb9c4'; rr(c, x - 14, y - 11, 7, 22, 3); c.fill();
      if (occ[s]){ c.fillStyle = occ[s].col; c.beginPath(); c.arc(x + 1, y, 7, 0, 7); c.fill(); c.fillStyle = '#f1c9a4'; c.beginPath(); c.arc(x + 6, y, 3.4, 0, 7); c.fill(); }
    }
  }
  const dot = (x, y, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#f1c9a4'; c.beginPath(); c.arc(x + 4, y, 3.4, 0, 7); c.fill(); };
  g.gq.forEach((p, i) => dot(118 - i * 16, 90, p.col));
  if (g.scanning){ c.strokeStyle = '#2E8B57'; c.lineWidth = 3; c.beginPath(); c.arc(131, 112, 10, -1.57, -1.57 + 6.28 * (1 - g.scan / agentT())); c.stroke(); }
  const r0 = rotPt(g), d0 = doorPt(g), full = dist(r0, d0) + 50;
  for (const p of pax) if (p.boarding === g) dot(150 + 100 * clamp(1 - dist(p, d0) / full, 0, 1), 90, p.col);
  for (const p of g.cab) if (p.cs !== 'seated'){
    dot(p.cx, p.cy, p.col);
    if (p.cs === 'stow'){ c.fillStyle = '#6b5236'; rr(c, p.cx - 5, p.cy - 20, 12, 8, 2); c.fill(); }
  }
  if (g.state !== 'boarding'){
    c.fillStyle = 'rgba(233,239,240,.8)'; c.fillRect(250, 10, 940, 160);
    const msg = g.state === 'away' ? `Waiting for next flight (${Math.max(0, Math.ceil(g.t))}s)` : g.state === 'arriving' ? 'Aircraft landing and taxiing to the gate...'
      : g.state === 'closing' ? 'Doors closing, jet bridge retracting' : 'Pushback: tug moving the aircraft to the taxiway';
    txt(c, msg, 700, 94, '#5b6a73', 16, 'center', 800);
  } else if (g.br < 1){ c.fillStyle = 'rgba(233,239,240,.6)'; c.fillRect(250, 10, 940, 160); txt(c, 'Jet bridge docking...', 700, 94, '#5b6a73', 16, 'center', 800); }
}