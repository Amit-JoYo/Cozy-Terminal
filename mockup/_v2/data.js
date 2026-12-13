'use strict';
/* ===== helpers ===== */
const $ = s => document.querySelector(s);
const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const mmss = s => `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s`;
const KEY = 'cozy-terminal-mockup-v2';

const IC = {
  desk:'<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="9" rx="2"/><path d="M7 9V6h10v3"/></svg>',
  kiosk:'<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="15" rx="2"/><path d="M9 21h6M12 18v3"/></svg>',
  shield:'<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
  plane:'<svg viewBox="0 0 24 24"><path d="M10.2 21l1.8-6 4.2-2.2L21 8.5a1.6 1.6 0 0 0-2.3-2.3l-4.3 4.8-6.8-2-1.4 1.4 5 3-2 2.6-3-.4L5 16l3.5 1.5z"/></svg>',
  coin:'<svg viewBox="0 0 24 24" style="width:14px;height:14px;color:#c98a1a"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  bot:'<svg viewBox="0 0 24 24"><rect x="5" y="8" width="14" height="10" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01"/></svg>',
  cup:'<svg viewBox="0 0 24 24"><path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/></svg>',
  bag:'<svg viewBox="0 0 24 24"><path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0"/></svg>',
  bus:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M7 20v-3M17 20v-3"/></svg>',
  clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  link:'<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
};

/* ===== geometry ===== */
const W = 1200, H = 680;
const DOOR = {x:158, y:300};
const BAY_Y = [130, 300, 470];
const DESK_X = 335, DESK_Y = [90, 150, 210, 270, 330];
const KIOSK_Y = [420, 480, 540];
const LANE_X = 545, LANE_Y = [150, 300, 450];
const GATE_CY = [130, 280, 430], GATE_DY = GATE_CY.map(y => y - 35);
const ARR = {cy:590, dy:555};
const PLANE_X = 1020;
const SHOPS = [
  {id:'coffee', name:'Coffee Bar',    x:670, y:122, dir:1,  visit:.28, spend:6,  svc:2.4, col:'#8b5a3c', aw:'#f0d7b0', ic:'cup'},
  {id:'news',   name:'Gifts & News',  x:740, y:122, dir:1,  visit:.20, spend:5,  svc:2.0, col:'#2f6f8f', aw:'#cfe5ee', ic:'bag'},
  {id:'duty',   name:'Duty Free',     x:670, y:584, dir:-1, visit:.12, spend:26, svc:3.2, col:'#6a4c93', aw:'#e0d4f0', ic:'bag'},
  {id:'lounge', name:'Sky Lounge',    x:740, y:584, dir:-1, visit:.08, spend:42, svc:5.0, col:'#2e8b57', aw:'#cfe8d8', ic:'cup'}
];
const DAY_LEN = 120;

