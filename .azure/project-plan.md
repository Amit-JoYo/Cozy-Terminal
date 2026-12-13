# Project Plan

**Status**: Approved, in development (mockup v3 validated the look and flow)
**Created**: 2026-12-13
**Mode**: NEW

---

## 1. Project Overview

**Goal**: Cozy Terminal, an original 2D browser idle/management game where the player runs one small airport: passengers visibly flow through check-in, security, and gates, earn currency, unlock upgrades, and relieve bottlenecks, with pause/speed controls and local save/reset. It is a free prototype with no ads, no purchases, and release plans undecided. The project is designed so that every module is independently testable.

**App Type**: Frontend only (client-side game, no backend)

**API Login**: No

**Mode**: NEW

**Deployment Plan**: No deployment plan found

---

## 2. Frontend — Web App

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Runtime** | Node |
| **Framework** | Phaser 3 with React UI (Vite) |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |

> Phaser 3 renders the airport canvas and passenger movement; React renders menus, upgrades, reports, and settings. The simulation (queues, throughput, economy) is a pure TypeScript module with a fixed-step tick, kept independent of Phaser and React so it can be unit tested. Saves use browser `localStorage` (versioned schema, export/import as JSON). Offline earnings are in scope (see section 8). The mobile layout uses bottom tabs and sheets instead of routes. All art, names, copy, and layouts are original or appropriately licensed; no assets are copied from existing games.

---

## 3. Services Required

No Azure services are required. The game runs entirely in the browser with on-device saves, and no data store, backend, or sign-in is planned.

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|------------|---------------------|----------------------|----------------|

---

## 4. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|-----------|-----------|---------|
| Node.js | frontend | ✅ | v22.17.0 |
| npm | frontend | ✅ | 11.7.0 |

### Debug

| Tool | Service(s) | Installed | Version |
|------|-----------|-----------|---------|
| Chrome | frontend | ✅ | installed |

---

## 5. Design System & UI

**Component Library**: Fluent UI v9
**Style Direction**: Cozy, warm, softly rounded 2D "tiny terminal" look: cream paper-like panels, teal accents, and gentle shadows around a colorful top-down airport canvas. Friendly and readable at mobile and desktop sizes, with large touch targets.
**Typography**: Nunito, Segoe UI Variable, system-ui

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#1F7A8C` | Primary actions (Upgrade, Build), active nav tab, queue-OK highlights |
| `accent` | `#F2A541` | Coin and currency highlights, "Buy" emphasis, speed-control active state |
| `surface` | `#FBF6EC` | Page background and HUD panels (warm cream) |
| `text` | `#26323B` | Body text and numbers |
| `muted` | `#6B7A86` | Secondary labels, timestamps, locked-upgrade text |
| `border` | `#E4D9C3` | Panel outlines, dividers, card borders |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Airport | `/` | Main play view: live airport canvas, currency and satisfaction HUD, bottleneck queue list, pause and speed controls | `header, nav, kpi-row, two-column(main+card-list), action-bar` |
| Upgrades | `/upgrades` | Spend coins on check-in, security, gate, and automation improvements | `header, nav, tabs, grid, footer` |
| Daily Reports | `/reports` | Review each in-game day's passengers, earnings, waits, and missed flights | `header, nav, kpi-row, table, footer` |
| Settings & Saves | `/settings` | Autosave, audio, motion, offline-earnings preference, export/import/reset save | `header, nav, form, action-bar` |

> Implementation note: the four pages became panels in one screen. Desktop shows the map beside a tabbed side panel (Airport, Build, Airports, Stats, Settings). Mobile shows the map with a bottom tab bar and a bottom sheet, so nothing scrolls at page level. The routes below are not used.
> Preview state coverage: Airport and Upgrades (Gates tab) show data; Upgrades also shows an empty Automation tab; Daily Reports shows a loading skeleton; Settings & Saves shows an inline save-import error banner.

### Sample Content

```
Airport — HUD and bottlenecks (airport: "Pinewood Regional", Day 7):
KPIs: Coins 12,480 · Passengers today 342 · Avg wait 1m 48s · Satisfaction 87%
| Station          | Queue | Throughput | Status   |
| Check-in Desk 1  | 6     | 9/min      | Busy     |
| Security Lane A  | 14    | 5/min      | Critical |
| Gate B2 (to Lisbon) | 28/40 boarded | 12/min | OK |
| Baggage Belt 1   | 3     | 8/min      | OK       |
Controls: Pause · 1x · 2x · 4x (2x active) · Build

Upgrades — Gates tab (tabs: Check-in, Security, Gates, Automation):
| Upgrade             | Effect                      | Cost   | Level | State  |
| Open Gate B3        | +1 boarding gate            | 3,500  | 0/1   | Affordable soon |
| Comfy Seats         | +10% satisfaction in gates  | 600    | 1/3   | Available |
| Faster Boarding     | -15% boarding time          | 1,100  | 2/4   | Available |
| Gate Display Boards | Fewer missed flights        | 2,400  | 0/2   | Locked (Terminal Lv 3) |
Other tabs: Check-in — Extra Check-in Desk 450 (Lv 2/5), Self-Service Kiosk 1,200 (Lv 0/3); Security — Faster Scanners 900 (Lv 1/4), Open Security Lane B 2,800 (Lv 0/1)
Automation tab — empty: "No automation unlocked yet. Reach Terminal Level 3 to hire your first dispatcher."

Daily Reports — day summaries:
| Day | Passengers | Coins earned | Avg wait | Missed flights |
| 7   | 342        | 4,870        | 1m 48s   | 2              |
| 6   | 318        | 4,410        | 2m 05s   | 3              |
| 5   | 281        | 3,760        | 1m 32s   | 1              |
| 4   | 240        | 3,120        | 1m 15s   | 0              |
KPIs: Best day 7 · Total passengers 1,612 · Lifetime coins 21,940

Settings & Saves — Autosave every: 30 seconds · Music volume: 60% · Sound effects: 80% · Reduced motion: Off · Offline earnings: Off (undecided) · Save slot: "Pinewood Regional" · Last saved: 12 seconds ago
Error banner: "Couldn't import save — pinewood-backup.json is from a newer game version (v3)."
```

