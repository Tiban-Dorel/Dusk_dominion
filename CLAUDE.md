# Dusk Dominion

A solo deckbuilding and hex-map strategy game: one player (seat 0) against "the Deep", a Lovecraftian foe that raises
doom each year until its Great Old One wakes. Svelte 5 + TypeScript + Vite. No backend: the whole game runs in the browser.

## Commands

- `npm run dev`: Vite dev server. `?seed=123` in the URL reopens a given map.
- `npm test`: Vitest. `npm run sim` runs the balance harness (`src/engine/sim.test.ts`, skipped otherwise; `SIM_GAMES`, `SIM_FOES` env vars).
- `npm run check`: svelte-check with strict TS (`noUnusedLocals`/`noUnusedParameters` are on, so dead code fails the check).
- `npm run build`: production bundle in `dist/`.

`tsconfig` targets ES2022 libs: newer APIs such as `Map.groupBy` or `Array.prototype.toSorted` do not type-check.

## Layout

```
src/engine/   pure game rules, no DOM; everything here is unit-tested
src/render/   procedural SVG art, returned as strings
src/ui/       Svelte components; App.svelte owns the game state
experiments/  standalone art labs (served by Vite at /experiments/<name>/), NOT type-checked or tested;
              they import from src/render and src/engine, so keep those exports alive
docs/         design plans for past features (plan-*.md); good background on intent, may lag the code
```

## Engine (`src/engine`)

- `game.ts` is the core (~2.2k lines). `Game` is plain immutable data. The only way to change it is
  `applyAction(game, action)`, which throws unless `isLegal(game, action)`. The UI and AI ask the engine what is
  legal through query helpers (`routes`, `buildSites`, `cardTargets`, `cardPicks`, `cardProblem`, `buildProblem`,
  `loadProblem`, `musters`, `payment`, `paymentProblem`, `roomAt`, …); never re-derive rules in the UI.
- **Deterministic.** Never call `Math.random`. All randomness comes from `rng.ts` (mulberry32) seeded via
  `hashSeed(map.seed, turn, year, …salt)`; see `rngFor` in game.ts. Changing the order of rng calls, or a salt, changes every game.
- **Solo game.** There is one player, id 0, always `controller: 'human'` in play (tests and the sim put the AI in that seat).
  `DEEP = -1` owns every piece of the enemy: its ships are `Ship`s with a `horror` kind, the Drowned are `Garrison`s,
  shrines are `Port`s. Code still loops over `players`, but don't add multi-player features back by accident.
- Turn flow: player action → `endTurn` → `stir` (the Deep queues horrors; the UI then dispatches `{type:'deep'}`) →
  `deepAct`/`deepGoOn` → back to the player, or `endYear` → `sleeperTurn` (doom, omens, despair "dreads") → market
  phase (`buy`/`learn`/`done`) → `nextShopper` starts the next year.
- Battles: `arrive`/`land` open a `Standoff`; each side pledges a battle card; `settle` calls `battle.ts` `fight()` and
  records the full `Battle` so the UI can replay it throw by throw. A blocked hit is recorded on the *attacker's* `Roll`
  (`blocked`, `target` = the unit hit).
- Data tables: `cards.ts` (CARDS, effects), `deep.ts` (HORRORS, OLD_ONES with omens/dreads/text, horror movement
  `intentOf`), `hulls.ts`, `tech.ts`, `factions.ts`, `objectives.ts` (wards), `events.ts` (year-end tales),
  `stats.ts` (`statsOf`: faction + techs → numbers; always read stats through it).
- Shared helpers: `hex.ts` (`sameHex`, `includesHex`, `uniqueHexes`, `hexKey`, distances), `map.ts` (`tileAt`,
  `terrainAt`, `isIslandAt`, `ISLANDS`). Use these instead of `map.tiles.find(...)` / `hexKey(a) === hexKey(b)`.
