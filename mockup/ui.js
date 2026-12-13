'use strict';
/* ===== panels ===== */
let upTab = 'Check-in', tab = 'flow';
const CARD_DEFS = [['check', 'Check-in', 'desk'], ['sec', 'Security', 'shield'], ['shops', 'Shops', 'bag'], ['gate', 'Gates & boarding', 'plane'], ['arr', 'Transfer hub', 'link']];
$('#cards').innerHTML = CARD_DEFS.map(([k, l, ic]) =>
  `<div class="st"><div class="ic">${IC[ic]}</div><div class="meta"><b>${l}</b><small id="m-${k}"></small><div class="bar"><i id="f-${k}"></i></div></div><span class="badge" id="b-${k}">OK</span></div>`).join('');

function renderUpgrades(){
  $('#upTabs').innerHTML = UP_TABS.map(t => `<button class="tab ${t === upTab ? 'on' : ''}" data-t="${t}">${t}</button>`).join('');
  const body = $('#upBody');
  if (upTab === 'Automation' && lvl() < 3){
    body.innerHTML = `<div class="empty"><div class="ei">${IC.bot}</div><b>No automation unlocked yet</b><p>Reach Terminal Level 3 to hire your first dispatcher. (${S.lifePax}/160 passengers)</p></div>`;
    return;
  }
  body.innerHTML = '<div class="grid">' + UPS.filter(u => u.tab === upTab).map(u => {
    const l = L(u.id), locked = (u.unlock || 0) > lvl(), maxed = l >= u.max, one = u.max === 1;
    const badge = locked ? `<span class="badge neutral">Unlocks at Lv ${u.unlock}</span>` : maxed ? `<span class="badge">${one ? 'Built' : 'Maxed'}</span>` : '';
    const btn = maxed ? '' : `<button class="btn primary" data-buy="${u.id}" ${locked ? 'disabled' : ''}>${one ? 'Build' : 'Buy'} ${IC.coin} ${fmt(cost(u))}</button>`;
    return `<div class="card ${locked ? 'locked' : ''}"><div class="media">${locked ? IC.lock : IC[u.ic]}</div><h4>${u.name}</h4><p>${u.eff}</p><div class="row"><span>${one ? '' : `Lv ${l}/${u.max}`}</span>${badge}</div>${btn}</div>`;
  }).join('') + '</div>';
  refreshBuy();
}
function refreshBuy(){
  document.querySelectorAll('[data-buy]').forEach(b => {
    const u = UPS.find(x => x.id === b.dataset.buy);
    b.disabled = (u.unlock || 0) > lvl() || S.coins < cost(u);
  });
}
function buy(id){
  const u = UPS.find(x => x.id === id); if (!u) return;
  const c = cost(u);
  if (L(id) >= u.max || (u.unlock || 0) > lvl() || S.coins < c) return;
  S.coins -= c; S.up[id] = L(id) + 1; syncStations(); renderUpgrades();
  toast(u.max === 1 ? `${u.name} built!` : `${u.name} → level ${L(id)}`); save();
}
function renderReports(){
  const best = S.reports.reduce((m, r) => !m || r.coins > m.coins ? r : m, null);
  $('#rBest').textContent = best ? 'Day ' + best.day : '—';
  $('#rPax').textContent = fmt(S.lifePax); $('#rCoins').textContent = fmt(S.lifeCoins);
  $('#rBody').innerHTML = `<tr><td>${S.day} <span class="badge neutral">live</span></td><td>${S.today.pax}</td><td>${fmt(S.today.coins)}</td><td>${S.today.pax ? mmss(S.today.wait / S.today.pax) : '—'}</td><td>${S.today.missed}</td></tr>` +
    S.reports.map(r => `<tr><td>${r.day}</td><td>${r.pax}</td><td>${fmt(r.coins)}</td><td>${mmss(r.wait)}</td><td>${r.missed}</td></tr>`).join('');
}

