'use strict';
const cv = $('#c'), ctx = cv.getContext('2d');
const cab = $('#cab'), cctx = cab.getContext('2d');
let bg = null, mini = null;

function rr(c, x, y, w, h, r){ c.beginPath(); c.roundRect(x, y, w, h, r); }
function txt(c, t, x, y, col, size, align, weight){
  c.fillStyle = col || '#6B7A86'; c.font = `${weight || 700} ${size || 12}px system-ui,"Segoe UI",sans-serif`; c.textAlign = align || 'center'; c.fillText(t, x, y);
}
function sign(g, x, y, t){
  g.font = '800 13px system-ui,sans-serif'; const tw = g.measureText(t).width + 26;
  g.fillStyle = 'rgba(0,0,0,.18)'; rr(g, x - tw / 2 + 2, y + 3, tw, 22, 5); g.fill();
  g.fillStyle = '#263544'; rr(g, x - tw / 2, y, tw, 22, 5); g.fill();
  g.fillStyle = '#f5c542'; g.textAlign = 'center'; g.fillText(t, x, y + 16);
}
function line(g, pts, w, col, dash){
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []);
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.setLineDash([]);
}
let seed = 11; const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* top-down airliner, nose up at heading 0, door front-left at (-13,-35). Length ~144, span ~148 */
function planeShape(c, x, y, s, col, hdg, alt){
  alt = alt || 0; const k = s * (1 + alt * .45);
  c.save(); c.translate(x + 6 + alt * 80, y + 8 + alt * 80); c.rotate(hdg || 0); c.scale(s, s);
  c.fillStyle = `rgba(0,0,0,${.16 - alt * .08})`; c.beginPath(); c.ellipse(0, 0, 13, 72, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(-74, 26); c.lineTo(0, -14); c.lineTo(74, 26); c.lineTo(0, 10); c.fill();
  c.restore();
  c.save(); c.translate(x, y); c.rotate(hdg || 0); c.scale(k, k);
  c.fillStyle = '#eef2f3'; c.strokeStyle = '#8fa0a8'; c.lineWidth = 1.4;
  for (const m of [-1, 1]){
    c.beginPath(); c.moveTo(12 * m, -12); c.lineTo(74 * m, 20); c.lineTo(74 * m, 32); c.lineTo(12 * m, 10); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(10 * m, 50); c.lineTo(34 * m, 64); c.lineTo(34 * m, 70); c.lineTo(10 * m, 62); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#c4ced2'; rr(c, m * 40 - 5, 12, 10, 20, 4); c.fill(); c.fillStyle = '#eef2f3';
  }
  c.fillStyle = '#fbfcfc';
  c.beginPath(); c.moveTo(-13, -40); c.quadraticCurveTo(-13, -68, 0, -70); c.quadraticCurveTo(13, -68, 13, -40); c.lineTo(13, 52);
  c.quadraticCurveTo(13, 74, 0, 74); c.quadraticCurveTo(-13, 74, -13, 52); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = col; c.fillRect(-13, 44, 26, 12); c.fillRect(-2, -34, 4, 78);
  c.fillStyle = '#6fa9ba'; c.beginPath(); c.moveTo(-8, -54); c.quadraticCurveTo(0, -62, 8, -54); c.lineTo(6, -47); c.lineTo(-6, -47); c.fill();
  c.fillStyle = '#a8cdd7'; for (let y2 = -38; y2 < 42; y2 += 8){ c.fillRect(-10, y2, 3, 4); c.fillRect(7, y2, 3, 4); }
  c.fillStyle = '#F2A541'; c.fillRect(-15, -39, 4, 10);
  c.restore();
}
function tree(g, x, y, r){
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.arc(x + 4, y + 5, r, 0, 7); g.fill();
  g.fillStyle = '#6f9a5c'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = '#86b070'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .55, 0, 7); g.fill();
}
function snakeTape(g, h, len, sp, rows){
  for (let r = 0; r < rows; r++){
    const y = h.y + r * 17 + 8.5, x1 = h.x + 9, x0 = h.x - (len - 1) * sp - 9, gap = 22;
    const a = r % 2 ? x0 : x0 + gap, b = r % 2 ? x1 - gap : x1;
    line(g, [[a, y], [b, y]], 2, 'rgba(196,84,90,.55)');
    g.fillStyle = '#8a939a'; for (let x = a; x <= b + 1; x += (b - a) / 3){ g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  }
}

function buildBg(){
  bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  const g = bg.getContext('2d'); seed = 11;
  g.fillStyle = '#c9d6ae'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++){ g.fillStyle = srand() < .5 ? '#c1cfa4' : '#d2dfb9'; g.beginPath(); g.ellipse(srand() * W, srand() * H, 6 + srand() * 18, 3 + srand() * 8, 0, 0, 7); g.fill(); }

  // ---- landside: parking, road, curb ----
  g.fillStyle = '#8e959b'; rr(g, 20, 110, 190, 1300, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
  for (let y = 130; y < 1390; y += 26) for (const x of [30, 130]){ g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y); g.stroke();
    if (srand() < .62){ g.fillStyle = ['#c8472f', '#3d405b', '#2f6f8f', '#e8e8e2', '#6b8e5a', '#8c8c8c'][Math.floor(srand() * 6)]; rr(g, x + 12, y + 4, 44, 18, 4); g.fill();
      g.fillStyle = 'rgba(28,40,50,.6)'; g.fillRect(x + 18, y + 6, 8, 14); } }
  g.fillStyle = '#2f6fb0'; rr(g, 98, 70, 34, 34, 6); g.fill(); txt(g, 'P', 115, 96, '#fff', 24, 'center', 900);
  g.fillStyle = '#7b838b'; g.fillRect(228, 0, 154, H);
  g.fillStyle = '#6a7279'; g.fillRect(228, 0, 4, H); g.fillRect(378, 0, 4, H);
  line(g, [[305, 0], [305, H]], 2, '#e8e4d4', [16, 14]);
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; for (const by of BAY_Y){ g.strokeRect(316, by - 60, 56, 120); txt(g, 'DROP-OFF', 344, by + 74, 'rgba(255,255,255,.6)', 9); }
  for (const cy of [250, 1250]) for (let x = 236; x < 376; x += 14){ g.fillStyle = '#e9e6da'; g.fillRect(x, cy - 16, 8, 32); }
  g.fillStyle = '#ddd5c2'; g.fillRect(382, 220, 38, 1060);
  g.fillStyle = 'rgba(31,122,140,.22)'; g.fillRect(368, 330, 52, 840);
  g.fillStyle = '#7d8890'; for (let y = 350; y < 1170; y += 80) g.fillRect(372, y, 4, 4);
  // bus station & rental lot above the terminal
  g.fillStyle = '#8e959b'; rr(g, 450, 150, 360, 130, 10); g.fill(); txt(g, 'CAR RENTAL', 630, 140, '#5b6a73', 12, 'center', 800);
  for (let x = 470; x < 790; x += 32){ g.fillStyle = ['#f4f4f0', '#3d405b', '#c8472f'][Math.floor(srand() * 3)]; rr(g, x, 175, 20, 38, 4); g.fill(); rr(g, x, 220, 20, 38, 4); g.fill(); }
  g.fillStyle = '#7b838b'; rr(g, 880, 160, 460, 110, 12); g.fill(); txt(g, 'BUS & SHUTTLE STATION', 1110, 150, '#5b6a73', 12, 'center', 800);
  for (let x = 910; x < 1320; x += 100){ g.fillStyle = 'rgba(31,122,140,.5)'; g.fillRect(x, 240, 70, 14); g.fillStyle = '#1F7A8C'; rr(g, x + 4, 180, 30, 52, 5); g.fill(); }

  // ---- airside pavement, stands, taxiways ----
  g.fillStyle = '#a3abb1'; g.fillRect(1400, 190, 1030, 1120);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
  for (let x = 1400; x < 2430; x += 40){ g.beginPath(); g.moveTo(x, 190); g.lineTo(x, 1310); g.stroke(); }
  for (let y = 190; y < 1310; y += 40){ g.beginPath(); g.moveTo(1400, y); g.lineTo(2430, y); g.stroke(); }
  const tw = pts => { line(g, pts, 66, '#646c73'); line(g, pts, 60, '#717980'); };
  tw([[1440, 250], [2520, 250]]); tw([[1440, 1250], [2520, 1250]]);
  tw([[1480, 410], [2360, 410], [2360, 1090], [1480, 1090]]);
  tw([[2520, 1250], [2520, 150], [2630, 105], [2680, 150]]);
  tw([[2680, 620], [2600, 750], [2360, 750]]);
  for (const s of STANDS.concat([A1])){
    const top = s.top, sy = top ? 440 : 840, d = top ? 1 : -1;
    g.fillStyle = '#b9c0c4'; g.fillRect(s.gx - 115, sy, 230, 220);
    g.strokeStyle = '#c8472f'; g.lineWidth = 2; g.setLineDash([10, 6]); g.strokeRect(s.gx - 112, sy + 3, 224, 214); g.setLineDash([]);
    line(g, [[s.gx, my(s, 410)], [s.gx, my(s, 632)]], 2.5, '#e8c65a');
    line(g, [[s.gx - 10, my(s, 634)], [s.gx + 10, my(s, 634)]], 4, '#e8c65a');
    line(g, [[s.gx, my(s, 410)], [s.gx - 40, my(s, 300)], [s.gx - 70, my(s, 250)]], 2, 'rgba(232,198,90,.5)', [8, 8]);
    txt(g, s.name, s.gx - 80, my(s, top ? 470 : 470) + (top ? 8 : 4), 'rgba(255,255,255,.85)', 22, 'center', 900);
  }
  for (const pts of [[[1440, 250], [2520, 250]], [[1440, 1250], [2520, 1250]], [[1480, 410], [2360, 410], [2360, 1090], [1480, 1090]],
    [[2520, 1250], [2520, 150], [2630, 105], [2680, 150]], [[2680, 620], [2600, 750], [2360, 750]]]) line(g, pts, 2.5, '#e8c65a');

  // ---- runway 18/36 ----
  const RX = TW.rx;
  g.fillStyle = '#3b4249'; g.fillRect(RX - 40, 30, 80, 1440);
  line(g, [[RX - 34, 30], [RX - 34, 1470]], 2, '#e9e9e9'); line(g, [[RX + 34, 30], [RX + 34, 1470]], 2, '#e9e9e9');
  line(g, [[RX, 150], [RX, 1350]], 3, '#eee', [30, 22]);
  for (const ty of [44, 1412]) for (let k = 0; k < 8; k++){ g.fillStyle = '#e9e9e9'; g.fillRect(RX - 32 + k * 8.4, ty, 5, 44); }
  txt(g, '18', RX, 124, '#e9e9e9', 22, 'center', 900);
  g.save(); g.translate(RX, 1376); g.rotate(Math.PI); txt(g, '36', 0, 0, '#e9e9e9', 22, 'center', 900); g.restore();
  for (const ty of [220, 290, 1210, 1280]){ g.fillStyle = '#e9e9e9'; g.fillRect(RX - 26, ty, 10, 36); g.fillRect(RX + 16, ty, 10, 36); }
  g.fillStyle = '#f5c542'; for (let y = 40; y < 1470; y += 46){ g.beginPath(); g.arc(RX - 42, y, 2.2, 0, 7); g.fill(); g.beginPath(); g.arc(RX + 42, y, 2.2, 0, 7); g.fill(); }
  g.save(); g.translate(RX + 75, 760); g.rotate(Math.PI / 2); txt(g, 'RUNWAY 18 / 36', 0, 0, 'rgba(60,70,60,.45)', 26, 'center', 900); g.restore();

  // ---- terminal building ----
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(420, 336, 994, 848);
  g.fillStyle = '#8f8572'; g.fillRect(412, 322, 996, 856);
  const zone = (x0, x1, col, ln) => {
    g.fillStyle = col; g.fillRect(x0, TERM.y0, x1 - x0, TERM.y1 - TERM.y0);
    g.strokeStyle = ln; g.lineWidth = 1;
    for (let x = x0; x <= x1; x += 40){ g.beginPath(); g.moveTo(x, TERM.y0); g.lineTo(x, TERM.y1); g.stroke(); }
    for (let y = TERM.y0; y <= TERM.y1; y += 40){ g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  };
  zone(420, ZONE.chk, '#e8edef', '#d4dcdf'); zone(ZONE.chk, ZONE.sec, '#e6e3d8', '#d6d2c4'); zone(ZONE.sec, TERM.x1, '#f1e7d0', '#e5d9bb');
  g.fillStyle = '#8f8572'; g.fillRect(ZONE.chk - 3, TERM.y0, 6, 120); g.fillRect(ZONE.chk - 3, 1050, 6, 120);
  g.fillStyle = 'rgba(150,204,220,.85)';
  for (let i = 0; i <= LANE_Y.length; i++){ const y0 = i ? LANE_Y[i - 1] + 28 : TERM.y0, y1 = i < LANE_Y.length ? LANE_Y[i] - 4 : TERM.y1; g.fillRect(ZONE.sec - 3, y0, 6, y1 - y0); }
  g.fillStyle = 'rgba(150,204,220,.9)'; g.fillRect(414, TERM.y0, 8, TERM.y1 - TERM.y0);
  for (const dy of DOORS){ g.fillStyle = '#f2f2ec'; g.fillRect(412, dy - 26, 12, 52); g.fillStyle = '#F2A541'; g.fillRect(412, dy - 28, 12, 3); g.fillRect(412, dy + 25, 12, 3); }
  // check-in island + snake lines
  g.fillStyle = '#9aa5ab'; rr(g, CHK_X + 22, 520, 12, 320, 4); g.fill();
  g.fillStyle = '#c9d1d6'; rr(g, CHK_X + 4, 520, 16, 320, 4); g.fill();
  snakeTape(g, CHK_HEAD, 8, 16, 8); snakeTape(g, SEC_HEAD, 8, 15, 14);
  // plaza tables
  for (const ty of [575, 640, 860, 925]) for (let x = 1160; x < 1390; x += 58){
    g.fillStyle = '#d8c9a8'; g.beginPath(); g.arc(x, ty, 11, 0, 7); g.fill();
    g.fillStyle = '#b9a47c'; for (const a of [0, 1.57, 3.14, 4.71]){ g.beginPath(); g.arc(x + Math.cos(a) * 16, ty + Math.sin(a) * 16, 4, 0, 7); g.fill(); }
  }
  for (const [x, y] of [[440, 350], [440, 1150], [800, 350], [800, 1150], [1130, 700], [1130, 800], [1385, 520], [1385, 980]]){
    g.fillStyle = '#b8977a'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#5f9a55'; g.beginPath(); g.arc(x, y - 3, 8, 0, 7); g.fill(); }

  // ---- pier with holdrooms ----
  g.fillStyle = 'rgba(0,0,0,.14)'; rr(g, 1404, PIER.y0 + 8, PIER.x1 - 1396, 180, 60); g.fill();
  g.fillStyle = '#dfe9e6'; rr(g, 1396, PIER.y0, PIER.x1 - 1396, 180, [0, 60, 60, 0]); g.fill();
  g.strokeStyle = 'rgba(150,204,220,.95)'; g.lineWidth = 6; rr(g, 1396, PIER.y0, PIER.x1 - 1396, 180, [0, 60, 60, 0]); g.stroke();
  g.fillStyle = '#c9dbd6'; g.fillRect(1400, PC - 12, PIER.x1 - 1440, 24);
  for (const y of [PC - 9, PC + 3]){ g.fillStyle = '#9fb3ae'; g.fillRect(1500, y, 640, 6); }
  for (const s of STANDS.concat([A1])){
    for (let r = 0; r < 3; r++){ const a = hallSlot(s, r * 10), b = hallSlot(s, r * 10 + 9);
      g.fillStyle = '#c6d4d0'; rr(g, Math.min(a.x, b.x) - 6, a.y - 5, Math.abs(b.x - a.x) + 12, 10, 4); g.fill(); }
    const c = P(s, 50, -50); g.fillStyle = '#1F7A8C'; rr(g, c.x - 7, c.y - 9, 14, 18, 3); g.fill();
    const r0 = rotPt(s); g.fillStyle = '#7f8c93'; g.beginPath(); g.arc(r0.x, r0.y, 10, 0, 7); g.fill();
  }
  // ---- signs, decor, labels ----
  sign(g, 620, 336, 'CHECK-IN'); sign(g, 965, 336, 'SECURITY'); sign(g, 1255, 520, 'SHOPS & DINING'); sign(g, 1450, 625, 'GATES B1–B5  ➜');
  g.fillStyle = '#1F7A8C'; rr(g, 386, 700, 18, 100, 4); g.fill();
  g.save(); g.translate(395, 750); g.rotate(-Math.PI / 2); txt(g, 'DEPARTURES', 0, 4, '#fff', 11, 'center', 800); g.restore();
  g.fillStyle = '#7a8086'; g.fillRect(1520, 1350, 340, 120); g.fillStyle = '#8f969c'; g.fillRect(1520, 1350, 340, 18); txt(g, 'HANGAR', 1690, 1420, '#e9ecee', 18, 'center', 900);
  for (const x of [2010, 2070, 2130]){ g.fillStyle = '#dfe3e6'; g.beginPath(); g.arc(x, 1410, 24, 0, 7); g.fill(); g.strokeStyle = '#a9b1b6'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#8b949b'; g.beginPath(); g.arc(2330, 1400, 26, 0, 7); g.fill(); g.fillStyle = '#7ab8c9'; g.beginPath(); g.arc(2330, 1400, 16, 0, 7); g.fill();
  txt(g, 'TOWER', 2330, 1446, '#5b6a73', 11, 'center', 800);
  txt(g, 'PARKING', 115, 1440, '#5b6a73', 13, 'center', 900);
  for (let i = 0; i < 70; i++){ const x = srand() * W, y = srand() * H;
    if ((x > 200 && x < 420) || (x > 410 && x < 1410 && y > 130 && y < 1190) || (x > 1390 && x < 2760 && y > 20 && y < 1330) || (x < 215 && y > 100 && y < 1420)) continue;
    tree(g, x, y, 10 + srand() * 10); }

  mini = document.createElement('canvas'); mini.width = 240; mini.height = Math.round(240 * H / W);
  mini.getContext('2d').drawImage(bg, 0, 0, mini.width, mini.height);
}