- `save.ts` turns a `Game` into JSON and back (`encodeSave`/`decodeSave`, which validates and never throws). **Bump
  `SAVE_VERSION`** whenever `Game`'s shape or rules change in a way an old save cannot survive: old saves are then set
  aside instead of loaded. `save.test.ts` checks that a reloaded game plays on exactly as the original would.
- `ai.ts` is a heuristic captain used by tests and the balance sim, not by the shipped UI.

## Render (`src/render`)

- All art is SVG markup built as strings by pure, seeded functions. `shapes.ts` (`num`, `pt`, `polygon`, `polyline`)
  keeps numbers short; `layout.ts` converts hex ↔ world (flat-top, `HEX_SIZE` 100).
- Tiles: `tiles/index.ts` `drawTile` picks a per-terrain "window" (`tiles/*.ts`) and `tiles/medallion.ts` cuts it into
  leaded stained glass via `glass/` (`shards`, `seaPanes`, `pane`, colour/noise helpers).
- `TILE_ART_DEFS` is all a rasterised tile needs; `TILE_DEFS` adds `SHIP_DEFS` (ship, port and figure models from
  `ships/`). `drawShip`/`drawPort`/`drawHorror` emit `<use href="#…">`, so they only render where those defs are
  in the document (MapView inlines `TILE_DEFS` + `HORROR_DEFS`).
- `plates.ts` (bestiary windows, cached), `cards.ts` (tarot-style cards and technologies), `deep.ts` (horror models,
  doom eye, maw), `icons.ts`, `dice.ts`, `rose.ts`, `factions.ts` (emblems and `FACTION_COLOR`).
- `ships/wood.ts` uses a global clip-id counter: building defs in a different order changes ids.

## UI (`src/ui`)

- `main.ts` mounts `App.svelte`, which holds `game` (`$state.raw`) and changes it only in `dispatch(action)`.
  A `$effect` dispatches `{type:'deep'}` on a timer whenever `toAct(game) === DEEP` and nothing is on screen (`busy`).
- Input state in App: `tool` (token or card in hand), `selected`, `picker` (→ SailDialog), `building` (→ BuildDialog),
  `chooser` (→ CardChooser), `viewing` (→ CardViewer), `panel`. Dialogs wrap the native `<dialog>` via `Dialog.svelte`.
- Battles: `game.battle` is copied to local `battle` so BattleReport can replay it after the game moved on;
  `game.yearEnd` → YearReport → Passage pages for dreads; `game.result` → EndPage.
- `MapView.svelte` owns the camera (`camera.ts`, pure maths) and paints tiles into canvases via `render/raster.ts`
  (a whole-board image plus a sharper detail patch, `detail.ts`); ships, ports and badges are live SVG on top.
  App calls its exported methods (`focus`, `glide`, `shipPoint`, `screenOf`, `tileAt`) through `bind:this`.
- Saving and crashes: `main.ts` mounts `Shell.svelte`, a `<svelte:boundary>` around App with a recovery page.
  App autosaves to localStorage after every action (`storage.ts`, safe when storage is missing or full) and keeps a
  checkpoint per player turn ("Go back a turn"). `dispatch` never throws: a refused action leaves the game as it was,
  and a failed Deep move opens the fault dialog. The menu also saves to and loads from a JSON file.
- `fx.ts`: module-level particle canvas (`burst`, `fly`, `buzz`), timed against `SAIL_MS` (800 ms, matches ShipSprite CSS).

## Conventions

- Comments and player-facing text are plain, full English sentences (British spelling, curly apostrophes `’` in game
  text). Doc comments say what something is or why, not how.
- Prefer small pure helpers and data tables over branching; keep engine code free of UI concerns.
- After an engine refactor, a cheap behaviour check is to play many seeded AI games (`newGame` + `chooseAction` loop
  for every faction × foe) and compare a hash of the final states before and after. The engine is deterministic, so
  any drift is a behaviour change. The same works for render output (hash `drawTile`, `drawCard`, `drawPlate`, defs).
