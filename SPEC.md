# Dough calculator spec

A one-page dough calculator for pizza and bread, built on the **Label roll** design (Dose style: pharmacy labels, DM Mono, perforated stubs). Plain HTML, CSS and JavaScript, no server, no framework. Works on a phone first.

## Inputs

| Group | Inputs |
|---|---|
| Preset | Neapolitan, New York, Pan / Detroit, Focaccia, Sourdough bread, Baguette, Challah. A preset fills every default below; all stay editable. |
| Size | Number of pieces and weight of each (balls, pans, trays, loaves, baguettes). |
| Baker's % (of total flour) | Hydration, salt, oil, sugar or honey, eggs. A flour blend: a main flour and an optional second flour with its % of total flour. |
| Yeast | Type: instant dry, active dry, fresh, sourdough starter. Commercial yeast as a % of total flour (instant equivalent). Starter as a % of total flour plus its own hydration. |
| Preferment | None, poolish or biga (commercial yeast only). Share of total flour, its hydration (poolish 100 %, biga about 50 %), and how many hours it ferments at room temperature. A sourdough starter brings its own "feed the starter" step instead. The preferment's flour is chosen: the main flour or the second flour. |
| Time | Bake day and time, fridge hours (0 = same-day dough). |
| Your kitchen | Room temperature, fridge temperature and the quiet hours. A separate fold, set once and kept: styles and recipes never change them. |
| Lock | **Yeast locked** (default): temperature sets the room-temperature step times. **Times locked**: the preset's step times stay, temperature sets the yeast. |
| Units | Grams and °C, with a toggle to ounces and °F. |

Step durations are never edited by hand: only temperature, yeast, fridge hours and the lock change them.

## Ingredient maths

All percentages are of the total flour (TF), which includes the flour inside a starter or preferment.

- Total dough weight `W = pieces × weight`.
- `W = TF × (100 + hydration + salt + yeast + oil + sugar + 0.25 × eggs) / 100`, so `TF = W × 100 / that sum`. (Eggs are about 75 % water; that water counts toward hydration, the other 25 % is solids.)
- Starter: weight `S = TF × starter %`, its flour `S / (1 + starter hydration)`, its water the rest.
- Preferment: flour `TF × share`, water `preferment flour × preferment hydration`, yeast for its own fermentation (below).
- The preferment's flour comes out of the main or the second flour (the "Its flour" choice). If the second flour share is too small to cover it, the rest comes from the main flour and a note says so.
- Final mix: flour = TF − starter flour − preferment flour, split by the blend; water = TF × hydration − starter water − preferment water − egg water.
- Yeast type conversion from instant dry: active dry × 1.25, fresh × 3.
- Eggs shown in grams and as an approximate count at 50 g each.

## Fermentation model (an estimate)

- Activity relative to 24 °C: `R(T) = 2^((T − 24) / 8)`, the baker's rule that about 8 °C halves or doubles fermentation time.
- In the fridge yeast is far slower than the warm curve suggests: `Rcold(T) = 0.1 × 2^((T − 4) / 5)`.
- One full fermentation (about doubling) needs `t × R × y = K`, with `K = 1.75` hour·% of instant yeast. This fits a 1.4 % dough rising in about 1¼ h and a 0.1 % dough taking about 24 h at 20 °C.
- A sourdough starter counts as instant yeast at `starter % × 0.0175` (20 % starter ≈ 0.35 %, about 5 h bulk at 24 °C).
- A mature preferment leavens the final dough: the final dough needs `1 − 0.7 × share` of a full fermentation from its own yeast.
- The fridge contributes `hours × Rcold × y / K`. The rest is split between bulk and the final proof (or warm-up) by the preset's ratio.
- **Yeast locked:** each room step takes `share × K / (y × R(room))`, clamped to its minimum.
- **Times locked:** `y = K × need / Σ(t × R)` over the preset's default step times.
- Preferment yeast: `K / (hours × R(room))` % of the preferment flour (biga uses 0.8 of that).
- Starter feed: about 6 h to peak at 24 °C, scaled by `R(room)`.

Every timed step also shows the visible cue (for example "until about 1.5 × its size"), because the dough is the real test.

## Timeline

- Planned backwards from the bake time. The bake time stays fixed; when steps grow, the start moves earlier. If the start is already past, a warning says so.
- Each preset has its own steps:
  - **Pizza (Neapolitan, New York):** preferment, mix, bulk rise, ball, fridge, warm-up (or ball proof on a same-day dough), preheat, bake.
  - **Pan / Detroit, Focaccia:** preferment, mix, bulk with folds, into the pan, fridge, pan proof, preheat, bake.
  - **Sourdough bread:** feed the starter, mix, bulk with folds, shape, fridge retard (or final proof), preheat, bake.
  - **Baguette:** poolish, mix, bulk with folds, divide and preshape, shape, final proof, preheat, bake.
  - **Challah:** mix, bulk rise, divide and braid, final proof, egg wash, preheat, bake.
- Times are rounded to 5 minutes.

## Warnings

