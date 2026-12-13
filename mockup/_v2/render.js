'use strict';
let cabSel = 0;

function ghost(c, x, y, w, h, label, sub){
  c.save(); c.setLineDash([5, 4]); c.strokeStyle = '#b3a481'; c.lineWidth = 1.5; rr(c, x, y, w, h, 6); c.stroke(); c.restore();
  if (label) txt(c, label, x + w / 2, y + h / 2 - 1, '#8a7a55', 10, 'center', 800);
  if (sub) txt(c, sub, x + w / 2, y + h / 2 + 11, '#8a7a55', 10, 'center', 600);
}
function belt(s){
  const x1 = s.x - 24, x2 = s.x - 28 - 8 * 16 - 8;
  if (s.q.length >= 8){ ctx.fillStyle = 'rgba(200,71,47,.16)'; rr(ctx, x2, s.y - 15, x1 - x2, 30, 9); ctx.fill(); }
  ctx.strokeStyle = 'rgba(196,84,90,.55)'; ctx.lineWidth = 2;
  for (const dy of [-13, 13]){ ctx.beginPath(); ctx.moveTo(x1, s.y + dy); ctx.lineTo(x2, s.y + dy); ctx.stroke(); }
  ctx.fillStyle = '#8a939a';
  for (let x = x1; x >= x2; x -= 48) for (const dy of [-13, 13]){ ctx.beginPath(); ctx.arc(x, s.y + dy, 2.6, 0, 7); ctx.fill(); }
}
function ring(x, y, r, frac){
  ctx.strokeStyle = '#2E8B57'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, -1.57, -1.57 + 6.28 * clamp(frac, 0, 1)); ctx.stroke();
}
function drawCheckin(t){
  for (let i = 0; i < DESK_Y.length; i++){
    const y = DESK_Y[i];
    if (i >= desks.length){ ghost(ctx, DESK_X, y - 20, 18, 40); continue; }
    const s = desks[i]; belt(s);
    ctx.fillStyle = '#1F7A8C'; rr(ctx, DESK_X, y - 20, 18, 40, 5); ctx.fill();
    ctx.fillStyle = '#2f98ad'; ctx.fillRect(DESK_X + 2, y - 16, 5, 32);
    ctx.fillStyle = '#fff'; ctx.fillRect(DESK_X + 9, y - 6, 6, 8);
    ctx.fillStyle = '#9aa5ab'; rr(ctx, DESK_X + 36, y - 9, 40, 18, 4); ctx.fill();
    ctx.fillStyle = '#7a5a3a'; if (s.cur){ rr(ctx, DESK_X + 40 + ((t * 20) % 20), y - 6, 12, 12, 2); ctx.fill(); }
    ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(DESK_X + 26, y, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#f1c9a4'; ctx.beginPath(); ctx.arc(DESK_X + 26, y, 3, 0, 7); ctx.fill();
    if (s.cur) ring(DESK_X + 26, y, 10, 1 - s.t / s.dur);
  }
  for (let i = 0; i < KIOSK_Y.length; i++){
    const y = KIOSK_Y[i];
    if (i >= kiosks.length){ if (lvl() >= 2) ghost(ctx, DESK_X, y - 14, 14, 28); continue; }
    const s = kiosks[i]; belt(s);
    ctx.fillStyle = '#3b4a54'; rr(ctx, DESK_X, y - 14, 14, 28, 4); ctx.fill();
    ctx.fillStyle = s.cur ? '#ffd36b' : '#7fd1e0'; ctx.fillRect(DESK_X + 3, y - 10, 8, 12);
    ctx.fillStyle = '#1F7A8C'; ctx.fillRect(DESK_X + 3, y + 5, 8, 5);
    if (s.cur) ring(DESK_X + 7, y, 12, 1 - s.t / s.dur);
  }
}
function drawSecurity(t){
  for (let i = 0; i < LANE_Y.length; i++){
    const y = LANE_Y[i];
    if (i >= lanes.length){ ghost(ctx, LANE_X - 4, y - 22, 66, 44); continue; }
    const s = lanes[i]; belt(s);
    ctx.fillStyle = '#9fb0b8'; rr(ctx, LANE_X, y - 17, 9, 34, 3); ctx.fill();
    ctx.fillStyle = s.cur ? (Math.floor(t * 4) % 2 ? '#F2A541' : '#fff2cc') : '#2E8B57'; ctx.beginPath(); ctx.arc(LANE_X + 4, y - 17, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#2f3b44'; rr(ctx, LANE_X + 14, y - 14, 46, 28, 6); ctx.fill();
    ctx.fillStyle = '#e8c65a'; ctx.fillRect(LANE_X + 14, y - 10, 4, 20); ctx.fillRect(LANE_X + 56, y - 10, 4, 20);
    ctx.fillStyle = '#4a5a65'; ctx.fillRect(LANE_X + 20, y - 8, 34, 16);
    ctx.fillStyle = '#9aa5ab'; rr(ctx, LANE_X - 30, y + 17, 90, 8, 3); ctx.fill();
    ctx.fillStyle = '#6fa9ba'; for (let k = 0; k < 4; k++) ctx.fillRect(LANE_X - 24 + k * 20, y + 18, 12, 6);
    ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(LANE_X + 38, y - 22, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#f1c9a4'; ctx.beginPath(); ctx.arc(LANE_X + 38, y - 22, 2.6, 0, 7); ctx.fill();
    if (s.cur) ring(LANE_X + 38, y - 22, 9, 1 - s.t / s.dur);
  }
}
function drawShops(){
  for (const d of SHOPS){
    const built = L(d.id) > 0, top = d.dir > 0, x = d.x - 32, by = top ? 60 : 592;
    if (!built){
      const u = UPS.find(u => u.id === d.id), locked = (u.unlock || 0) > lvl();
      ghost(ctx, x, by, 64, 54, d.name, locked ? 'Lv ' + u.unlock : fmt(cost(u)) + ' coins');
      continue;
    }
    const s = shops.find(z => z.id === d.id);
    ctx.fillStyle = '#fbf7ee'; rr(ctx, x, by, 64, 54, 6); ctx.fill();
    ctx.fillStyle = d.col; ctx.globalAlpha = .18; ctx.fillRect(x + 4, by + 4, 56, 46); ctx.globalAlpha = 1;
    const ay = top ? by + 38 : by;
    for (let k = 0; k < 8; k++){ ctx.fillStyle = k % 2 ? '#fff' : d.col; ctx.fillRect(x + k * 8, ay, 8, 16); }
    txt(ctx, d.name.toUpperCase(), d.x, top ? by + 18 : by + 38, d.col, 9, 'center', 800);
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x + 6, top ? by + 54 : by - 8, 52, 8);
    ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(d.x + 20, top ? by + 29 : by + 24, 5, 0, 7); ctx.fill();
    if (s && s.cur){ ctx.fillStyle = '#2E8B57'; ctx.fillRect(x + 6, top ? by + 64 : by - 12, 52 * (1 - s.t / s.dur), 3); }
    if (s && s.q.length >= 5){ ctx.fillStyle = 'rgba(200,71,47,.18)'; rr(ctx, d.x - 14, top ? by + 62 : by - 100, 28, 90, 8); ctx.fill(); }
  }
}
function bridge(g, dy, px, docked){
  const endX = docked ? px - 13 : 962;
  ctx.fillStyle = '#aeb9bf'; rr(ctx, 906, dy - 7, endX - 906, 14, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; for (let x = 912; x < endX; x += 10){ ctx.beginPath(); ctx.moveTo(x, dy - 7); ctx.lineTo(x, dy + 7); ctx.stroke(); }
  ctx.fillStyle = '#7f8c93'; ctx.beginPath(); ctx.arc(912, dy, 9, 0, 7); ctx.fill();
}
function drawGates(t){
  for (let i = 0; i < 3; i++){
    const cy = GATE_CY[i], dy = GATE_DY[i];
    if (i >= gates.length){ const u = UPS.find(u => u.id === 'gate'); ghost(ctx, 938, cy - 76, 164, 152, 'Gate B' + (i + 1), i === L('gate') ? fmt(cost(u)) + ' coins' : 'locked'); continue; }
    const g = gates[i];
    ctx.fillStyle = '#c6d4d0'; for (const oy of [-42, -26, 26, 42]) rr(ctx, 778, dy + oy - 5, 98, 10, 4), ctx.fill();
    ctx.fillStyle = '#9fb3ae'; for (let x = 790; x < 876; x += 14) for (const oy of [-42, -26, 26, 42]) ctx.fillRect(x, dy + oy - 5, 1, 10);
    ctx.fillStyle = '#1F7A8C'; rr(ctx, 889, dy + 14, 8, 16, 3); ctx.fill();
    ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(893, dy + 36, 5, 0, 7); ctx.fill();
    txt(ctx, g.name, 806, dy + 5, '#1F7A8C', 15, 'center', 800);
    const sub = g.state === 'boarding' ? `boarding ${g.seated}/${g.cap}` : g.state === 'away' ? 'next in ' + Math.max(0, Math.ceil(g.t)) + 's' : g.state;
    txt(ctx, sub, 806, dy + 17, '#5b6a73', 9, 'center', 700);
    const docked = g.state === 'boarding' || g.off < 40;
    bridge(g, dy, gatePx(g), docked && g.state !== 'away');
    if (g.state !== 'away') planeShape(ctx, gatePx(g), cy, 1, LIVERY[i]);
  }
  // arrival gate A1
  const a = arrival;
  if (!L('transfer')){ ghost(ctx, 938, ARR.cy - 76, 164, 152, 'A1 · Transfer Hub', lvl() >= 3 ? fmt(cost(UPS.find(u => u.id === 'transfer'))) + ' coins' : 'Lv 3'); }
  else {
    bridge(a, ARR.dy, PLANE_X + a.off, a.state === 'deplane' || a.off < 40);
    if (a.state !== 'away') planeShape(ctx, PLANE_X + a.off, ARR.cy, 1, LIVERY[3]);
    txt(ctx, 'A1', 880, ARR.dy + 22, '#6a4c93', 13, 'center', 800); txt(ctx, a.state === 'away' ? 'next in ' + Math.max(0, Math.ceil(a.t)) + 's' : 'ARRIVING', 880, ARR.dy + 34, '#5b6a73', 9, 'center', 700);
  }
}
function drawVeh(v){
  const c = ctx, w = v.w, h = v.h;
  c.save(); c.translate(v.x, v.y);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, -w / 2 + 3, -h / 2 + 3, w, h, 6); c.fill();
  c.fillStyle = v.col; rr(c, -w / 2, -h / 2, w, h, 6); c.fill();
  c.fillStyle = 'rgba(28,40,50,.85)'; rr(c, -w / 2 + 3, h / 2 - 15, w - 6, 9, 3); c.fill(); rr(c, -w / 2 + 3, -h / 2 + 5, w - 6, 6, 2); c.fill();
  if (v.type === 'bus' || v.type === 'van'){
    c.fillStyle = 'rgba(28,40,50,.75)'; const n = v.type === 'bus' ? 6 : 2;
    for (let k = 0; k < n; k++){ const yy = -h / 2 + 16 + k * ((h - 40) / n); c.fillRect(-w / 2 + 1, yy, 3, (h - 40) / n - 3); c.fillRect(w / 2 - 4, yy, 3, (h - 40) / n - 3); }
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
  const imp = p.st === 'q' && !p.noPat ? clamp(p.qt / patience(), 0, 1) : 0;
  const bob = S.settings.reduced ? 0 : Math.sin(t * 9 + p.ph) * 1.1;
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 5.5, 2.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b5236'; ctx.fillRect(p.x + 5, p.y, 4, 6);
  ctx.fillStyle = imp > .6 ? '#C8472F' : p.col; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f1c9a4'; ctx.beginPath(); ctx.arc(p.x, p.y - 5.5 + bob, 3.4, 0, 7); ctx.fill();
  if (imp > .8) txt(ctx, '!', p.x, p.y - 13, '#C8472F', 13, 'center', 900);
}
function runwayTraffic(t){
  const y = ((t * 55) % 1500) - 400;
  if (y > -90 && y < H + 90){ ctx.save(); ctx.translate(1164, y); ctx.rotate(Math.PI); planeShape(ctx, 0, 0, .46, '#C8472F'); ctx.restore(); }
  const y2 = 1250 - (((t * 45) + 600) % 1700);
  if (y2 > -90 && y2 < H + 90) planeShape(ctx, 1186, y2, .4, '#1F7A8C');
  const ty = ((t * 22) % 900) - 100;
  ctx.fillStyle = '#e8c65a'; rr(ctx, 1122, ty, 12, 16, 3); ctx.fill();
  ctx.fillStyle = '#c9d1d6'; for (let k = 1; k <= 2; k++){ rr(ctx, 1123, ty - k * 17, 10, 14, 2); ctx.fill(); }
}
function draw(t){
  if (!bg) buildBg();
  ctx.drawImage(bg, 0, 0);
  runwayTraffic(t);
  drawCheckin(t); drawSecurity(t); drawShops(); drawGates(t);
  for (const v of vehicles) drawVeh(v);
  for (const p of pax.slice().sort((a, b) => a.y - b.y)) drawPax(p, t);
  for (const f of floaters){ ctx.globalAlpha = clamp(f.life, 0, 1); txt(ctx, f.txt, f.x, f.y, f.col, 14, 'center', 800); }
  ctx.globalAlpha = 1;
  drawCabin(t);
}

/* ===== boarding strip: gate queue → jet bridge → cabin ===== */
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
  c.strokeStyle = 'rgba(0,0,0,.18)'; for (let x = 158; x < 250; x += 10){ c.beginPath(); c.moveTo(x, 76); c.lineTo(x, 104); c.stroke(); }
  txt(c, 'JET BRIDGE', 200, 70, '#6b7a86', 10);
  // fuselage
  c.fillStyle = '#fffdf8'; c.strokeStyle = '#a9b6bc'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(250, 8); c.lineTo(1050, 8); c.quadraticCurveTo(1190, 8, 1190, 90); c.quadraticCurveTo(1190, 172, 1050, 172); c.lineTo(250, 172); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e4ecee'; c.fillRect(256, 85, 920, 10);
  c.fillStyle = '#9ec6d0'; for (let x = 300; x < 1150; x += 40){ c.fillRect(x, 4, 18, 5); c.fillRect(x, 171, 18, 5); }
  c.fillStyle = '#F2A541'; c.fillRect(246, 78, 8, 24);
  const rows = (g.state === 'boarding' || g.state === 'departing') ? g.cap / 4 : planeRows();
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
  for (const p of pax) if (p.st === 'bridge' && p.gate === g) dot(150 + 100 * clamp((p.x - 902) / (gatePx(g) - 13 - 902), 0, 1), 90, p.col);
  for (const p of g.cab) if (p.cs !== 'seated'){
    dot(p.cx, p.cy, p.col);
    if (p.cs === 'stow'){ c.fillStyle = '#6b5236'; rr(c, p.cx - 5, p.cy - 20, 12, 8, 2); c.fill(); }
  }
  if (g.state !== 'boarding'){
    c.fillStyle = 'rgba(233,239,240,.8)'; c.fillRect(250, 10, 940, 160);
    const msg = g.state === 'away' ? `Waiting for next flight (${Math.max(0, Math.ceil(g.t))}s)` : g.state === 'arriving' ? 'Aircraft arriving at gate…' : 'Doors closed — pushing back';
    txt(c, msg, 700, 94, '#5b6a73', 16, 'center', 800);
  }
}