/* ===== build / unlock catalog ===== */
const UPS = [
  {id:'desk',    tab:'Check-in',  name:'Extra Check-in Desk',   eff:'+1 staffed desk',                                   base:150,  g:1.9, max:4, ic:'desk'},
  {id:'kiosk',   tab:'Check-in',  name:'Self-Service Kiosk',    eff:'+1 kiosk: no clerk, ~45% faster per passenger',     base:300,  g:1.8, max:3, ic:'kiosk', unlock:2},
  {id:'speedc',  tab:'Check-in',  name:'Faster Check-in',       eff:'-12% check-in time',                                base:120,  g:1.6, max:5, ic:'desk'},
  {id:'lane',    tab:'Security',  name:'Open Security Lane',    eff:'+1 security lane',                                  base:400,  g:2.0, max:2, ic:'shield'},
  {id:'scan',    tab:'Security',  name:'Faster Scanners',       eff:'-12% scan time',                                    base:260,  g:1.6, max:5, ic:'shield'},
  {id:'coffee',  tab:'Shops',     name:'Coffee Bar',            eff:'28% of passengers stop for ~6 coins',               base:700,  g:1,   max:1, ic:'cup'},
  {id:'news',    tab:'Shops',     name:'Gifts & News',          eff:'20% stop for ~5 coins',                             base:500,  g:1,   max:1, ic:'bag'},
  {id:'duty',    tab:'Shops',     name:'Duty Free',             eff:'12% stop for ~26 coins',                            base:1800, g:1,   max:1, ic:'bag',  unlock:3},
  {id:'lounge',  tab:'Shops',     name:'Sky Lounge',            eff:'8% stop for ~42 coins',                             base:3500, g:1,   max:1, ic:'cup',  unlock:4},
  {id:'gate',    tab:'Flights',   name:'Open Gate',             eff:'+1 gate: more flights at once',                     base:800,  g:2.2, max:2, ic:'plane'},
  {id:'sched',   tab:'Flights',   name:'Flight Schedule',       eff:'-15% wait between flights',                         base:400,  g:1.7, max:4, ic:'clock'},
  {id:'rows',    tab:'Flights',   name:'Larger Aircraft',       eff:'+1 cabin row (4 seats)',                            base:600,  g:1.8, max:3, ic:'plane', unlock:3},
  {id:'bus',     tab:'Flights',   name:'Airport Bus Line',      eff:'Buses bring groups of 7–12',                        base:900,  g:1,   max:1, ic:'bus',  unlock:2},
  {id:'transfer',tab:'Flights',   name:'Transfer Hub',          eff:'Connecting flights land every ~45s; 5–9 passengers skip check-in & security and shop more', base:2500, g:1, max:1, ic:'link', unlock:3},
  {id:'board',   tab:'Gates',     name:'Faster Gate Agents',    eff:'-15% boarding-pass scan time',                      base:230,  g:1.6, max:4, ic:'plane'},
  {id:'zones',   tab:'Gates',     name:'Boarding Zones',        eff:'Back-to-front boarding: fewer aisle jams',          base:700,  g:1,   max:1, ic:'plane', unlock:2},
  {id:'seats',   tab:'Gates',     name:'Comfy Seats',           eff:'+10% fares, +10% patience',                         base:350,  g:1.7, max:4, ic:'plane'},
  {id:'marshal', tab:'Automation',name:'Queue Marshal',         eff:'Groups pick the shortest queue',                    base:1500, g:1,   max:1, ic:'bot',  unlock:3}
];
const UP_TABS = ['Check-in', 'Security', 'Shops', 'Flights', 'Gates', 'Automation'];

/* ===== save state ===== */
const fresh = () => ({v:1, coins:40, lifePax:0, lifeCoins:0, day:1, dayT:0, up:{}, reports:[],
  today:{pax:0, coins:0, wait:0, missed:0}, sat:90, rate:0, savedAt:Date.now(),
  settings:{autosave:30, reduced:false, offline:false}});
function loadSave(){ try { const j = localStorage.getItem(KEY); return j ? JSON.parse(j) : null; } catch(e){ return null; } }
let S = loadSave() || fresh();
S = Object.assign(fresh(), S); S.settings = Object.assign(fresh().settings, S.settings);

/* ===== derived stats ===== */
const L = id => S.up[id] || 0;
const lvl = () => 1 + Math.floor(S.lifePax / 80);
const nDesks = () => 1 + L('desk'), nKiosks = () => L('kiosk'), nLanes = () => 1 + L('lane'), nGates = () => 1 + L('gate');
const checkT = () => 3.2 * Math.pow(.88, L('speedc'));
const scanT = () => 2.8 * Math.pow(.88, L('scan'));
const agentT = () => 1.0 * Math.pow(.85, L('board'));
const fareMul = () => 1 + .1 * L('seats');
const patience = () => 75 * (1 + .1 * L('seats'));
const planeRows = () => 3 + L('rows');
const gateWait = () => 4 * Math.pow(.85, L('sched'));
const cost = u => Math.round(u.base * Math.pow(u.g, L(u.id)) / 5) * 5;
const isBuilt = u => L(u.id) >= u.max;