- A room-temperature step longer than 24 h.
- Yeast under 0.05 % (instant equivalent).
- The fridge alone more than finishes the fermentation (too much yeast for that many fridge hours).
- The start time is already past.

## Label roll behaviour

- The first label is "Weigh out" with every ingredient. A preferment or starter feed has its own earlier label with its own grams.
- **Tear off** marks the current step done: its label tears down to a stamped stub, the progress cells fill, and the next label opens. A stub can be put back.
- Settings and ticks are saved in the browser (`localStorage`), so a refresh mid-bake loses nothing.
- Changing the preset asks before it clears the ticks.

## Quiet hours

- On by default, 23:00 to 07:00, set under "Your kitchen", a second fold beside "Your dough". They are a personal setting: switching style or loading a recipe keeps them, and recipes do not store them.
- No step you act on should start inside them (every label's start time, including heating the oven).
- What can stretch, in this order:
  1. **The fridge** moves everything before it. Its length may change from 25 % shorter (at most 6 h shorter, never under 6 h) to 12 h longer, in 15-minute steps; the smallest change that clears the night wins.
  2. **The preferment** may run 4 h shorter (never under 6 h) to 8 h longer (at most 24 h).
  3. **The starter feed** may run 3 to 14 h.
- Every change is shown as a note ("Fridge time is 20 h 30 min instead of 24 h…"). Steps tied to the bake time (warm-up, oven, bake) or a same-day dough with nothing to stretch are not moved; the note names them and suggests moving the bake time or the quiet hours.
- With yeast locked, a longer or shorter fridge also changes the bulk and warm-up times; with times locked, it changes the yeast. The search recalculates the whole plan for each try.

## Reminders

- A switch under "Your kitchen" (off by default, personal like the quiet hours) turns on a browser notification for each step when its time arrives. The browser's permission is asked only when it is switched on; if it is blocked or unsupported (a page that is not https and not a local file), the switch says so and stays off.
- The step's name is the title; the body gives its note and when it ends. Weigh out and the mix that follows start together and give one notice.
- Torn-off steps are skipped. The check runs every 15 seconds against the current plan, so a changed plan or bake time is picked up at once. A step is announced once; one that is more than 10 minutes late (the page was asleep) is dropped, not announced late.
- No notification is shown inside the quiet hours.
- It works while the page is open, also in a background tab, or while the installed app is running. It cannot wake a closed page: that would need a push server, which this app does not have.

## Installable app and the next-step notification

- The page is installable (`manifest.webmanifest`, icons, a service worker `sw.js`): "Add to home screen" on a phone gives it its own icon and window. The service worker keeps the app working offline (network first, the cache when offline) and shows notifications, which phones need. It runs only over https or localhost, never from a local file.
- A second switch under Reminders, "Keep the next step in my notifications", keeps one quiet notification (tag `next-step`, no sound, stays until swiped) with the first label not yet torn off: "Next: Mix, Mon at 20:35", or "Now: Mix, until 20:50" once it has started. It updates when a label is torn off, the plan changes or a step begins (checked every 30 s) and goes away when the switch is turned off or every label is done.
- It names clock times, never "in 20 min", so it stays true while the app is closed. It only changes while the app is open.
- This is the closest a web page gets to a phone widget. A real home-screen widget needs a native app (not built).

## Saved recipes

- A "Saved recipes" block at the top of Your dough: a name field, Save (Update when the name is the recipe in use) and the list of saved recipes.
- A recipe stores every dough setting (preset, size, percentages, yeast, preferment, fridge hours, lock, oven). It does not store the bake time, the units or anything under Your kitchen (temperatures, quiet hours), which stay as you set them when a recipe loads. Recipes saved earlier with temperatures keep working: the temperatures in them are ignored.
- Saving under a name that already exists asks before replacing it. Deleting asks first. Loading clears the torn-off labels, asking first if any are torn.
- The recipe in use is outlined and named in the Your dough summary; when its settings change, the block says "Changed since saved".
- Recipes live in this browser's `localStorage` (`doughcalc.recipes.v1`), separate from the current plan (`doughcalc.v1`).
- **Export recipes** downloads every saved recipe as `dough-recipes-YYYY-MM-DD.json` (`{ app, version, exportedAt, recipes }`).
- **Import recipes** reads such a file (or a bare array of recipes). Each recipe is checked: an unknown style or a recipe without a name is skipped, unknown settings are dropped and missing ones take the style's default. When imported names match saved ones, it asks once whether to replace them or keep yours. A line then says how many were added, replaced, kept or skipped.

## Files

- `index.html`: the page.
- `app/calc.js`: the pure maths (presets, ingredients, fermentation, schedule), usable from Node for tests.
- `app/app.js`: the page wiring, rendering and saving.
- `manifest.webmanifest`, `sw.js`, `icons/`: the installable app, offline copy and notifications.
- `app/*.css`: the Dose tokens, base, kit and the Label roll page styles.
- `tests/calc.test.js`: checks for the maths (`node tests/calc.test.js`).
