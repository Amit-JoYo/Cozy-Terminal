'use strict';
const cv = $('#c'), ctx = cv.getContext('2d');
const cab = $('#cab'), cctx = cab.getContext('2d');
let bg = null;

function rr(c, x, y, w, h, r){ c.beginPath(); c.roundRect(x, y, w, h, r); }
function txt(c, t, x, y, col, size, align, weight){
  c.fillStyle = col || '#6B7A86'; c.font = `${weight || 700} ${size || 12}px system-ui,"Segoe UI",sans-serif`; c.textAlign = align || 'center'; c.fillText(t, x, y);
}
function sign(g, x, y, t, arrow){
  const w = g.measureText ? 0 : 0;
  g.font = '800 12px system-ui,sans-serif'; const tw = g.measureText(t).width + 28 + (arrow ? 14 : 0);
  g.fillStyle = 'rgba(0,0,0,.18)'; rr(g, x - tw / 2 + 2, y + 3, tw, 22, 5); g.fill();
  g.fillStyle = '#263544'; rr(g, x - tw / 2, y, tw, 22, 5); g.fill();
  g.fillStyle = '#f5c542'; g.textAlign = 'center'; g.fillText(t + (arrow ? '  ➜' : ''), x, y + 15);
  g.strokeStyle = '#7d8890'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - tw / 2 + 12, y); g.lineTo(x - tw / 2 + 12, y - 12); g.moveTo(x + tw / 2 - 12, y); g.lineTo(x + tw / 2 - 12, y - 12); g.stroke();
}

/* top-down airliner, nose up, door on the left at (-13,-35). Length ~140, span ~148 */
function planeShape(c, x, y, s, col){
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.10)'; c.beginPath(); c.ellipse(8, 10, 40, 74, 0, 0, 7); c.fill();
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

