# Art pack (optional)

Cozy Terminal draws everything itself, so it works with no image files. Any PNG you drop into
`public/art/` replaces the matching generated sprite. Missing files fall back to the built-in look.
People and backgrounds stay generated.

1. Generate an image (prompts below), remove the background, save as **PNG with transparency**.
2. Name it exactly as in the table and put it in `services/airport-idle-web/public/art/`.
3. Reload the page. No code changes and no manifest editing (it is built from the folder).

## Removing the background

Image generators usually give a white background, not transparency. `scripts/cutout-art.mjs` fixes a whole folder at once:

```
npm i --no-save sharp
node scripts/cutout-art.mjs assets public/art
```

It removes the white from the edges inward (white inside the object stays), trims the image, shrinks it to about 4 to 5 times the size the game draws it, and writes `<name>.png`. The names `plane_narrow-body jet`, `plane_regional turboprop`, `plane_wide-body jet`, `plant` and `coffe_table` are renamed to `plane_narrow`, `plane_regional`, `plane_wide`, `decor_plants` and `coffee_table`. `bridge_cab` keeps only the cab.

Art is scaled to fit its box without stretching, so a slightly different proportion is fine.

## Extra files the game also uses

- `shop1.png` to `shop6.png`: six generic storefronts, shared between the ten shops (news = 1, books = 2, coffee and food = 3, toys and tech = 4, duty free and lounge = 5, pharmacy and spa = 6). A `shop_<id>.png` (for example `shop_coffee.png`) wins over these.
- `coffee_table.png`: the café tables in the plaza (about 52 px wide, chairs left and right).
- `decor_plants.png`, `decor_fountain.png`, `decor_statue.png`, `decor_aquarium.png`: the Decor tab pieces.
- `bench.png` is not used yet.

## Rules

- **Top-down view** (straight from above), soft light from the top-left, no cast shadow baked in.
- **Everything faces UP** (nose / front / entrance at the top edge). The game rotates and flips it.
- Transparent background, tight crop, no text.
- Aspect ratio matters, size does not. Export at about 4x the "fit" size or larger.

| File | Fit (w×h, game px) | Notes |
| --- | --- | --- |
| `desk.png` | 18×36 | check-in desk, long side vertical |
| `bagdrop.png` | 18×36 | bag-drop counter with a short conveyor belt and suitcases, long side vertical |
| `claim.png` | 28×98 | baggage-claim carousel (oval belt with suitcases), long side vertical |
| `kiosk.png`, `kiosk_on.png` | 18×26 | self check-in kiosk, idle / lit screen |
| `lane.png`, `lane_priority.png` | 100×42 | security lane with scanner belt, normal / priority (blue-gold) |
| `shop.png` (or `shop_<id>.png`) | 80×64 | awning along the BOTTOM edge |
| `tug.png` | 18×26 | pushback tug |
| `cart.png` | 14×22 | baggage cart |
| `loader.png` | 14×40 | belt loader |
| `fuel_truck.png` | 20×46 | fuel truck |
| `bridge_cab.png` | 18×18 | jet-bridge cab |
| `train.png` | 420×38 | HORIZONTAL, locomotive on the LEFT |
| `vehicle_car.png`, `vehicle_taxi.png` | 24×44 | |
| `vehicle_van.png` | 28×60 | minibus |
| `vehicle_bus.png` | 32×96 | |
| `plane_regional.png`, `plane_narrow.png`, `plane_wide.png` (or `plane.png`) | about 148×144 | nose UP, wings level |

## Style guide (paste first in every prompt)

> Top-down orthographic game asset for a cozy 2D airport management game. Soft rounded shapes,
> gentle pastel palette (teal, cream, coral, warm yellow), subtle hand-painted shading, thin soft
> outline, light from the top-left. Single object, centered, plain flat white background, no
> shadow, no text, no perspective.

## Per-asset prompts

Append one of these after the style guide:

- **desk**: "an airport check-in desk with a small monitor and a luggage scale, long side vertical, front facing up"
- **bagdrop**: "an airport bag-drop counter with a short conveyor belt carrying two suitcases and a tag printer, long side vertical"
- **claim**: "an airport baggage claim carousel seen from above, long oval conveyor with a few suitcases, vertical"
- **kiosk / kiosk_on**: "a self check-in kiosk with a small touchscreen, screen dark / screen glowing mint green"
- **lane**: "an airport security lane: conveyor belt with grey trays, x-ray tunnel in the middle, metal detector arch at the top, wider than tall"
- **lane_priority**: same, with blue and gold accents and a small star sign
- **shop**: "a small airport shop storefront seen from above, striped awning along the bottom edge, shelves inside"
- **tug / cart / loader / fuel_truck / bridge_cab**: "a small airport pushback tug / baggage cart / belt loader / fuel tanker truck / jet-bridge cab, front facing up"
- **train**: "a cute short airport shuttle train seen from above, horizontal, locomotive at the left, three carriages"
- **vehicle_taxi / car / van / bus**: "a yellow taxi / small car / minibus / city bus seen from above, front facing up"
- **plane_***: "a [regional turboprop / narrow-body jet / wide-body jet] airliner seen from directly above, nose pointing up, wings level, cream fuselage with a teal tail"

Use the same style guide for every asset so the set looks consistent. Generate each asset on its
own, then batch-remove backgrounds with any "remove background" tool.
