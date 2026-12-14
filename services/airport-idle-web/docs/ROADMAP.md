# Roadmap

Ideas that are not built yet. Nothing here is promised; it is a place to keep the design while it is fresh.

## Airline tycoon mode: buy planes and schedule them

Inspired by the old *Airline Tycoon* / *Airport Tycoon* games: the airport is the stage, but the money also comes from running the airline that flies from it.

### The idea

- **A fleet.** Today every gate gets "some" aircraft that appear when a flight is due. In this mode you own named aircraft (a regional turboprop, a narrow-body, a wide-body) with a purchase price, a seat count, a range, a fuel cost per hour and a condition that wears down.
- **A timetable.** Each aircraft gets a rotation: *gate, destination, departure time, turnaround, back*. You drag a flight onto a gate and a time slot. The departure and arrivals boards (`src/sim/boards.ts`) already list flight numbers and cities, so the timetable would feed them instead of the generated flights.
- **Profit, not just traffic.** A flight earns ticket revenue (seats sold x fare x distance) and the airport fees it already pays. It costs fuel, crew, maintenance and the gate time it uses. The game shows each route's profit per hour so the player can fix the worst one.
- **Upgrades.** Buy a bigger or faster plane, refit the cabin (more premium seats, as in the existing premium classes), service it before it breaks, sell the old one.
- **Slots and demand.** Each city has a demand that rises with the passenger service score and falls when flights are late. A popular route fills the plane, an empty one loses money.

### How it fits what exists

| Existing piece | Role in the mode |
| --- | --- |
| `Gate` cycle in `src/sim/flights.ts` (`arriving`, `deplane`, `boarding`, `closing`, `pushback`) | Becomes the turnaround. The timetable decides which aircraft arrives and when it must leave. |
| `Flight` numbers and cities (`src/sim/flightdata.ts`) | Become the route list the player schedules. Distance gives the fare and the flight time. |
| International gates and the customs upgrade | A long-haul route needs a wide-body, an international gate and customs, as today. |
| `ARRIVAL_LOAD` and the claim hall | Arriving passengers are the seats the inbound flight sold. |
| Departure and arrivals boards | Show the real timetable and delays. |
| Decor and satisfaction | Raise demand on the routes you serve. |
| Round and comb plans (`src/sim/ring.ts`, `src/sim/layout.ts`) | A big airport has many stands, so scheduling is a real puzzle. |

### Suggested steps

1. **Fleet data.** Aircraft models, a purchase flow and a save field for owned aircraft. No schedule yet: owned aircraft simply replace the generated ones, so everything stays playable.
2. **Timetable.** A schedule panel (gate by time grid) and a rule for what happens when a flight cannot get a gate: delay, then cancel.
3. **Profit report.** Per-route revenue and cost, shown in the Stats tab, with a daily summary.
4. **Maintenance and breakdowns.** Condition, servicing at the hangar (it is already drawn), and a cost for ignoring it.
5. **Balance.** Extend `tests/progression-bot.test.ts` so the bot also buys and schedules aircraft, and check that the whole tour still takes about the same time.

### Open questions

- Is the timetable a puzzle the player must keep solving, or do rotations repeat until changed? An idle game should lean to the second.
- Should aircraft be shared between airports (one airline, many hubs), or owned per airport? Per airport is simpler and matches the saves.
- How is the airline's profit kept apart from the airport's income, or are they one purse?