/* ===== HUD ===== */
const stat = (per, busy, crit) => per >= crit ? ['Critical', 'bad'] : per >= busy ? ['Busy', 'warn'] : ['OK', ''];
function setCard(k, text, v, st, full){
  $('#m-' + k).textContent = text;
  const b = $('#b-' + k); b.textContent = st[0]; b.className = 'badge ' + st[1];
  const f = $('#f-' + k); f.style.width = clamp(v / full * 100, 3, 100) + '%';
  f.style.background = st[1] === 'bad' ? 'var(--bad)' : st[1] === 'warn' ? 'var(--warn)' : 'var(--ok)';
}
function rebuildCabTabs(){
  const el = $('#cabTabs'); if (el.dataset.n === String(gates.length) && el.dataset.s === String(cabSel)) return;
  el.dataset.n = gates.length; el.dataset.s = cabSel;
  el.innerHTML = gates.map((g, i) => `<button class="btn ${i === cabSel ? 'on' : ''}" data-cab="${i}">${g.name}</button>`).join(' ');
}
function updateHUD(){
  $('#kCoins').textContent = fmt(S.coins);
  $('#kRate').textContent = S.rate > 1 ? '+' + fmt(S.rate) + '/min' : '';
  $('#kPax').textContent = S.today.pax;
  $('#kWait').textContent = S.today.pax ? mmss(S.today.wait / S.today.pax) : '0m 00s';
  $('#kSat').textContent = Math.round(S.sat) + '%';
  $('#kDay').textContent = 'Day ' + S.day; $('#kLvl').textContent = 'Terminal Lv ' + lvl();
  $('#dayFill').style.width = (S.dayT / DAY_LEN * 100) + '%';
  if (!gates.length) return;

  const chkOpts = [chkPool].concat(kioskPools), nC = chkOpts.reduce((a, p) => a + p.srv.length, 0);
  const cq = chkOpts.reduce((a, p) => a + p.q.length, 0), sq = secPool.q.length, nL = secPool.srv.length;
  const hq = gates.reduce((a, g) => a + g.hall.length + g.gq.length, 0);
  const cr = chkPool.srv.length * 60 / checkT() + kioskPools.length * 60 / (checkT() * .55), sr = nL * 60 / scanT();
  const stC = stat(cq / nC, 5, 10), stS = stat(sq / nL, 5, 10), stG = stat(hq / gates.length, 14, 26);
  const kN = kioskPools.length;
  setCard('check', `${chkPool.srv.length} desk${chkPool.srv.length > 1 ? 's' : ''}${kN ? ' + ' + kN + ' kiosk' + (kN > 1 ? 's' : '') : ''} · ${cq} in line · ${Math.round(cr)}/min`, cq / nC, stC, 12);
  setCard('sec', `One shared line → ${nL} lane${nL > 1 ? 's' : ''} · ${sq} in line · ${Math.round(sr)}/min`, sq / nL, stS, 12);
  const sh = shops.length ? shops.map(s => `${s.def.name.split(' ')[0]} ${load(s)}`).join(' · ') : 'None built — see Build → Shops';
  const mq = shops.reduce((m, s) => Math.max(m, s.q.length), 0), stH = shops.length ? stat(mq, 3, 5) : ['—', 'neutral'];
  setCard('shops', sh, mq, stH, 6);
  setCard('gate', gates.map(g => `${g.name} ${g.state === 'boarding' ? g.seated + '/' + g.cap : g.state}`).join(' · ') + ` · ${hq} at gates`, hq / gates.length, stG, 30);
  setCard('arr', L('transfer') ? (arrival.state === 'away' ? `Next connecting flight in ${Math.max(0, Math.ceil(arrival.t))}s` : 'A1: ' + arrival.state) : 'Not built — see Build → Flights', L('transfer') ? 1 : 0, L('transfer') ? ['Active', ''] : ['—', 'neutral'], 1);
  const ranks = [['Check-in', cq / nC / 10, stC, 'add a desk or kiosk, or speed up check-in'], ['Security', sq / nL / 10, stS, 'open a lane or upgrade scanners'],
    ['The gate area', hq / gates.length / 26, stG, 'open a gate, buy a larger aircraft or speed up agents']].sort((a, b) => b[1] - a[1]);
  const w = ranks[0], next = UPS.filter(u => L(u.id) < u.max && (u.unlock || 0) <= lvl()).sort((a, b) => cost(a) - cost(b))[0];
  $('#tip').textContent = w[2][0] !== 'OK' ? `${w[0]} is ${w[2][0].toLowerCase()} — ${w[3]}.`
    : next ? `Smooth flow! Cheapest next build: ${next.name} (${fmt(cost(next))} coins).` : 'Everything built — nice airport!';

  const g = gates[cabSel] || gates[0]; rebuildCabTabs();
  $('#cabStatus').textContent = g.state === 'boarding' ? `Boarding ${g.seated}/${g.cap} seated · ${g.gq.length} in gate queue · ${g.hall.length} in hall` : `${g.name}: ${g.state}`;
  if (feedDirty){ feedDirty = false; $('#feed').innerHTML = feedLog.map(f => `<li><small>D${f.d} ${Math.floor(f.t / 60)}:${String(f.t % 60).padStart(2, '0')}</small>${f.msg}</li>`).join('') || '<li><small>—</small>Waiting for the first arrival…</li>'; }
  if (tab === 'up') refreshBuy();
  if (tab === 'rep') renderReports();
  $('#savedAt').textContent = 'Last saved: ' + Math.max(0, Math.round((Date.now() - S.savedAt) / 1000)) + ' seconds ago';
}

