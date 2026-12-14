# Cozy Terminal

A cozy browser idle game about running airports. Passengers arrive by car, taxi, shuttle and bus, walk through check-in, security, shops and gates, board planes, and pay a fee at every station. Spend coins on upgrades, then unlock bigger airports. Coins are shared between airports.

Frontend only: TypeScript, Phaser 3 (map, camera, planes), React with Fluent UI v9 (menus), Vite, vitest. Saves live in `localStorage`. No backend, no Azure services.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (simulation, economy, saves, offline earnings)
npm run build    # type check and production build in services/airport-idle-web/dist
```

## Layout

| Path | What it holds |
|------|---------------|
| `services/airport-idle-web/src/sim` | Pure simulation, no Phaser or React: airport definitions and upgrade catalog (`config.ts`), generated layouts (`layout.ts`), queues and passengers (`world.ts`), plane paths (`planes.ts`), gates and boarding (`flights.ts`), income maths (`stats.ts`) |
| `services/airport-idle-web/src/state` | Save, versioned migrations and import validation (`save.ts`), the game store (`store.ts`), achievements |
| `services/airport-idle-web/src/game` | Phaser scene and camera (`scene.ts`), background painting (`paint.ts`), live drawing (`render.ts`), boarding view (`cabin.ts`), generated audio (`audio.ts`) |
| `services/airport-idle-web/src/ui` | React panels: header, status, build, airports, stats, settings, stage overlays |
| `mockup/` | The earlier plain-JS prototype, kept for reference |
| `.azure/project-plan.md` | Project plan and game design decisions |

## Game rules in short

- One shared snake line feeds every check-in desk and every security lane. An optional Priority Lane takes about 15% of passengers.
- About 45% of passengers shop. Shops can be upgraded for faster service and better quality.
- Every station pays a fee per passenger. Every upgrade also raises the income of its station.
- Connecting flights bring passengers who skip check-in but still go through security.
- Aircraft upgrades: larger planes, cabin service, inflight food, business and first class.
- Offline earnings: each airport's last coins per minute times the time away (up to 12 hours).
- Random events per airport: storms, rush hours and staff breaks.
- Each airport differs in desks, lanes, gates, shops and which arrival channels it supports. Every station has two 50-level tracks: Speed (-4% service time per level) and Instant (+1% chance per level, capped at 50%, to finish at once).
- Arrivals are the demand lever: taxis from the start, then minibuses, buses, trains and connecting flights, each with Frequency and Size upgrade tracks. Larger Aircraft upgrades bring regional, narrow-body and wide-body planes.
- Performance and looks: passengers share one texture atlas, labels and sprites only update when they change, the sim avoids O(n^2) lookups, Phaser and the world map load on demand, and the canvas renders at the device pixel ratio (capped at 2, with an automatic fallback and a Settings switch). A slow day/night cycle (4 game days) adds dusk tints, warm lights at stations and cars, and aircraft navigation lights.
- On-map hints teach the game as you play: a short guided tour, then bubbles that point at long lines, new unlocks and events. Each hint shows once.
- Daily challenges (three a day, sized to your income, with a streak bonus) and one-time airport trials pay diamonds. Diamonds buy special upgrades: income, shop and priority boosts, patience, lucky fares, offline earnings, 8x speed, an automatic Airport Manager, plus Time Warp and Double Income.
- The World map is where the empire grows: eight airports on an unlock tree, each with its own biome, size and challenge.
- Every airport has its own floor plan (`src/sim/layout.ts`): a straight pier, two or three parallel piers (gates B, C and D, sharing the taxi lanes between them), a round hub with the aircraft parked all round it (Sunport) or a crescent concourse round a lagoon (Lagoon Island), and check-in and security either as one block or split into two islands around one shared queue. The terminal grows taller when a hall has many desks, bag counters and lanes.
- Baggage drop sits between check-in and security: about 55% of passengers check a bag once a counter is built (Check-in tab: counters, speed, instant, fees). Baggage claim serves connecting flights: about 40% of those passengers end their trip, collect a bag below the last security lane and leave by the arrivals door (Arrivals tab, needs the Transfer Hub).
- Every landing deplanes before it boards: arriving passengers collect their bags at the claim hall (each belt serves eight people at once, they only wait for the bag) and pay, or walk out when there is no claim. Flights have numbers and cities, shown on a departures and an arrivals board on the terminal wall and in the Airport tab.
- International flights (Gates tab): build the International Terminal once every regular gate is open, then open international gates (I1, I2...): wide-body jets with twice the seats, 2.4x fares and a longer wait between flights.
- Decor (Build > Decor): potted plants, fountains, statues and aquariums on spots in the plaza. Each piece adds income, patience in every line and satisfaction.
- Languages: English and Hebrew with full nikud (vowel marks) so kids can read it. The page flips to right-to-left, the first visit follows the browser language, and there is a language button in the header. All text goes through `t('English text')` (`src/i18n`); the Hebrew dictionary is split by area in `src/i18n/he.*.ts`, and `tests/i18n.test.ts` fails when a key is missing, a word lacks nikud, or a placeholder is lost. The Hebrew was written by an AI and should be reviewed by a native speaker.
- Testers: Settings has save backup and restore (copy, download, restore from file or text), a "Send feedback" button that opens a prefilled GitHub issue with build and device details, "Copy details", and a performance badge. A crash screen offers the same report.
- Optional art: drop PNGs into `services/airport-idle-web/public/art/` to replace generated sprites; see `services/airport-idle-web/docs/ART-PACK.md` for names, sizes and image-generation prompts.
- Ideas for later (an airline-tycoon mode with a fleet and a timetable) are in `services/airport-idle-web/docs/ROADMAP.md`.
- Checks: `npm test` (unit tests) and, after a build, `npm run smoke --workspace airport-idle-web` loads the production build in a real browser on desktop and phone sizes and fails on any crash. The deploy workflow runs both.
