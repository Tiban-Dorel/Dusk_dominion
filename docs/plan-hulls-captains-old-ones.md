# Plan: hulls, captains and two more Great Old Ones

Status: built, 2026-12-18, on branch `hulls-captains-old-ones` (not yet committed). Where the build differs from the first proposal, this document has been updated to match the code.

Today the player has one kind of ship, one kind of troop, and one foe: Ommoth. This plan adds:
- four hulls
- a captain
- two Great Old Ones to choose from at the start, each with its own servants, doom, awakening and final battle

It builds on commit `7084a1e`: two despair marks on the doom track, at half doom (10) and three quarters (15), each with a page of narration, and troops that go ashore by themselves. Both new Old Ones have their own pair of despair marks and narration.

## Decisions

| Question | Decision |
|---|---|
| Today's ship | It becomes the **brigantine**. Old saves, tests, cards and the AI keep working with `hull` defaulting to `'brigantine'`. |
| Hulls at the start | **Sloop** and **brigantine**. |
| Hulls to unlock | **Frigate**, then **clipper**, in a chain through a fourth tech branch, *Yard*. The frigate comes first because the clipper's speed is the stronger unlock. |
| The captain | A troop recruited in port for 3 coins. **One** alive at a time, and **two** for the Brass Leviathans. |
| How the captain blocks | Like brass plating: **the first hit on him in each battle** is shrugged off. |
| Choosing the foe | The start menu has a second row: **Ommoth**, **the Hollow Armada** and **Atlantis' Fate**. There is no "the sea decides" option. |
| The galleon | **Every sinking weakens her for good**, but her strength also **grows with doom**. Wait too long and she outgrows what sinking takes away. |
| Final battles | They differ on purpose: Ommoth at sea, the Armada against a ship that keeps coming back, Atlantis **ashore**, a land battle where the captain matters. |

---

## 1. Hulls

### The four hulls

A d10 hits on 8+ (`HIT_ABOVE = 7`). "9+" means a sharpen of −1.

| Hull | Unlock | Coins | Dice | Hits on | Hull points | Hold | Reach | Rule |
|---|---|---|---|---|---|---|---|---|
| **Sloop** | start | 1 | 1 | 9+ | 1 | 1 | 1 | *Small target*: krakens and ghost ships do not hunt a sloop that is alone on its tile. |
| **Brigantine** | start | 2 | 1 | 8+ | 1 | 2 | 1 | None: the workhorse, as today. |
| **Frigate** | *Frigate Keels* | 4 | **2** | 8+ | **2** | 2 | 1 | Its wounds mend at year's end. |
| **Clipper** | *Clipper Lines* | 3 | 1 | 8+ | 1 | 3 | **2** | Every move it makes may cover 2 tiles, 3 with *Wisp Compass*. |

What each hull is for:
- **The sloop** is a picket and a claimer. One coin keeps a port guarded against Choir raids, and one troop is enough to claim an empty island. It loses a fair fight, and it is cheap to lose.
- **The brigantine** does everything a little.
- **The clipper** ferries troops. It is the answer to wards far across the map, and to the Atlantis race to save islands.
- **The frigate** is the warship. It is the only hull that can stand up to a kraken or a galleon one on one. Its real value is the fleet cap: three frigates on a tile roll 6 dice, where three brigantines roll 3.

Where the existing rules touch hulls:
- **Plating** (Leviathans) works on any hull. A plated frigate blocks one hit and then takes two more.
- **Carronades** sharpen every hull: a sloop then hits on 7+.
- ***Shipyards*** becomes "ships cost 2 coins fewer, never below 0". That changes nothing for the brigantine (free, as today), and the sloop is free too. A clipper then costs 1 and a frigate 2.
- ***Raise the Wreck*** launches a brigantine.
- **Moving a group:** each ship needs to reach the tile on its own. A clipper never drags slower ships along.

### Yard: the fourth tech branch

| Tier | Tech | Lore | Needs | Effect |
|---|---|---|---|---|
| I | ***Frigate Keels*** | 2 | – | You can build frigates. |
| II | ***Clipper Lines*** | 4 | *Frigate Keels* | You can build clippers. |

- `Branch` gains `'yard'`, and `BRANCHES.yard = { name: 'Yard', text: 'New hulls' }`. `TechTree.svelte` already draws one column for each branch, so it needs a fourth column and nothing else.
- The chain runs frigate first: the clipper's reach changes the whole map, so it is the later and dearer unlock.
- There is room for a tier III later (a *ship of the line*?). It is not part of this plan.

