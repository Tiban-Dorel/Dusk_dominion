# Plan: three-player games, land troops, technology tree, two new factions

Status: implemented 2026-12-17, not yet committed. Changes made while building it:
- **Winning and objectives:** 6 points win, with 15 objectives, at the user's request.
- **Played cards:** cards played go to a "played" pile until the year ends. Without this, a thinned deck could replay its draw cards for ever.
- **The market:** one copy of each common card, and the oldest unbought card sinks each year, so rare lore cards actually surface.
- **Tech costs:** lore cards give 2–3 lore, and techs cost 2, 4 and 6.
- **Steals:** they take from the richest rival, with no picker.
- **Tokens:** they refill when the market closes, so Trade Winds counts at once.
- **Not done:** the troop tales in §4.

## Decisions

| Question | Decision |
|---|---|
| Players | **1 human against 2 AIs** (3 players). |
| Faction choice | **A start menu.** The human picks one of 4 factions; the 2 AIs get random ones from the rest. |
| Paying for techs | **Lore, from cards.** Lore cards are **hard to get**, and techs are **powerful**. |
| Burning cards | **The Drowned Archive can burn cards out of its deck.** |
| Faction-themed cards | **Theme only**, with no bonus. Anyone can buy any card. |
| Garrisons | **Hold an island on their own**, with no ship needed. |
| Losing | **Out when you have no port and no ship.** Garrisons do not keep you alive. |

---

## 0. Where the code stands

- `Game` is plain, immutable data. Only `applyAction` changes it, after `isLegal` approves the action. The AI works only from the legality helpers (`routes`, `buildSites`, `cardTargets`, …).
- The two-player assumption is narrower than it looks:
  - `rivalOf` (`game.ts:237`) is used for stealing (`steal`, `cardTargets`, the *Wreckers* tale) and in the AI's valuation.
  - `newGame` / `startingHexes` place exactly two players.
  - Turn order, the market, `leader()` and `fight()` already loop over any number of players.
- `Tokens.strategy` is shown but **nothing spends it**. It becomes the limit on tech advances.
- `FactionAction` can only describe a special move (`range`, `toIslands`, `levy`).
- The card action can only target a tile (`at?: Hex`). Cards that target ships or cards need more.
- `fight()` only handles `Ship[]`.
- Ports are never destroyed today. Under the new losing rule, **ports must be destroyable**, or nobody could ever lose (see §2).

## 1. Groundwork

Behaviour stays unchanged for the two-player game, and tests stay green.

1. **Derived stats.** Add `statsOf(player)` in `engine/stats.ts`. It combines faction base stats and techs: action tokens, fleet cap, hand size, build cost, troop hold, hit threshold. Every read of `FACTIONS[..].tokens`, `HAND_SIZE`, `BUILD_COST` and `HIT_ABOVE` goes through it.
2. **Faction abilities as a tagged union:** `{ kind: 'sail', … } | { kind: 'recall' } | { kind: 'refit' } | …`.
3. **Richer targets.** `cardTargets` returns `{ tiles?, ships?, cards?, players? }`. The card and faction actions gain `shipId?`, `pickId?` and `victim?`.
4. **Generic combat.** `fight()` works on units: `{ id, owner, kind: 'ship' | 'troop' }`.
5. **Setup options.** `newGame(seed, { factions: FactionId[] })`, where seat 0 is the human and the other seats are AIs.
6. **Balance harness.** A sim test plays N seeded all-AI games per faction line-up and reports win rates and game length.

## 2. Three players and the new losing rule

- **Seats.** `newGame` takes 3 factions. `startingHexes` picks 3 open-sea rim tiles about 120° apart. The players go in turns, 0 → 1 → 2. The first player rotates each year, as now.
- **No more single rival.** Remove `rivalOf`.
  - Every steal names a **victim**, which the player chooses (`victim` on the action).
  - The *Wreckers* tale pays the richest rival.
  - The AI targets the rival who is richest or leading.
- **Battles with three sides.** Three sides can meet on one tile. Every side that is present pledges a card, and `fight` already rolls until one owner is left. Today a hit sinks the *first* enemy ship in the list; it will be changed to a random enemy, so that a third party is not always the one hit.
- **Destroying ports.** A port is **razed** when a rival ends a battle in control of its tile, or sails there while no ship of the owner is present. A razed port is removed (proposal: removed, not captured; keep it simple). This is what makes "no port and no ship" reachable.
- **Elimination.** After any battle, raze or event, a player with no port **and** no ship is out:
  - their garrisons are removed
  - their hand, deck and discard are dropped
  - they are skipped from then on, both at sea and in the market
