# Plan: the Sleeper beneath the dusk

Status: implemented 2026-12-18.

The game gets a story and a single, lopsided enemy. The two AI rival captains are gone. You sail alone against **the Deep**: a cult fleet, monsters, and a god waking up underneath it all. The story is in the spirit of Arkham Horror: enemies keep appearing across the map, while a doom track counts down to the awakening of a Great Old One.

## Decisions

| Question | Decision |
|---|---|
| The AI rivals | **Replaced.** It is a solo game: you against the Deep. |
| When the god wakes | **A final confrontation.** It surfaces at the Maw. You have one last year to sink it, or the game is lost. |

## The story

At the first dusk the sun did not set. It fell into the sea, and something at the bottom of the Maw swallowed it. That is **Ommoth, the Drowned Sun**. It has slept on the sun ever since, and the world has been stuck at dusk. Its dreams leak up as monsters.

**The Gloaming Choir** sail black ships with green lanterns. They sing at the old temples to wake their god, and when it wakes the last light goes out.

Five **wards** can bind Ommoth for another age. Your faction has taken it on itself to raise them.

## The doom track

- Doom starts at 0. At **15** the Sleeper wakes.
- Doom only moves at the end of a year, in **the Sleeper's turn** (the Mythos phase in Arkham):

| Cause | Doom |
|---|---|
| The Sleeper turns in its sleep | +1 every year |
| Each rite: a temple or ruin where a Choir ship sings. That ship is used up | +1 |
| Each ward that breaks (not sealed by its deadline) | +2 |
| The omen *The Sleeper Dreams* | +1 |
| Burning a shrine (during the year) | −1, at once |

## Wards (the old objectives)

- **Two** wards are face up at the start, and one more is turned each year. Each must be **sealed within 3 years**: by the end of the year shown on it.
- At the end of a year, **every** ward you meet is sealed. That is one more than before, which allowed one a year. With no rival in the race, a busy year should pay off.
- A ward not sealed in time **breaks**: +2 doom, and it is gone.
- **Seal 5 wards** and you win. Each ward sealed also weakens the Sleeper for the final confrontation.
- Two objectives assumed rivals. They are replaced:
  - *Beachhead* becomes ***Purge the Drowned***: no Drowned on any island.
  - *Blockade* becomes ***Silence the Choir***: no Choir ship singing at a temple or ruin.

## The Deep's forces

These are not a mirror of the player. The Deep has no deck, no market and no coins. Each kind follows one plain rule, so the player can read what is coming.

| Force | Stored as | Rule | Fighting it | Bounty |
|---|---|---|---|---|
| **Choir ship** | a ship, owner `DEEP` | Sails for an undefended port of yours within 2 tiles to burn it. Otherwise the first one on a temple or ruin stays and sings; the rest head for the nearest temple or ruin no other Choir ship has claimed. At year's end each singer finishes its rite and is gone. | 1 die, 1 hit | 1 coin |
| **Kraken** | a ship, owner `DEEP` | Hunts the nearest of your ships within 3 tiles on open water. It **cannot go onto islands**, so islands are a refuge. Otherwise it drifts toward the Maw. | 2 dice, 2 hits; wounds last | 2 coins |
| **The Drowned** | a garrison, owner `DEEP` | Come ashore on islands and hold them, so the islands pay you nothing. Taken back by landing troops. | land battle; they defend 1 lower | – |
| **Choir shrine** | a port, owner `DEEP` | Never on a temple: it stands on a haunted cove, jungle or beach, so its ships must sail to sing. Launches a Choir ship every year. Burned when your ships stand on it with no Choir ship there, unless the Drowned guard it. | – | −1 doom |
| **Ommoth** | a ship, owner `DEEP` | Only on waking. Sits on the Maw. | 2 dice hitting on 7+; 6 hits, −1 for each ward sealed (at least 2) | victory |

### Stirrings: the Deep's turns during the year
- Each year the Deep has **2 + doom ÷ 4** stirrings (rounded down).
- After each of your turns that ends (a token spent, or a pass), the Deep stirs once if it has a stirring left. **Every** horror then acts at once.
- A horror that runs into your ships starts a battle, and the rest of the stirring goes on after it.
- Once you pass, the Deep spends the stirrings it has left. So passing early does not starve it.

### The Sleeper's turn: the Mythos at year's end
1. Doom rises (see the table above).
2. Each shrine launches a Choir ship, up to 3 Choir ships in all.
3. One **omen** is drawn from a shuffled deck of 9:

| Omen | Effect |
|---|---|
| *The Choir Gathers* | another Choir ship at every shrine (a shrine is raised first if none stands) |
| *Black Water* | a kraken rises by the Maw (at most 3) |
| *The Drowned Walk* | 2 Drowned come ashore on the free island nearest your fleet |
| *A Shrine Is Raised* | a new shrine on a Drowned island, or on a far temple or ruin |
| *The Sleeper Dreams* | +1 doom |
| *Red Moon* | one action token fewer next year |
| *Whispers in the Rigging* | a Cursed Doubloon into your discard pile |
| *Tide of Bones* | every Drowned garrison grows by 1 |
| *A Held Breath* | nothing at all |