### Engine

- `Ship.hull: HullId`, where `type HullId = 'sloop' | 'brigantine' | 'clipper' | 'frigate'`.
- A `HULLS` table in a new `engine/hulls.ts` holds cost, dice, sharpen, hp, hold, reach and `needs: TechId | null`.
- The player's own ships use `Ship.hp` too, which until now only horrors used. `asUnit` gives every ship the dice, hp and sharpen of its hull. `fight()` needs no change.
- In `Stats`:
  - `buildCost` becomes `buildDiscount`.
  - `hold` becomes `holdBonus`, added to each hull's hold. *Marines* gives +2 on every hull.
  - `range` becomes `rangeBonus`. *Wisp Compass* gives +1 on every hull, so a clipper reaches 3.
- **Building:** the `build` action's `ships: number` becomes `ships: Partial<Record<HullId, number>>`. `buildCost`, `troopRoom` and `buildProblem` follow. Building a locked hull is illegal.
- **Mending:** at year's end, frigates go back to full hp.
- **AI:**
  - It builds sloops for ports left unguarded with a raider near.
  - It builds clippers when the nearest open ward is 3 or more tiles away.
  - It builds frigates when a kraken, the galleon or Ommoth is the threat.
  - It studies *Yard* from the Leviathans' and Tithe's branch preferences.

## 2. The captain

> *Every crew has one sailor the others follow ashore. Give them a hat and a pistol, and the beach is yours.*

| | |
|---|---|
| **Recruit** | In one of your ports, in the build dialog: 3 coins. He goes aboard a ship there and takes one troop's place in the hold. |
| **Limit** | One captain alive at a time, two for the Brass Leviathans. When one dies, another can be recruited. |
| **Ashore** | He rolls 1 die that hits **2 lower** (6+), and the **first hit on him in each battle is blocked**. |
| **At sea** | The ship carrying him hits **1 lower**. He does not fight at sea himself. If his ship sinks, he is lost. |
| **Counts as** | One troop: toward the hold, toward a garrison's size, toward wards that count troops. |

The numbers: a plain troop hits 30% of the time. The captain hits 50%, and 70% with *Citadels*. He soaks one hit in every assault. He decides close assaults without winning them alone.

### Engine

- `Ship.captains?: number` and `Garrison.captains?: number`, counted apart from the troops, since the Brass may have two. `Stats.captains` is the limit.
- `board`, `takeAlong`, `land` and `landPeacefully` move the captain with the troops. He goes **first** when there is room for only some, so he is never left behind.
- `Standoff.landing` gains `captain: boolean`. `settle` builds his unit as `{ id: -1, plated: true, sharpen: 2 }`. When the battle ends, he survives if unit −1 is not in `sunk`. The defending garrison's captain gets the next free negative id.
- At sea, `asUnit` adds `sharpen: 1` to the ship that carries him.
- Anything that kills troops one at a time, such as the *Jungle Fever* tale or a strike on a garrison, takes a plain troop before the captain.
- `buildProblem`: "You already have a captain." Coins come from `payment`, as for anything else.
- **AI:** it recruits a captain before any assault on 3 or more Drowned, and keeps him off lone ships near krakens.

### Screen
- A tricorn badge on the ship or garrison that has him.
- A gold die in land battles.
- A line in the build dialog: *Captain: 3 coins*, greyed out with the reason when he cannot be recruited.

---

## 3. Great Old Ones as a choice

### Groundwork

Everything that is Ommoth's goes behind one table, so that the shared machinery serves all three foes. The shared machinery is the doom track, wards, stirrings, the despair marks, battles, the Drowned, bounties and strikes.

```ts
type OldOneId = 'ommoth' | 'armada' | 'atlantis';

interface OldOne {
  id; name; title; story;
  servants: HorrorKind[];        // which horrors stir
  shrine: { name; text; grounds: Terrain[] };   // what its ports are called, and where they stand
  omens: OmenId[];               // its own deck: shared omens plus its own
  dreads: [Dread, Dread];        // its two despair marks
  setup(game): Game;             // what is on the board at the start
  rites(game): [Game, DoomCause[]]; // its doom causes at year's end
  awaken(game): Game;            // what waking does
  banished(game): boolean;       // the player has won the Last Dusk
}
```