/* ===== save / settings ===== */
function save(){ S.savedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
let autoTimer;
function setAutosave(){ clearInterval(autoTimer); if (S.settings.autosave > 0) autoTimer = setInterval(save, S.settings.autosave * 1000); }
function showErr(msg){ $('#impErr').style.display = msg ? 'flex' : 'none'; $('#impMsg').textContent = msg || ''; }
function applySettingsUI(){ $('#sAuto').value = S.settings.autosave; $('#sMotion').value = S.settings.reduced ? 1 : 0; $('#sOffline').value = S.settings.offline ? 1 : 0; }
$('#sAuto').onchange = e => { S.settings.autosave = +e.target.value; setAutosave(); save(); };
$('#sMotion').onchange = e => { S.settings.reduced = e.target.value === '1'; save(); };
$('#sOffline').onchange = e => { S.settings.offline = e.target.value === '1'; save(); };
$('#bSave').onclick = () => { save(); toast('Game saved'); };
$('#bExport').onclick = () => { save(); $('#io').value = JSON.stringify(S); $('#io').select(); showErr(); };
$('#bImport').onclick = () => {
  try {
    const d = JSON.parse($('#io').value);
    if (typeof d !== 'object' || d === null || typeof d.v !== 'number') throw new Error('This file is not a Cozy Terminal save.');
    if (d.v > 1) throw new Error(`This save is from a newer game version (v${d.v}). This build supports up to v1.`);
    S = Object.assign(fresh(), d); S.settings = Object.assign(fresh().settings, S.settings);
    resetWorld(); applySettingsUI(); renderUpgrades(); renderReports(); save(); showErr(); toast('Save imported');
  } catch(e){ showErr(e.name === 'SyntaxError' ? 'The text is not valid save JSON.' : e.message); }
};
let resetArm = 0;
$('#bReset').onclick = e => {
  if (!resetArm){ resetArm = 1; e.target.textContent = 'Click again to confirm'; setTimeout(() => { resetArm = 0; e.target.textContent = 'Reset game'; }, 3000); return; }
  resetArm = 0; e.target.textContent = 'Reset game';
  S = fresh(); resetWorld(); applySettingsUI(); renderUpgrades(); renderReports(); save(); toast('Game reset');
};

/* ===== controls ===== */
let paused = false, speed = 1;
function setPause(v){ paused = v; $('#paused').style.display = v ? 'grid' : 'none'; $('#bPause span').textContent = v ? 'Resume' : 'Pause'; }
function setSpeed(n){ speed = n; document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === n)); }
$('#bPause').onclick = () => setPause(!paused);
document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { setSpeed(+b.dataset.speed); setPause(false); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'Space'){ e.preventDefault(); setPause(!paused); }
  if (e.key === '1') setSpeed(1); if (e.key === '2') setSpeed(2); if (e.key === '3') setSpeed(4);
});
$('#tabs').onclick = e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  tab = b.dataset.p;
  document.querySelectorAll('#tabs .tab').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + tab));
  if (tab === 'up') renderUpgrades(); if (tab === 'rep') renderReports();
};
$('#upTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b){ upTab = b.dataset.t; renderUpgrades(); } };
$('#upBody').onclick = e => { const b = e.target.closest('[data-buy]'); if (b) buy(b.dataset.buy); };
$('#cabTabs').onclick = e => { const b = e.target.closest('[data-cab]'); if (b){ cabSel = +b.dataset.cab; rebuildCabTabs(); } };
addEventListener('beforeunload', save);

/* ===== camera: drag to pan, wheel to zoom, minimap click, keys ===== */
const toCv = e => { const r = cv.getBoundingClientRect(); return {x:(e.clientX - r.left) * cv.width / r.width, y:(e.clientY - r.top) * cv.height / r.height}; };
const toWorld = p => ({x:cam.x + p.x / cam.z, y:cam.y + p.y / cam.z});
const inMini = p => { const m = MM(); return p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h; };
function miniJump(p){ const m = MM(); lookAt((p.x - m.x) / m.w * W, (p.y - m.y) / m.h * H); }
let drag = null;
cv.addEventListener('pointerdown', e => {
  const p = toCv(e); cv.setPointerCapture(e.pointerId);
  drag = inMini(p) ? {mini:true} : {x:p.x, y:p.y, cx:cam.x, cy:cam.y, moved:false};
  if (drag.mini) miniJump(p);
});
cv.addEventListener('pointermove', e => {
  if (!drag) return; const p = toCv(e);
  if (drag.mini){ miniJump(p); return; }
  if (Math.hypot(p.x - drag.x, p.y - drag.y) > 5) drag.moved = true;
  if (drag.moved){ cam.x = drag.cx - (p.x - drag.x) / cam.z; cam.y = drag.cy - (p.y - drag.y) / cam.z; clampCam(); cv.style.cursor = 'grabbing'; }
});
cv.addEventListener('pointerup', e => {
  const d = drag; drag = null; cv.style.cursor = '';
  if (!d || d.mini || d.moved) return;
  const w = toWorld(toCv(e));
  let best = -1, bd = 170;
  gates.forEach((g, i) => { const c = standC(g), dd = Math.hypot(w.x - c.x, (w.y - c.y) * .7); if (dd < bd){ bd = dd; best = i; } });
  if (best >= 0){ cabSel = best; rebuildCabTabs(); toast(`Boarding view: Gate ${gates[best].name}`); }
});
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const p = toCv(e), w = toWorld(p);
  cam.z = clamp(cam.z * Math.pow(1.0015, -e.deltaY), minZ(), 2);
  cam.x = w.x - p.x / cam.z; cam.y = w.y - p.y / cam.z; clampCam();
}, {passive:false});
const VIEWS = {home:[980, 750, .72], land:[560, 750, .9], term:[900, 750, 1.05], gates:[1850, 750, .78], rwy:[2480, 700, .62], all:[1400, 750, .01]};
const goView = k => { const v = VIEWS[k]; lookAt(v[0], v[1], v[2]); };
$('#camBar').onclick = e => { const b = e.target.closest('[data-view]'); if (b) goView(b.dataset.view); };
const held = {};
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  held[e.key.toLowerCase()] = true;
  if (e.key === '+' || e.key === '='){ const c = toWorld({x:VW / 2, y:VH / 2}); lookAt(c.x, c.y, cam.z * 1.15); }
  if (e.key === '-'){ const c = toWorld({x:VW / 2, y:VH / 2}); lookAt(c.x, c.y, cam.z / 1.15); }
  if (e.key === 'Home') goView('home');
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { held[e.key.toLowerCase()] = false; });
function panKeys(dt){
  const v = 700 * dt / cam.z, k = held;
  const dx = (k.arrowright || k.d ? 1 : 0) - (k.arrowleft || k.a ? 1 : 0), dy = (k.arrowdown || k.s ? 1 : 0) - (k.arrowup || k.w ? 1 : 0);
  if (dx || dy){ cam.x += dx * v; cam.y += dy * v; clampCam(); }
}
goView('home');

/* ===== boot ===== */
if (S.settings.offline && S.savedAt){
  const secs = Math.min((Date.now() - S.savedAt) / 1000, 1800), gain = Math.floor(S.rate / 60 * secs * .4);
  if (gain > 10){ S.coins += gain; S.lifeCoins += gain; setTimeout(() => toast(`Welcome back! Your airport earned ${fmt(gain)} coins while you were away.`), 600); }
}
syncStations(); applySettingsUI(); setAutosave(); renderUpgrades(); renderReports(); buildBg();
let last = performance.now(), acc = 0;
function frame(now){
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (!paused){ acc += dt * speed; let n = 0; while (acc >= .05 && n++ < 40){ step(.05); acc -= .05; } }
  panKeys(dt); draw(now / 1000);
  requestAnimationFrame(frame);
}
setInterval(updateHUD, 250); updateHUD();
requestAnimationFrame(frame);
window.__game = {get S(){ return S; }, step, setSpeed, buy, get gates(){ return gates; }, get pax(){ return pax; }, get vehicles(){ return vehicles; }, get planes(){ return planes; }, arrival, cam, lookAt, goView, get secPool(){ return secPool; }, get chkPool(){ return chkPool; }, resetWorld, fresh, setS(v){ S = v; }};