4. At 15 doom, **Ommoth wakes** and surfaces on the Maw. Your ships there are flung to the tiles around it.

### The final confrontation
- The year after the awakening is **the Last Dusk**. Sail onto the Maw and fight it. Its wounds last from battle to battle.
- Sink it and you win at once.
- If it is still there when that year ends, the game is lost.
- Sealing your 5th ward at the end of the Last Dusk still wins: the wards bind it again.

## Setup
- **You:** a port and a ship on the southern rim, as now.
- **The Deep:**
  - a shrine with a Choir ship, on the haunted cove, jungle or beach farthest from your port
  - 2 Drowned on the island nearest the Maw, at least 2 tiles from your port
  - doom 0

## The deck: the sea's black market
The market draws on pirate ghost stories and on Innsmouth: cursed gold, ghost crews, reef bargains, drowned books. Cards are stronger than before, and the strongest have a price:
- **Pacts** raise doom by 1 when played: *The Reef Bargain* (6 coins, 2 actions), *Choir Hymnal* (2 lore, 2 cards), *Oracle's Pearl* (5 lore).
- **Cursed treasure** puts a Cursed Doubloon in your discard pile: *Reef Gold* (4 coins), *Cursed Gold* (6 coins).
- **Strikes** hit the Deep outside battle, on or next to your ships: the weakest horrors first, then the Drowned. Sunk horrors pay their bounty, and a strike can sink the woken Sleeper. *Whaler's Harpoon* deals 2 hits, *Sea King's Trident* (rare) deals 4.
- The ***Elder Sign*** burns a shrine on or next to your ships, even one the Drowned guard (doom −1). The rare ***Sun Shard*** lowers doom by 2.
- Bounties: *Tithe Ledger* pays 1 coin + 1 a horror; *The Black Spot* pays 3 a horror (two at most); *Rob the Choir* pays 3 for each Choir ship nearby.
- Battle cards: *Sea Witch's Charm* (3 shields), *Drowned Gunners* (3 dice), *Crew of the Damned* (2 shields, 2 dice), *Silver Shot* (a die per ship and a shield), *Wreckers' Hooks* (each hit on a horror pays 2), *Kraken Pact* (hit on 6, one more die).
- Lore is no longer only on rare cards: *Mermaid's Tear* (2 coins' worth) gives 1, and the *Choir Hymnal* gives 2.

## Technologies
- They are studied at sea, on the player's own turn, whenever there is lore for them. Studying is free, takes no token and works at once (*Trade Winds* gives its token this year).
- There is no yearly limit, so strategy tokens are gone. A player who still has lore to spend is not passed automatically.
- The technologies open by themselves when lore is gained and something can be studied. The lore counter in the dock glows and opens them too.
- The market no longer sells technologies.

## Cards and factions that pointed at rivals
- ***Collect the Tithe***: the islanders pay you the coin.
- **The tale *Wreckers*:** the cargo is sold to the Choir. You lose 1 coin.

## The AI
- No AI rivals remain.
- `chooseAction` answers for the Deep with `{ type: 'deep' }`. The Deep's moves are rules, not choices, and live in the engine.
- The captain AI still plays the player's seat in the balance harness. It now values:
  - sinking horrors and burning shrines
  - keeping clear of krakens unless it outnumbers them
  - the ward with the nearest deadline
  - going all in against Ommoth in the Last Dusk

## Balance
300 games of the captain AI with `npm run sim`:
- Games last 6.3 years on average.
- With the new deck the AI wins 26% (it was 17%): 9% by wards, 17% by sinking Ommoth. It loses 74% to the awakening, and never to sinking.
- Wins by faction: Lantern 35%, Archive 29%, Leviathan 28%, Tithe 12%.
- Doom a year comes from: the Sleeper stirring (1.00), rites (0.90), broken wards (1.01), and dreams (0.11).

The captain AI is a weak player, so a person should win more often. The tuning knobs are `DOOM_MAX`, `HORROR_CAP`, `OPENING_WARDS` and the Sleeper's hits.

## The screen
- The top counter shows wards sealed out of 5 and a doom meter, with an eye that opens as doom rises.
- The wards panel lists each ward with its deadline. A ward due this year is marked in red.
- The year's report gains *The Sleeper stirs*: doom before and after with each cause, the omen, and any Choir ships launched.
- Horrors, shrines and the Maw have their own carved models on the map. Tap one to read its bestiary page.
- In battle, the Deep fights as its own side with green dice.
- There are four endings: *The Sleeper is bound* (wards), *Dawn* (Ommoth sunk), *The last dusk* (awakened) and *Lost at sea*.