- `DeepState.foe: OldOneId`, and `newGame(seed, faction, foe)`.
- `HORRORS`, `SHRINE`, `SLEEPER_STORY`, `DREADS` and the Ommoth branches of `fulfil` and `sleeperTurn` move into `OLD_ONES.ommoth`. Nothing about Ommoth changes.
- `Port` gains an optional `kind` for the Deep's ports: `'shrine' | 'graveyard' | 'spire'`.
- `Result.by` gains `'sunk-galleon'` and `'crowned'`. The end page gets their two endings, and the two losing endings to match.
- The omens that do not depend on the foe are shared: *Red Moon*, *Whispers in the Rigging*, *A Held Breath*, *The Drowned Walk* and *Tide of Bones*. Each foe adds its own.
- **Bestiary:** one page for each new horror and shrine. The stained-glass plates from `plates.ts` need two new creatures and a ship.

### 3a. The Hollow Armada

> *Every ship the sea ever kept is still sailing. They are only waiting for a full crew.*

The galleon ***Widow's Wake*** went down with all hands in the first dusk. She never stopped sailing. Every sailor the sea takes signs her articles, and every wreck on the map is a crew waiting to be called up. When her muster roll is full, the dead fleet sails for the living, and the dusk becomes night.

**What makes it different:** the Old One is **on the board from the first turn**. It is not a sleeper. It is a ship you can sink, and it comes back. And **every ship you lose feeds it**, so careless fighting is punished.

| Force | Stored as | Rule | Fighting it | Bounty |
|---|---|---|---|---|
| ***Widow's Wake*** (the galleon) | a ship, `horror: 'galleon'` | **Moves once a year**, toward the nearest of your ports or ships, on water only. Before her awakening she waits off a guarded port rather than sail into it. | 2 dice (3 from doom 10), hull points `galleonMax(doom, sunk)` | 3 coins and **−2 doom**; she **rises again** at the Maw at the next Mythos, **weaker** |
| **Ghost ship** | a ship, `horror: 'ghost'` | Sails for the nearest of your ships or ports within 2, and fights. A lone sloop is not hunted. With no prey, it sails for the nearest wreck no other ghost has claimed. At year's end, a ghost on a wreck **musters** the wreck's crew: +1 doom, and the ghost is gone. | 1 die, 1 hit | 1 coin |
| **The Drowned** | garrison | As today: they are her marooned crews. | land battle | – |
| **Graveyard** | a port, `kind: 'graveyard'` | Stands on a **wreck**, or failing that on the shallows or kelp. It launches a ghost ship every year. Burned like a shrine. | – | −1 doom |

**Her strength:** `galleonMax(doom, sunk) = max(1, 3 + ⌊doom / 5⌋ − 2 × sunk)`. She starts at 3 hull points and gains one for every 5 doom, up to 7. Every time she is sunk, she comes back with 2 fewer, for good. Each year she refits toward her current maximum. Sunk early and often she withers to a single hull point; left alone she reaches 7. At her awakening her hull points are `max(2, galleonMax(20, sunk) − wards sealed)`.

**Doom:**