---

## 6. Project Structure

```
airport-idle/
├── .azure/project-plan.md
├── .gitignore
├── README.md
├── package.json                      ← Root workspace config
├── mockup/                           ← Earlier plain-JS prototype (reference only)
└── services/
    └── airport-idle-web/             ← Phaser 3 + React + Vite client
        ├── package.json, tsconfig.json, vite.config.ts, index.html
        ├── src/
        │   ├── main.tsx, App.tsx, styles.css
        │   ├── sim/                  ← Pure simulation: config, layout, stats, world, planes, flights
        │   ├── state/                ← Store, save/load with migrations, achievements
        │   ├── game/                 ← Phaser scene, background painter, live renderer, boarding view, audio
        │   └── ui/                   ← Header, Stage overlays, Status/Build/Airports/Stats/Settings panels
        └── tests/                    ← sim.test.ts, save.test.ts
```

---

## 7. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | — | — | No backend API; the client is a single-page app with routes `/`, `/upgrades`, `/reports`, and `/settings` | — | — | — |

---

## 8. Game Design Decisions (from mockup v3 review)

| # | Decision |
|---|----------|
| 1 | Each passenger randomly decides whether to shop (about 45%) and which shop. Shops have upgrades for quicker service and better quality (higher spend). |
| 2 | The game never ends. New airports (bigger, busier, each with a challenge trait) unlock over time. Coins are global across airports. Unlocked airports keep earning in the background at their last measured coins/min. |
| 3 | Transfer passengers do not skip security. Security has a Priority Lane upgrade: random passengers (about 15%) use it, and it pays a premium fee. |
| 4 | Passengers pay a fee at every station they pass (check-in, security, shop, gate). Every station has its own income upgrade. Income upgrades never reduce satisfaction. |
| 5 | The cabin / boarding view is in scope for the first release. |
| 6 | Audio is generic airport ambience and chimes, synthesized with Web Audio (no copied assets). |
| 7 | Fully playable on mobile: bottom tab bar, bottom sheets, no page-level scrolling, touch pan and pinch zoom. |
| 8 | Offline earnings: coins/min of every airport multiplied by the time away (capped at 12 hours, can be turned off). |
| 9 | Aircraft upgrades: bigger planes, better service, better food, and extra cabin classes. Each one raises fares. |
| 10 | Every upgrade carries a direct income boost on its station, on top of its main effect. |

Extras added: random events per airport (storms, VIP rush, staff break), per-airport goals with coin rewards, and achievements.

Round 3 decisions: (1) onboarding is delivered as on-map hints (speech bubbles anchored to the thing they explain, plus a banner when the target is off screen), shown once per save; (2) the drawn shapes became generated sprites (people with walk frames, vehicles, ground equipment, desks, lanes, shops, shaded aircraft), still original and replaceable by hand-drawn art later; (3) growth happens on a world map where airports are bought and visited. There are eight airports in an unlock tree (Pinewood, Harbor City, Lagoon Island, Summit Alpine, Frostgate, Sunport, Dragon Bay, Outback Junction), each with its own biome and challenge.

Architecture update: the pure TypeScript simulation (`src/sim`) is parametric over an airport definition (slot counts and layout), so every airport reuses the same engine. Phaser renders it, React renders the UI, and a small external store connects the two.

---

Round 4 decision: a second currency, diamonds, earned only by playing (daily challenges, a streak bonus and one-time airport trials; no purchases). Diamonds buy permanent perks and two consumables in the Diamond shop. Daily challenges are generated per real day from the player's income and kept in the save.

---

Round 5 decision: balance and depth. Airports differ in build slots and arrival channels; each station has Speed and Instant tracks up to level 50; arrival channels (taxi, minibus, bus, train, connecting flight) replace automatic demand growth and each has Frequency and Size tracks; Larger Aircraft upgrades change the aircraft model that arrives (regional, narrow-body, wide-body).

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, smoke-test the backend, and create the migrations
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready; it uses **azure-app-onboard** for architecture, cost estimation, IaC generation, provisioning, and health verification

## 10. Playtest build (current state)

- Frontend-only, deployed to GitHub Pages by GitHub Actions (tests + production smoke test before deploy).
- Languages: English and Hebrew with nikud (RTL), keyed by English text; see README.
- Tester tools: save backup, feedback issue link, error report, perf badge. Optional art pack in public/art.
- Balance was tuned with a progression bot (second airport after about an hour, full world tour in about six hours of focused play).