function buildBg(){
  bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  const g = bg.getContext('2d');
  // grass + road + sidewalk
  g.fillStyle = '#cdd8b6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#7e868e'; g.fillRect(10, 0, 106, H);
  g.fillStyle = '#6f777f'; g.fillRect(10, 0, 4, H); g.fillRect(112, 0, 4, H);
  g.setLineDash([16, 14]); g.strokeStyle = '#e8e4d4'; g.lineWidth = 2; g.beginPath(); g.moveTo(62, 0); g.lineTo(62, H); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  for (const by of BAY_Y){ g.strokeRect(68, by - 52, 44, 104); }
  g.fillStyle = '#ddd5c2'; g.fillRect(116, 0, 36, H);
  g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 1;
  for (let y = 0; y < H; y += 24){ g.beginPath(); g.moveTo(116, y); g.lineTo(150, y); g.stroke(); }
  for (const y of [40, 210, 390, 560, 640]){ g.fillStyle = '#7ea36b'; g.beginPath(); g.arc(130, y, 11, 0, 7); g.fill(); g.fillStyle = '#6b9059'; g.beginPath(); g.arc(128, y - 2, 6, 0, 7); g.fill(); }
  g.save(); g.translate(131, 300); g.rotate(-Math.PI / 2); g.fillStyle = '#1F7A8C'; rr(g, -42, -9, 84, 18, 4); g.fill(); txt(g, 'DEPARTURES', 0, 4, '#fff', 10, 'center', 800); g.restore();

  // terminal shell + floors
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(156, 20, 760, 656);
  g.fillStyle = '#b6ab93'; g.fillRect(150, 14, 756, 652);
  const zone = (x, w, col, line) => {
    g.fillStyle = col; g.fillRect(x, 22, w, 636);
    g.strokeStyle = line; g.lineWidth = 1;
    for (let xx = x; xx <= x + w; xx += 40){ g.beginPath(); g.moveTo(xx, 22); g.lineTo(xx, 658); g.stroke(); }
    for (let yy = 22; yy <= 658; yy += 40){ g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
  };
  zone(158, 242, '#e8edef', '#d4dcdf');
  zone(400, 200, '#e6e3d8', '#d6d2c4');
  zone(600, 180, '#f1e7d0', '#e5d9bb');
  zone(780, 118, '#d9e7e3', '#c7d9d4');
  g.fillStyle = 'rgba(31,122,140,.06)'; g.fillRect(780, 22, 118, 636);
  g.fillStyle = 'rgba(38,50,59,.07)'; g.fillRect(158, 22, 740, 12); g.fillRect(158, 646, 740, 12);
  // centre aisle runner through the concourse
  g.fillStyle = 'rgba(31,122,140,.10)'; g.fillRect(600, 250, 180, 100);
  g.strokeStyle = 'rgba(31,122,140,.25)'; g.setLineDash([8, 8]); g.strokeRect(606, 256, 168, 88); g.setLineDash([]);

  // glass facade (left) with sliding doors
  g.fillStyle = 'rgba(150,204,220,.9)'; g.fillRect(150, 14, 9, 652);
  g.strokeStyle = '#8aa7b1'; g.lineWidth = 1; for (let y = 14; y < 666; y += 36){ g.beginPath(); g.moveTo(150, y); g.lineTo(159, y); g.stroke(); }
  g.fillStyle = '#f2f2ec'; g.fillRect(148, 266, 13, 68); g.fillStyle = '#F2A541'; g.fillRect(148, 264, 13, 3); g.fillRect(148, 333, 13, 3);
  // glass wall (right) with gate doors
  g.fillStyle = 'rgba(150,204,220,.75)'; g.fillRect(898, 14, 9, 652);
  for (const dy of GATE_DY.concat([ARR.dy])){ g.fillStyle = '#d9e7e3'; g.fillRect(897, dy - 14, 11, 28); g.fillStyle = '#F2A541'; g.fillRect(897, dy - 15, 11, 2); g.fillRect(897, dy + 13, 11, 2); }

  // hanging signs
  sign(g, 245, 26, 'CHECK-IN'); sign(g, 470, 26, 'SECURITY', true); sign(g, 690, 26, 'SHOPS & CAFÉS'); sign(g, 835, 26, 'GATES', true);
  // plants & benches decor
  for (const [x, y] of [[176, 44], [176, 640], [392, 640], [392, 44], [600, 640], [600, 44]]){ g.fillStyle = '#b8977a'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = '#5f9a55'; g.beginPath(); g.arc(x, y - 3, 7, 0, 7); g.fill(); }

  // apron
  g.fillStyle = '#5b656e'; g.fillRect(907, 0, 293, H);
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; for (let y = 0; y < H; y += 34){ g.beginPath(); g.moveTo(907, y); g.lineTo(1200, y); g.stroke(); }
  for (const cy of GATE_CY.concat([ARR.cy])){
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(938, cy - 76, 164, 152);
    g.strokeStyle = '#e8c65a'; g.lineWidth = 2; g.beginPath(); g.moveTo(PLANE_X, cy - 70); g.lineTo(PLANE_X, cy + 70); g.stroke();
  }
  g.strokeStyle = '#e8c65a'; g.lineWidth = 3; g.setLineDash([18, 12]); g.beginPath(); g.moveTo(1128, 0); g.lineTo(1128, H); g.stroke(); g.setLineDash([]);
  // runway
  g.fillStyle = '#3d444b'; g.fillRect(1146, 0, 54, H);
  g.strokeStyle = '#eee'; g.lineWidth = 3; g.setLineDash([26, 20]); g.beginPath(); g.moveTo(1173, 0); g.lineTo(1173, H); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#e9e9e9'; for (let y = 6; y < H; y += 120){ for (let k = 0; k < 4; k++) g.fillRect(1152 + k * 10, y, 5, 26); }
  g.fillStyle = '#f5c542'; for (let y = 10; y < H; y += 40){ g.beginPath(); g.arc(1148, y, 2, 0, 7); g.fill(); g.beginPath(); g.arc(1198, y, 2, 0, 7); g.fill(); }
  // gate labels on apron
  for (let i = 0; i < 3; i++) txt(g, 'B' + (i + 1), 960, GATE_CY[i] + 90 > 650 ? 0 : GATE_CY[i] + 68, 'rgba(255,255,255,.7)', 12);
  txt(g, 'A1', 960, ARR.cy + 68, 'rgba(255,255,255,.7)', 12);
  // control tower
  g.fillStyle = '#8b949b'; g.beginPath(); g.arc(1110, 644, 20, 0, 7); g.fill();
  g.fillStyle = '#c9d1d6'; g.beginPath(); g.arc(1110, 644, 14, 0, 7); g.fill();
  g.fillStyle = '#7ab8c9'; g.beginPath(); g.arc(1110, 644, 8, 0, 7); g.fill();
}