| Cause | Doom |
|---|---|
| The Armada sails on | +1 every year |
| Each muster (a ghost on a wreck at year's end) | +1 |
| **Each of your ships sunk**, by anything | +1, at once ("she takes on your crew") |
| Each ward that breaks | +2 |
| Sinking the *Widow's Wake* | −2 |
| Burning a graveyard | −1 |

**Its own omens:**
- ***Full Sail***: the galleon moves 2 tiles this year.
- ***The Press Gang***: a ghost ship rises on every wreck that has none.
- ***A Graveyard Is Found***: a new graveyard rises.
- ***Mutiny Below***: the galleon loses a hull point. This is the one kind omen.

**Despair:**
- At half doom, ***Black Sails***:
  - at once, a ghost ship at every graveyard
  - from then on, the galleon moves twice a year, and the Armada can field one more ghost ship
- At three quarters, ***The Muster Roll Is Full***:
  - from then on, you draw one card fewer, and the Deep stirs once more each year (the same lasting toll as Ommoth's)

**The awakening: *The Last Muster***
- The *Widow's Wake* rises at the Maw, or stays where she is if she is afloat.
- Her hull points become max(2, `galleonMax(20, sunk)` − wards sealed), so every earlier sinking still counts, and her dice hit 1 lower.
- Every graveyard launches a ghost ship.
- From then on she moves **every** stirring, toward the nearest of your ports.
- **The Last Dusk:** sink her before the year ends. If she still sails at the end of it, the game is lost: *the dead fleet takes the world*.

**Setup:**
- The galleon on the water nearest the Maw, with 3 hull points.
- A graveyard on the wreck farthest from your port, with one ghost ship.
- Two Drowned on the island nearest the Maw.

**Why it plays differently:**
- The frigate becomes the key unlock, and sinking her early is a real doom lever.
- The sloop's *small target* matters most here.
- Krakens do not appear, which leaves the galleon as the one great threat.

### 3b. Atlantis' Fate

> *It was not a wave that took Atlantis. It was a choice. The sea is offering the same choice to everyone else.*

Atlantis was the first island the sea took, and its court went down without dying. **The Sunken Court** holds that a world of islands is a world waiting to drown. Their **Tidecallers**, priests on white-hulled ships, sing the sea up over one shore after another. When enough land has gone under, Atlantis will rise at the Maw, the only land left, and the world will have its fate.

**What makes it different:** the map **shrinks**. Islands are your coins, your mana and most of your wards, and this foe takes them for good. The final battle is fought **ashore**.

**Drowning an island:**
1. **Foundering:** the island is marked, with water at the doorsteps. Nothing else changes yet.
2. **Drowned:** the tile's terrain becomes `'sunken'`, a new sea terrain: sunken towers under clear water. It is no longer an island. The claim is gone, and any port on it is lost. Your troops there go aboard your ships on the tile if they fit, the captain first. The rest drown.

Each island drowned: **+1 doom**.

| Force | Stored as | Rule | Fighting it | Bounty |
|---|---|---|---|---|
| **Tidecaller** | a ship, `horror: 'tidecaller'` | Sails for the nearest island that is **not guarded by a garrison of yours**, preferring yours, then any free one, and not one another Tidecaller has claimed. At year's end, a Tidecaller on an island **calls the tide**: a sound island founders, and a foundering one drowns. The Tidecaller is gone. | 1 die, 1 hit | 1 coin |
| **Kraken** | ship | As today: the deep water is full of them. | 2 dice, 2 hits | 2 coins |
| **The Drowned** | garrison | As today. On a foundering island they stay. On a drowned one they are gone, back to the sea. | land battle | – |
| **Coral spire** | a port, `kind: 'spire'` | Stands on a haunted cove, jungle or beach, like a shrine. It launches a Tidecaller every year. **When the spire burns, its island stops foundering.** | – | −1 doom |

**Counterplay:**
- **A garrison** keeps Tidecallers off an island: their song needs a quiet shore. This makes troops the main defence, and it gives sloops carrying a single troop a job.
- ***Breakwater***, a new market card (3 mana, appears only against this foe): play it on an island you hold. Remove its foundering, and it can never founder again.
- **Strikes** and the ***Elder Sign*** work as against Ommoth.

**Doom:**

| Cause | Doom |
|---|---|
| The tide rises | +1 every year |
| Each island that drowns | +1 |
| Each ward that breaks | +2 |
| Burning a coral spire | −1 |

**Its own omens:**
- ***High Water***: the sound island nearest the Maw founders.
- ***The Bells of Atlantis***: every foundering island with no garrison of yours drowns.
- ***Low Tide***: one foundering island of yours is sound again. This is the kind omen.

**Despair:**
- At half doom, ***The Sea Remembers***:
  - from then on, every year the sound island nearest the Maw founders, and the Court can field one more Tidecaller
- At three quarters, ***The Shore Gives Up***:
  - from then on, you draw one card fewer, and the Deep stirs once more each year

**The awakening: *Atlantis Rises***
- The Maw becomes an island, `'atlantis'`.
- It is held by **the Court**: Drowned numbering max(3, 9 − 2 × wards sealed), who hit 2 lower on their own shore. Your ships on the Maw are pushed off as with Ommoth.
- **The Last Dusk:** land troops on Atlantis and win the land battle before the year ends. The crown is taken, and Atlantis sinks again. If the Court still holds it when the year ends, *the sea closes over the world*.
- This is the captain's battle. The clipper carries the troops, and *Marines* and *Citadels* pay off.

**Setup:**
- A coral spire on the island farthest from your port, with one Tidecaller.
- Two Drowned on the island nearest the Maw.
- The island next nearest the Maw starts out **foundering**, so the rule is visible from turn one.
- With no spire standing, a Tidecaller rows up out of the Maw each year, so burning every spire slows the Court without stopping it.

**Guard rails:**
- **Wards** that count islands break when there are no longer enough islands to meet them. They are not dealt when the game starts with too few islands.
- **Your home port** is on the open sea, so it never drowns. A port founded on an island can be lost.
- **The map:** drowning is the first rule that changes `game.map.tiles` after setup. The renderer caches tile art (see `da9058d`), so a terrain change must invalidate that tile's canvas. The AI worker already receives the map with the game.

---

## 4. Screen and art

**Ships (`render/ships/`):**
- **sloop:** one mast, fore-and-aft rigged
- **brigantine:** today's ship
- **clipper:** three raked masts, a cloud of canvas
- **frigate:** three masts, a row of gunports
- ***Widow's Wake*:** a high stern castle, torn sails, green lanterns
- **ghost ship:** a translucent hull
- **Tidecaller:** a white hull with a shell prow

**Tiles:**
- `sunken`: sunken towers under clear water
- `atlantis`: a risen city
- a foundering overlay: water lapping the shore, and a small tide mark

**Map:** the captain's tricorn badge, and the galleon's yearly move shown as an intent arrow, as for other horrors.

**Start menu:** a second row of three Old One plates under the factions, each with its story and a line on how it threatens you ("Hunts your ports", "Drowns your islands").

**Build dialog:** a stepper for each hull, with locked hulls greyed out and the tech that opens them named, plus the captain line.

**Tech tree:** the *Yard* column.

**Year report:** the foe's own doom causes, islands foundered and drowned, the galleon's move, and musters.

## 5. What was built

**Engine** (`src/engine`):
- `hulls.ts`: the four hulls, fleets (`{ sloop: 2, frigate: 1 }`), and the captain.
- `stats.ts`: `discount`, `holdBonus`, `reachBonus` and `captains` replace one fixed ship; `shipCost`, `holdOf`, `reachOf`, `knowsHull`.
- `tech.ts`: the *Yard* branch.
- `deep.ts`: `OLD_ONES` holds each foe's story, servants, shrines, omens, despair, waking and endings. Ommoth's setup and omen order are unchanged, so old seeds play the same.
- `game.ts`: builds take a fleet and captains; captains board first and land first; the galleon's strength, refits and Last Muster; foundering, drowning, breakwaters and the risen Atlantis.
- `ai.ts`: buys hulls and captains, studies the Yard, values foundering islands and walls, fears losing ships against the Armada, and goes for the galleon or Atlantis in the Last Dusk.
- `cards.ts`: ***Breakwater***, in the market only against Atlantis. *Rob the Faithful* now pays for any foe's servants.

**Screen and art:**
- Start menu with the foe row (stained-glass plate, threat, story, how to win).
- Build dialog with a stepper for each hull (locked ones name their tech), and a captain stepper.
- Ships drawn smaller for sloops, larger for frigates, with a wake behind clippers. A tricorn badge for captains on ships and garrison banners. A hit counter on wounded frigates.
- Models for the ghost ship, the *Widow's Wake*, the Tidecaller, the graveyard and the coral spire. Bestiary plates VI–VIII.
- Tiles for drowned islands and risen Atlantis; foundering and breakwater rings on the map.
- Foe-aware wards panel, doom track, year report (with floods and refits), battle report, bestiary and end page.
- The tech tree has four columns, two on narrow screens.

**Tests:** `src/engine/fleet.test.ts` (25 tests: hulls, captains, the Armada, Atlantis, and an AI game to the end against each foe). The full suite is 141 tests.

## 6. Balance

The simulator, 60 games against each foe with the AI playing (`SIM=1 SIM_GAMES=60 SIM_FOES=<foe> npx vitest run src/engine/sim.test.ts`):

| Foe | AI win rate |
|---|---|
| Ommoth | 78% (78% before this change) |
| Hollow Armada | 72% |
| Atlantis' Fate | 82% |

Both new foes are within the ±8-point target of Ommoth. The tuning that got them there:
- **Armada:** at first, 25%. The galleon sank about four ships a game sailing into guarded ports. Fixes: ghosts only hunt ships alongside them, the galleon waits off guarded ports until she wakes, her growth was slowed to one hull point per 5 doom, and the AI learned to count each lost ship as doom.
- **Atlantis:** at first, 100%. Burning the only spire ended the threat. Fixes: a Tidecaller rises from the Maw when no spire stands, and each island drowned adds a point of doom.

## 7. Left open

1. **Hull art:** each faction has one ship model, scaled per hull. Hulls with their own rigging (one mast for the sloop, gunports for the frigate) would read better.
2. **Shrine plate:** the bestiary's shrine plate is still Ommoth's black stone for every foe.
3. **The sloop's *small target*:** it has not proved too strong in the simulator, but no human has played it yet.