- **Winning.**
  - First to 3 points at a year's end; ties are broken as now (coins, then ships).
  - Or be the last player standing.
  - If the human is eliminated, the game ends at once with a defeat page. Otherwise the player would watch two AIs play.
- **Objectives** stay per player. *Wolf Pack*, *Armada* and the others work unchanged.
- The **year-end tale** still only happens to the human.

## 3. Start menu

This is UI work. It goes in a new `src/ui/StartMenu.svelte` with only a small hook in `App.svelte`. Coordinate with the UI session before touching `App.svelte`.

- The four faction sheets side by side. Each shows its emblem, motto, story, ability and starter card. Reuse the `FactionSheet.svelte` content.
- Pick one, and **Set sail**. The engine is called with `newGame(seed, { factions: [picked, …two random others] })`.
- The seed comes from the URL as now, so a game can be shared. The AIs' factions are drawn from the seed too.
- "New game" on the end page goes back to the menu.

## 4. Land troops

- **Cargo.** `Ship.troops`, up to `stats.hold` (base 2). Troops sink with their ship.
- **Recruit.** In one of your ports, spend 1 action token and 1 coin: +2 troops on a ship there.
- **Land.** For 1 action token, a ship unloads troops onto the island it is on. You need to win the sea first: no enemy ship may be on that tile. The troops become `Garrison { owner, hex, count }`.
- **Embark.** For 1 action token, a ship takes troops back from a garrison on its tile.
- **Holding an island.** At year's end an island pays its holder:
  - a garrison holds it, with or without a ship
  - a ship holds it, if there is no garrison
  - **a rival ship there blockades it**, and it pays nobody
- **Assault.** Landing on an island with a rival garrison starts a **land battle**. It goes through the same standoff and pledge as at sea, and the defenders hit 1 lower. The survivors hold the island.
- **Garrisons never keep a player alive** (see §2).
- **New objectives:**
  - *Conquistador*: garrisons on 3 islands.
  - *Beachhead*: a garrison on an island next to a rival port.
- **Tales** that touch troops: *Jungle Fever* kills a garrison troop; *Ghost Crew* adds troops to a ship.
- **AI:** weights for garrisoned islands and for troops at risk, plus recruit and land options.

## 5. Technology tree

### Lore
Lore is a new player resource, kept like coins. It **only comes from lore cards**, and those are scarce:

- No lore in any starter deck.
- **One copy** of each lore card in the market supply. Other cards have two.
- Lore cards are dear (costs 5–7) and do little else. Choosing to buy one means giving up a turn of economy or war.

| Card | Theme | Cost | Effect |
|---|---|---|---|
| *Astrolabe* | neutral | 5 | +1 lore |
| *Drowned Codex* | Archive | 6 | +1 lore; you may burn a card from your hand |
| *Leviathan Schematics* | Leviathans | 6 | +1 lore, +1 troop on a ship in port |
| *Star Atlas* | Lantern | 6 | +1 lore, +1 action |
| *Ledger of Ages* | Tithe | 6 | +1 lore, +1 coin |
| *Oracle's Pearl* | neutral | 7 | +2 lore |

Playing the card puts its lore in your pool, and the card goes to the discard as usual. Each copy can therefore pay again every time it comes round.

### Studying
- In the **market phase**, besides buying, a player can **study**: spend lore to unlock a tech.
- At most `stats.strategy` studies per year, which gives strategy tokens a use (base 2).
- Tier costs are **3, 5 and 8 lore**. A tier-III tech means owning about 2 lore cards and several years of play.

### The tree
3 branches × 3 tiers. Tier N needs tier N-1 of the same branch. The effects are big, because they are hard to reach.

| Branch | Tier I (3) | Tier II (5) | Tier III (8) |
|---|---|---|---|
| **Helm** (movement) | *Trade Winds*: +1 action token per year | *Deep Charts*: fleet cap +2 | *Wisp Compass*: every move may go 2 tiles |
| **Hull** (war, troops) | *Marines*: hold +2 troops, and recruiting gives 3 | *Carronades*: your ships hit 2 lower at sea | *Citadels*: garrisons hit 2 lower, and your ports cannot be razed while a garrison of yours is next to them |
| **Hold** (economy, cards) | *Ledgers*: hand size +1 | *Shipyards*: ships cost 0 coins | *Guild Charter*: every island you hold pays 2 |

- Every faction can take every tech. There are no free starting techs, since lore is meant to feel earned.
- **AI:** each faction has a fixed branch preference. It studies whenever it can afford to, and lore cards rank high in its buying.

## 6. Factions and themed cards

### The four factions
| Faction | Theme | Ability (1 action token, once per year) | Starter card (replaces 1 Trade Charter) |
|---|---|---|---|
| **Lantern Fleet** | Movement, **teleport** | *Wisplight*: sail 2 tiles (existing) | *Bottled Wisp* (existing) |
| **Red Tithe** | **Stealing coins** | *Collect the Tithe*: sail onto a neighbouring island and take a coin from **a rival of your choice** | *Tithe Ledger* (existing; now names a victim) |
| **Drowned Archive** *(new)* | **Discard pile, burning cards** | *Recall*: return a card from your discard to your hand | *Salvaged Logbook*: **burn a card from your hand**, then draw 1 |
| **Brass Leviathans** *(new)* | **Ship boosts**, troops | *Refit*: a ship gains plating, which blocks the first hit in each battle, permanently (at most 1 per ship) | *Rivet Gang*: +1 troop on a ship in port, or +1 coin |

**Burning** removes a card from the game for good. The Archive can do it every time the Logbook comes round. That keeps its deck thin, and it can get rid of *Cursed Doubloons*. The *Burn the Logbook* market card (below) is Archive-themed, but by the theme-only rule anyone can buy it. Drop it if burning should stay the Archive's alone.

Both new factions need these in `src/render/`:
- an emblem and faction art (`factions.ts`)
- a ship style (`ships/`)
- card art (`cards.ts`)

Names and lore are placeholders, to be polished.

### Themed market cards
`CardInfo.affinity?: FactionId` is used **for the theme only**: a frame colour and a note in the card viewer. There is no gameplay bonus.

Existing cards, re-tagged:
- **Tithe:** Ransom Letter, Island Levy
- **Lantern:** Admiralty Orders, Smuggler's Chart
- **Leviathans:** Shipwright's Bond, Hired Gunners
- **Archive:** Moonlit Parley
- **Neutral:** the rest

New cards, besides the lore cards above:
- **Tithe**
  - *Compound Interest*: +1 coin for every 3 you hold.
  - *Grapnel Raid*: steal 1 from a rival for each of your ships next to theirs.
  - *Debt Collectors* (battle): every hit you land also takes a coin.
- **Lantern**
  - *Wisp Gate*: teleport one of your ships to any tile next to one of your ports.
  - *False Light*: move a rival ship 1 tile.
  - *Night Passage*: a ship sails 2 tiles, free.
- **Archive**
  - *Tide Memory*: shuffle your discard into your deck, then draw 2.
  - *Echo*: replay the last turn card you played this turn.
  - *Burn the Logbook*: burn up to 2 cards from your hand.
- **Leviathans**
  - *Copper Sheathing*: plate a ship.
  - *Broadside* (battle): +1 die for each of your ships in the fight.
  - *Boarding Party*: +2 troops on a ship.

## 7. Order of work

Each step is one commit, with tests, and the game stays playable throughout.

1. **Groundwork** (§1). Engine only.
2. **Three players and the losing rule** (§2): seats, choosing victims, razing ports, elimination, the AI against two rivals. The engine defaults to three factions. The UI needs a third player's colours and ships on the map, and a third column in the reports. That is a small UI touch, to coordinate.
3. **Start menu** (§3). It depends on step 2, and on the UI session being clear of `App.svelte`.
4. **Troops** (§4). Engine + AI, then map markers and buttons.
5. **Factions and themed cards** (§6). Engine + AI + render art.
6. **Tech tree and lore cards** (§5). Engine + AI, then the tech dialog.
7. **Balance** with the sim harness. Targets:
   - every faction wins 25–40% of 3-player games
   - games last 5–8 years
   - the first tech in a typical game arrives around year 3–4
8. **The remaining UI:**
   - troops and garrisons on the map
   - picking a target ship, card or victim when playing a card
   - the tech tree
   - lore next to coins
   - affinity frames on cards

## 8. Settled later

1. A razed port is **removed**.
2. If the human is eliminated, **the game ends at once**.
3. **About 5 lore cards** are shuffled into the market supply each game, drawn from the lore kinds, and they are **pricey**.
