import { HIT_ABOVE } from './battle';
import { CARDS, type Card, type CardKind } from './cards';
import { callers, DEEP, DOOM_MAX, galleonDice, HORRORS, isLoneSloop, isWater, musterers, singers, SINGING_GROUNDS } from './deep';
import type { FactionId } from './factions';
import {
  bombardSites, buildCost, buildSites, canBuild, captainsLeft, cardPicks, cardRoutes, cardTargets, carriable, garrisonAt, holdOfShip,
  islandsHeld, islandWorth, isTech, payment, readyIslands, priceOf, roomAt, routes, stats, techCost,
  techLock, toAct, troopRoom, type Action, type Claim, type Fleet, type Game, type Garrison, type PlayerId, type Port, type Ship,
} from './game';
import { HULL_IDS, HULLS, hullOf } from './hulls';
import { knowsHull } from './stats';
import { CENTER, hexDistance, hexKey, includesHex, sameHex, type Hex } from './hex';
import { isIslandAt, ISLANDS, isRisen, terrainAt } from './map';
import type { ObjectiveId } from './objectives';
import { createRng, hashSeed } from './rng';
import { TECH_IDS, TECHS, type TechId } from './tech';

/**
 * A captain's mind, for a seat nobody is playing: the balance harness puts one in the player's chair. Each year it works
 * toward the open ward that breaks soonest, while keeping an eye on islands, coins, its ports, the Deep's shrines and
 * fights it can win. It never looks at the dice before they are thrown, and the same game always plays out the same way.
 *
 * The Deep has no mind to speak of: its moves are rules, and the engine makes them. Asked for the Deep's move, this
 * only says to let it stir.
 */

/** The ward the AI works toward this year, or null if none is open. */
export function targetOf(game: Game, player: PlayerId): ObjectiveId | null {
  const scored = game.players[player]!.scored;
  const open = game.revealed.filter((id) => !scored.includes(id) && !game.broken.includes(id));
  if (open.length === 0) return null;
  const due = (id: ObjectiveId) => game.deadlines[id] ?? Infinity;
  const soonest = Math.min(...open.map(due));
  const pressing = open.filter((id) => due(id) === soonest);
  return pressing[createRng(hashSeed(game.map.seed, game.year, player, 0x7a)).int(0, pressing.length - 1)]!;
}

/** What the AI imagines the board will look like after an action. Battles are only guessed at. */
interface Outlook {
  readonly ships: readonly Ship[];
  readonly garrisons: readonly Garrison[];
  readonly claims: readonly Claim[];
  readonly coins: number;
  /** Worth that the board does not show, such as a good card back in hand. */
  readonly bonus?: number;
}

const WEIGHT = {
  /** Per step closer to the objective. */
  objective: 10,
  /** Per point of coin and mana an island held is worth, since it can be spent every year. */
  island: 1.1,
  /** Per point of worth spent from its islands this year. */
  spent: 0.6,
  coin: 1.2,
  ship: 3,
  /** Per troop, aboard or ashore. */
  troop: 0.7,
  /** Per captain, on top of being a troop. */
  captain: 2,
  /** Per island of its own foundering under Atlantis' Fate. */
  foundering: 1.5,
  plate: 1.5,
  /** Per port of its own: where it builds, and what keeps it in the game. */
  port: 5,
  /** Per shrine of the Choir still standing: each adds doom every year. */
  shrine: 6,
  /** Per temple where the Choir sings, adding doom. */
  singer: 3,
  /** Per island the Drowned hold. */
  drowned: 1.5,
  /** A port of its own with no ship in it and a horror close by. */
  exposed: 2.5,
  /** Per point of strength of difference in a fight about to happen. */
  odds: 3,
  /** Losing every ship, which can lose the game. */
  ruin: 30,
  /** Per ship of its own within a kraken's reach on open water, and not outnumbering it. */
  hunted: 1.2,
  /** Per tile between its nearest ship and the nearest shrine or singing Choir ship: it goes after them. */
  pursuit: 0.9,
};

/** Some indecision, so it does not always pick the same of two equal moves. */
const NOISE = 0.6;

export function chooseAction(game: Game): Action {
  const me = toAct(game);
  if (me === DEEP) return { type: 'deep' };
  if (game.standoff) return choosePledge(game, me);
  const rng = createRng(hashSeed(game.map.seed, game.turn, 0xa1));
  if (game.phase === 'market') return chooseMarket(game, me, rng.next());
  const target = targetOf(game, me);
  const player = game.players[me]!;
  const now: Outlook = { ships: game.ships, garrisons: game.garrisons, claims: game.claims, coins: player.coins };
  const worth = (outlook: Outlook) => value(game, me, target, outlook);

  // Cards cost nothing to play and are discarded at the end of the year anyway, so it plays every one that helps.
  // A pact with the Deep is only worth it while the Sleeper is far from waking.
  const hand = [...player.hand].sort((a, b) => rank(a.kind) - rank(b.kind));
  for (const card of hand) {
    if (cardTargets(game, me, card)?.length === 0) continue;
    const doom = CARDS[card.kind].effect?.doom ?? 0;
    if (doom > 0 && game.deep.doom + doom > DOOM_MAX - 4) continue;
    const action = playCard(game, me, card, worth, now);
    if (action) return action;
  }

  const options: { action: Action; outlook: Outlook }[] = [];
  const moveTo = (ids: readonly number[], to: Hex, carry = false): Outlook => sailOutlook(game, me, now, ids, to, carry);
  /** A sailing option, and the same with the troops ashore taken along when there are any. */
  const sailings = (ids: readonly number[], to: Hex, action: (carry: boolean) => Action) => {
    for (const carry of carriable(game, ids) > 0 ? [false, true] : [false]) options.push({ action: action(carry), outlook: moveTo(ids, to, carry) });
  };

  // Each ship alone, and every ship that can reach a tile together.
  const moves = routes(game);
  for (const key of new Set(moves.map((m) => hexKey(m.to)))) {
    const here = moves.filter((m) => hexKey(m.to) === key);
    const to = here[0]!.to;
    for (const { shipId } of here) sailings([shipId], to, (carry) => ({ type: 'move', shipIds: [shipId], to, carry }));
    const all = here.map((m) => m.shipId).slice(0, roomAt(game, to));
    if (all.length > 1) sailings(all, to, (carry) => ({ type: 'move', shipIds: all, to, carry }));
  }

  // A ship of any hull it knows, a coin's worth of troops, a captain, or a ship with troops; spending islands counts
  // against it, since they buy cards too.
  const { recruit } = stats(player);
  const hulls = HULL_IDS.filter((id) => knowsHull(player, id));
  for (const at of buildSites(game)) {
    const combos: [Fleet, number, number][] = [[{}, Math.min(recruit, troopRoom(game, at, {})), 0]];
    for (const id of hulls) combos.push([{ [id]: 1 }, 0, 0], [{ [id]: 1 }, Math.min(recruit, troopRoom(game, at, { [id]: 1 })), 0]);
    if (captainsLeft(game, me) > 0) combos.push([{}, 0, 1], [{ brigantine: 1 }, 0, 1]);
    for (const [ships, troops, captains] of combos) {
      if (!canBuild(game, at, ships, troops, captains)) continue;
      const paid = payment(game, me, buildCost(player, ships, troops, captains), 'coin')!;
      const built = HULL_IDS.flatMap((id) => Array.from({ length: ships[id] ?? 0 }, () => id));
      const fleet: Ship[] = [
        ...game.ships,
        ...built.map((hull, i): Ship => ({ id: game.nextShipId + i, owner: me, hex: at, troops: 0, plated: false, hull })),
      ];
      let left = troops + captains;
      let leaders = captains;
      const boarded = fleet.map((s) => {
        if (s.owner !== me || !sameHex(s.hex, at) || left <= 0) return s;
        const take = Math.min(left, holdOfShip(game, s) - s.troops);
        if (take <= 0) return s;
        left -= take;
        const led = Math.min(leaders, take);
        leaders -= led;
        return { ...s, troops: s.troops + take, captains: (s.captains ?? 0) + led };
      });
      const lost = paid.exhaust.reduce((n, h) => n + islandWorth(game, me, h).mana, 0);
      options.push({
        action: { type: 'build', at, ships, troops, captains, exhaust: paid.exhaust },
        outlook: { ...now, ships: boarded, coins: now.coins - paid.purse, bonus: -WEIGHT.spent * lost },
      });
    }
  }

  // Bombarding the Drowned: as many of them gone as its ships' dice are likely to hit.
  for (const at of bombardSites(game, me)) {
    const held = garrisonAt(game, at)!;
    const sharpen = stats(player).seaSharpen;
    const hits = game.ships
      .filter((s) => s.owner === me && hexDistance(s.hex, at) <= 1)
      .reduce((n, s) => n + HULLS[hullOf(s)].dice * Math.min(1, (10 - HIT_ABOVE + HULLS[hullOf(s)].sharpen + sharpen) / 10), 0);
    const count = Math.max(0, held.count - Math.round(hits));
    const garrisons = game.garrisons.map((g) => (g === held ? { ...g, count } : g)).filter((g) => g.count > 0);
    options.push({ action: { type: 'bombard', at }, outlook: { ...now, garrisons } });
  }

  // Guns for a port: worth about a ship that never leaves it, more with horrors about.
  for (const at of buildSites(game)) {
    if (!canBuild(game, at, {}, 0, 0, true)) continue;
    const paid = payment(game, me, buildCost(player, {}, 0, 0, true), 'coin')!;
    const lost = paid.exhaust.reduce((n, h) => n + islandWorth(game, me, h).mana, 0);
    const threat = game.ships.some((s) => s.owner === DEEP && hexDistance(s.hex, at) <= 2) ? WEIGHT.ship : 0;
    options.push({
      action: { type: 'build', at, ships: {}, troops: 0, exhaust: paid.exhaust, guns: true },
      outlook: { ...now, coins: now.coins - paid.purse, bonus: WEIGHT.ship + threat - WEIGHT.spent * lost },
    });
  }

  const base = worth(now);
  let best: Action = { type: 'pass' };
  let bestGain = 0;
  for (const option of options) {
    const gain = worth(option.outlook) - base + rng.range(0, NOISE);
    if (gain > bestGain) {
      best = option.action;
      bestGain = gain;
    }
  }
  // Wandering costs nothing but a token that would come back anyway, so it only passes when nothing helps.
  return best;
}

/**
 * The board after ships sail to `to`, taking the troops ashore where they start along if `carry`. On an island the
 * troops aboard go ashore: onto a free or friendly island they claim it; against the Drowned it expects to win only
 * with two troops to spare, and otherwise to lose them all.
 */
function sailOutlook(game: Game, me: PlayerId, now: Outlook, ids: readonly number[], to: Hex, carry: boolean): Outlook {
  let garrisons = [...now.garrisons];
  let ships = now.ships.map((s) => ({ ...s }));
  if (carry) {
    for (const g of garrisons.filter((g) => g.owner === me)) {
      let left = g.count;
      ships = ships.map((s) => {
        if (!ids.includes(s.id) || !sameHex(s.hex, g.hex) || left <= 0) return s;
        const take = Math.min(left, holdOfShip(game, s) - s.troops);
        left -= take;
        return { ...s, troops: s.troops + take };
      });
      garrisons = garrisons.map((x) => (x === g ? { ...x, count: left } : x)).filter((x) => x.count > 0);
    }
  }
  ships = ships.map((s) => (ids.includes(s.id) ? { ...s, hex: to } : s));
  const here = (s: Ship) => sameHex(s.hex, to);
  const count = ships.filter((s) => s.owner === me && here(s)).reduce((n, s) => n + s.troops, 0);
  const captains = ships.filter((s) => s.owner === me && here(s)).reduce((n, s) => n + (s.captains ?? 0), 0);
  if (count === 0 || !isIslandAt(game.map, to) || ships.some((s) => s.owner !== me && here(s))) return { ...now, ships, garrisons };
  ships = ships.map((s) => (s.owner === me && here(s) ? { ...s, troops: 0, captains: 0 } : s));
  const held = garrisons.find((g) => sameHex(g.hex, to));
  const others = garrisons.filter((g) => g !== held);
  const claimed = (): Claim[] =>
    now.claims.some((c) => c.owner === me && sameHex(c.hex, to))
      ? [...now.claims]
      : [...now.claims.filter((c) => !sameHex(c.hex, to)), { owner: me, hex: to, spent: false }];
  if (!held || held.owner === me) {
    const led = captains + (held?.captains ?? 0);
    return { ...now, ships, claims: claimed(), garrisons: [...others, { owner: me, hex: to, count: count + (held?.count ?? 0), captains: led }] };
  }
  // A captain is worth about two troops in an assault; the Court on Atlantis holds its walls like two more.
  const walls = terrainAt(game.map, to) === 'atlantis' ? 2 : 0;
  if (count + captains >= held.count + 2 + walls) {
    return { ...now, ships, claims: claimed(), garrisons: [...others, { owner: me, hex: to, count: Math.max(1, count - held.count), captains }] };
  }
  return { ...now, ships, garrisons };
}

const bestOf = <T>(items: readonly T[], score: (item: T) => number): T | undefined =>
  [...items].sort((a, b) => score(b) - score(a))[0];

/** Cards that draw or give actions first, so the cards they bring can be played too; launching and sailing last. */
const PLAY_ORDER: readonly CardKind[] = [
  'tide', 'chart', 'orders', 'parley', 'souls', 'tear', 'candle', 'hymnal', 'logbook', 'burn', 'index', 'wisp', 'lamplighters', 'bargain',
  'atlas', 'astrolabe', 'pearl', 'codex', 'annals', 'schematics', 'sunstone', 'elder', 'trident', 'harpoon', 'rivets',
  'levy', 'interest', 'sapphire', 'seal', 'ledger', 'charter', 'offering', 'blackmail', 'grapnel', 'sheathing', 'boarding', 'deed',
  // Ally cards late, once their faction's other cards have had a chance to be played; the bell where it can stall a horror.
  'lamplit', 'marginalia', 'collector', 'bosun', 'bell',
  'shipwright', 'gate', 'passage', 'current', 'breeze',
];
const rank = (kind: CardKind) => {
  const i = PLAY_ORDER.indexOf(kind);
  return i < 0 ? PLAY_ORDER.length : i;
};

/** What it would burn: a curse first, then a plain charter once its deck has better money. */
function burnPick(game: Game, me: PlayerId, picks: readonly Card[]): Card | undefined {
  const cursed = picks.find((c) => c.kind === 'cursed');
  if (cursed) return cursed;
  const p = game.players[me]!;
  const bought = [...p.hand, ...p.deck, ...p.discard].filter((c) => CARDS[c.kind].cost > 0).length;
  return bought >= 3 ? picks.find((c) => c.kind === 'charter') : undefined;
}

/** Plays a card where it does the most good, or returns null when it would rather keep it. */
function playCard(game: Game, me: PlayerId, card: Card, worth: (o: Outlook) => number, now: Outlook): Action | null {
  const effect = CARDS[card.kind].effect!;
  const picks = cardPicks(game, me, card);
  let pickId: number | undefined;
  if (picks) {
    const pick = effect.recall ? bestOf(picks, (c) => CARDS[c.kind].cost - (CARDS[c.kind].when === 'turn' ? 0 : 2)) : burnPick(game, me, picks);
    if (effect.recall && !pick) return null;
    pickId = pick?.id;
  }
  const with_ = (action: Action): Action => (pickId === undefined ? action : { ...action, pickId } as Action);

  if (effect.sail) {
    const base = worth(now);
    const tries = cardRoutes(game, me, card).flatMap((r) => (carriable(game, [r.shipId]) > 0 ? [false, true] : [false]).map((carry) => ({ ...r, carry })));
    const after = (r: (typeof tries)[number]) => worth(sailOutlook(game, me, now, [r.shipId], r.to, r.carry));
    const best = bestOf(tries, after);
    if (!best) return null;
    return after(best) - base > 0.5 ? { type: 'card', cardId: card.id, at: best.to, shipId: best.shipId, carry: best.carry } : null;
  }

  const targets = cardTargets(game, me, card);
  if (!targets) return with_({ type: 'card', cardId: card.id });
  const score = (at: Hex) => {
    // A port is best where ships are wanted: near the centre. A new ship is judged like a build.
    if (effect.port) return -hexDistance(at, CENTER);
    if (effect.ship) return worth({ ...now, ships: [...game.ships, { id: game.nextShipId, owner: me, hex: at, troops: 0, plated: false }] });
    // A breakwater goes where the sea is closest to winning.
    if (effect.wall) return includesHex(game.deep.foundering, at) ? 10 : -hexDistance(at, CENTER);
    // A stun goes where it stops the most dice, best of all those about to come for its ships.
    if (effect.stun) {
      const here = game.ships.filter((s) => s.owner === DEEP && !s.stunned && s.horror !== 'sleeper' && hexKey(s.hex) === hexKey(at));
      return here.reduce((n, s) => n + strength(game, s), 0);
    }
    // A strike goes for the Sleeper, or else where it can sink the most.
    if (effect.smite) {
      const here = game.ships.filter((s) => s.owner === DEEP && sameHex(s.hex, at));
      if (here.some((s) => s.horror === 'sleeper' || (s.horror === 'galleon' && game.deep.awake))) return 100;
      if (game.deep.awake && terrainAt(game.map, at) === 'atlantis') return 100;
      const hp = here.map((s) => s.hp ?? HORRORS[s.horror ?? 'cultist'].hp).sort((a, b) => a - b);
      let left = effect.smite;
      let sunk = 0;
      for (const h of hp) if (left >= h) { left -= h; sunk++; }
      return sunk * 10 + Math.min(left, garrisonAt(game, at)?.count ?? 0);
    }
    // Troops and plating go where the fighting is likeliest: nearest a horror, or the Drowned.
    const foes = [...game.ships.filter((s) => s.owner === DEEP).map((s) => s.hex), ...game.garrisons.filter((g) => g.owner === DEEP).map((g) => g.hex)];
    return -Math.min(99, ...foes.map((h) => hexDistance(h, at)));
  };
  const at = bestOf(targets, score)!;
  return with_({ type: 'card', cardId: card.id, at });
}

/** The technologies each faction wants, most wanted first. */
const TECH_ORDER: Record<FactionId, readonly TechId[]> = {
  lantern: [
    'winds', 'lines', 'compass', 'witchlight', 'ledgers', 'charts', 'signals', 'tolls', 'shipyards', 'credit', 'guild', 'marines', 'vanguard',
    'keels', 'carronades', 'mortars', 'scriptorium', 'requiem', 'academy', 'citadels', 'batteries',
  ],
  tithe: [
    'tolls', 'guild', 'credit', 'shipyards', 'batteries', 'ledgers', 'winds', 'marines', 'keels', 'charts', 'signals', 'lines',
    'witchlight', 'carronades', 'vanguard', 'mortars', 'scriptorium', 'requiem', 'compass', 'academy', 'citadels',
  ],
  archive: [
    'ledgers', 'scriptorium', 'requiem', 'charts', 'academy', 'winds', 'tolls', 'credit', 'guild', 'shipyards', 'marines', 'vanguard',
    'keels', 'lines', 'signals', 'compass', 'witchlight', 'carronades', 'mortars', 'citadels', 'batteries',
  ],
  leviathan: [
    'marines', 'vanguard', 'keels', 'carronades', 'mortars', 'citadels', 'winds', 'lines', 'witchlight', 'tolls', 'credit', 'shipyards',
    'ledgers', 'charts', 'signals', 'guild', 'scriptorium', 'requiem', 'academy', 'compass', 'batteries',
  ],
};

/**
 * Buys what it wants most among what it can pay for with mana: the technology its faction wants most of those open to
 * it, or a card. A technology lasts all game, so it counts for more than a card of the same price, and cards that give
 * mana count a little more while there are technologies left to buy.
 */
function chooseMarket(game: Game, me: PlayerId, luck: number): Action {
  const player = game.players[me]!;
  const pays = (cost: number) => payment(game, me, cost, 'mana');
  const learning = player.techs.length < TECH_IDS.length;
  const order = TECH_ORDER[player.faction];
  // Only the technologies face up in the market can be bought.
  const offered = game.market.flatMap((w) => (isTech(w) ? [w.tech] : []));
  const tech = order.find((id) => offered.includes(id) && techLock(game, me, id) === null && pays(techCost(player, id)));
  const techWanted = tech ? TECHS[tech].cost + 4 - order.indexOf(tech) / 4 + (targetOf(game, me) === 'scholar' ? 4 : 0) : -Infinity;
  const wanted = (c: Card) => {
    const info = CARDS[c.kind];
    return (
      info.cost +
      (targetOf(game, me) === 'armada' && c.kind === 'shipwright' ? 3 : 0) +
      (info.effect?.mana && learning ? 2 : 0) +
      // Pacts and cursed gold grow less tempting as the Sleeper nears waking.
      ((info.effect?.doom ?? 0) > 0 ? -game.deep.doom / 2 : 0) +
      (info.effect?.curse ? -1 : 0) +
      (info.affinity === player.faction ? 1 : 0) +
      // An ally card pays more in a deck of its own faction.
      ((info.ally || info.allyEdge) && info.affinity === player.faction ? 1 : 0) +
      luck * 0.5
    );
  };
  const affordable = game.market
    .filter((c): c is Card => !isTech(c) && !!pays(priceOf(player, c.kind)))
    .sort((a, b) => wanted(b) - wanted(a));
  const card = affordable[0];
  if (tech && (!card || techWanted >= wanted(card))) return { type: 'learn', techId: tech, exhaust: pays(techCost(player, tech))!.exhaust };
  return card ? { type: 'buy', cardId: card.id, exhaust: pays(priceOf(player, card.kind))!.exhaust } : { type: 'done' };
}

/** Ports still standing on the outlook: one with another owner's ships on it and none of its owner's burns. */
function standing(game: Game, ships: readonly Ship[], garrisons: readonly Garrison[]): Port[] {
  return game.ports.filter((port) => {
    const here = ships.filter((s) => sameHex(s.hex, port.hex));
    if (here.some((s) => s.owner === port.owner) || !here.some((s) => s.owner !== port.owner)) return true;
    // The Drowned guard their shrine.
    return port.owner === DEEP && garrisons.some((g) => g.owner === DEEP && sameHex(g.hex, port.hex));
  });
}

/** How much a unit counts for in a fight: by its dice, its aim and its toughness. */
const strength = (game: Game, s: Ship): number => {
  if (!s.horror) {
    const hull = HULLS[hullOf(s)];
    const aim = 1 + (hull.sharpen + ((s.captains ?? 0) > 0 ? 1 : 0)) * 0.3;
    return hull.dice * aim * (0.5 + 0.5 * (s.hp ?? hull.hp)) + (s.plated ? 0.5 : 0);
  }
  const info = HORRORS[s.horror];
  const dice = s.horror === 'galleon' ? galleonDice(game.deep.awake ? DOOM_MAX : game.deep.doom) : info.dice;
  const sharpen = s.horror === 'galleon' && game.deep.awake ? 1 : info.sharpen;
  return dice * (1 + sharpen * 0.3) * (0.5 + 0.5 * (s.hp ?? info.hp));
};

/** Where the Old One's servants are doing their rites this year: singing, mustering, or calling the tide. */
function rites(game: Game, board: Parameters<typeof singers>[0]): Hex[] {
  if (game.deep.foe === 'armada') return musterers(board);
  if (game.deep.foe === 'atlantis') return callers({ ...board, claims: game.claims, deep: game.deep });
  return singers(board);
}

function value(game: Game, me: PlayerId, target: ObjectiveId | null, outlook: Outlook): number {
  // In a fight it is at least even in, it counts on winning; in one it is outmatched in, on losing.
  const odds = (hex: Hex) => {
    const here = outlook.ships.filter((o) => sameHex(o.hex, hex));
    const ours = here.filter((o) => o.owner === me).reduce((n, o) => n + strength(game, o), 0);
    const theirs = here.filter((o) => o.owner !== me).reduce((n, o) => n + strength(game, o), 0);
    return { ours, theirs };
  };
  const mine = outlook.ships.filter((s) => {
    if (s.owner !== me) return false;
    const { ours, theirs } = odds(s.hex);
    return theirs === 0 || ours >= theirs;
  });
  const deep = outlook.ships.filter((s) => {
    if (s.owner !== DEEP) return false;
    const { ours, theirs } = odds(s.hex);
    return ours === 0 || ours < theirs;
  });
  const ports = standing(game, [...mine, ...deep], outlook.garrisons);
  const board = { map: game.map, ships: [...mine, ...deep], garrisons: outlook.garrisons, ports };
  const held = islandsHeld(outlook, me).reduce((n, h) => {
    const worth = islandWorth(game, me, h);
    return n + worth.coin + worth.mana;
  }, 0);
  const troops = mine.reduce((n, s) => n + s.troops, 0) + outlook.garrisons.filter((g) => g.owner === me).reduce((n, g) => n + g.count, 0);
  const ownPorts = ports.filter((p) => p.owner === me);
  const exposed = ownPorts.filter(
    (p) => !mine.some((s) => sameHex(s.hex, p.hex)) && deep.some((s) => hexDistance(s.hex, p.hex) <= 2),
  ).length;
  const krakens = deep.filter((s) => s.horror === 'kraken' || s.horror === 'galleon');
  const hunted = mine.filter((s) => {
    if (isLoneSloop({ ships: mine }, s)) return false;
    if (!isWater(game.map, s.hex) && !krakens.some((k) => k.horror === 'galleon')) return false;
    const near = krakens.filter((k) => hexDistance(k.hex, s.hex) <= 1);
    const ours = mine.filter((o) => sameHex(o.hex, s.hex)).reduce((n, o) => n + strength(game, o), 0);
    return near.some((k) => strength(game, k) >= ours);
  }).length;
  const captains = mine.reduce((n, s) => n + (s.captains ?? 0), 0) + outlook.garrisons.filter((g) => g.owner === me).reduce((n, g) => n + (g.captains ?? 0), 0);
  const sinking = islandsHeld(outlook, me).filter((h) => includesHex(game.deep.foundering, h)).length;
  return (
    -WEIGHT.objective * (target ? distanceTo(game, me, target, mine, outlook) : 0) +
    WEIGHT.island * held +
    WEIGHT.coin * outlook.coins +
    WEIGHT.ship * mine.length +
    WEIGHT.troop * troops +
    WEIGHT.captain * captains -
    WEIGHT.foundering * sinking +
    WEIGHT.plate * mine.filter((s) => s.plated).length +
    WEIGHT.port * ownPorts.length -
    WEIGHT.shrine * ports.filter((p) => p.owner === DEEP).length -
    WEIGHT.singer * rites(game, board).length -
    WEIGHT.drowned * outlook.garrisons.filter((g) => g.owner === DEEP).length -
    WEIGHT.exposed * exposed -
    WEIGHT.hunted * hunted -
    WEIGHT.pursuit * pursuit(game, mine, ports, board, outlook.garrisons) +
    fights(game, outlook.ships, me, ports) +
    (outlook.bonus ?? 0)
  );
}

/**
 * Tiles from its nearest ship to the nearest shrine or singing Choir ship, or 0 if there are none. Once the Sleeper is
 * awake, the distance of every ship to the Maw instead, and counting for more: the whole fleet must get there.
 */
function pursuit(game: Game, mine: readonly Ship[], ports: readonly Port[], board: Parameters<typeof singers>[0], garrisons: readonly Garrison[]): number {
  if (mine.length === 0) return 0;
  const sleeper = board.ships.find((s) => s.horror === 'sleeper' || (s.horror === 'galleon' && game.deep.awake));
  if (sleeper) return 3 * mine.reduce((n, s) => n + hexDistance(s.hex, sleeper.hex), 0);
  // Atlantis has risen: every troop must get to the Maw, and taking it is everything.
  if (game.deep.awake && game.deep.foe === 'atlantis') {
    if (garrisons.some((g) => g.owner !== DEEP && sameHex(g.hex, CENTER))) return -200;
    return 3 * mine.reduce((n, s) => n + hexDistance(s.hex, CENTER) * (s.troops > 0 ? 2 : 1), 0);
  }
  const quarry = [...ports.filter((p) => p.owner === DEEP).map((p) => p.hex), ...rites(game, board)];
  const flagship = board.ships.find((s) => s.horror === 'galleon');
  if (flagship) quarry.push(flagship.hex);
  if (quarry.length === 0) return 0;
  return Math.min(...mine.flatMap((s) => quarry.map((h) => hexDistance(s.hex, h))));
}

/**
 * Fights the outlook would start. Each counts for the strength it is likely to sink and lose, and its bounty, and far
 * more when the whole fleet is at stake with no port to rebuild from, since that loses the game. It fears losing more
 * than it likes winning.
 */
function fights(game: Game, ships: readonly Ship[], me: PlayerId, ports: readonly Port[]): number {
  let total = 0;
  const fleet = ships.filter((s) => s.owner === me).length;
  const portless = !ports.some((p) => p.owner === me);
  for (const key of new Set(ships.map((s) => hexKey(s.hex)))) {
    const here = ships.filter((s) => hexKey(s.hex) === key);
    const ours = here.filter((s) => s.owner === me);
    const theirs = here.filter((s) => s.owner !== me);
    if (ours.length === 0 || theirs.length === 0) continue;
    const [a, b] = [ours.reduce((n, s) => n + strength(game, s), 0), theirs.reduce((n, s) => n + strength(game, s), 0)];
    const win = Math.min(0.95, Math.max(0.05, 0.5 + 0.18 * (a - b)));
    total += WEIGHT.odds * (a - b);
    total += win * WEIGHT.coin * theirs.reduce((n, s) => n + (s.horror ? HORRORS[s.horror].bounty : 0), 0);
    // In the Last Dusk nothing is worth keeping: every assault on the Sleeper is worth making.
    if (theirs.some((s) => s.horror === 'sleeper' || (s.horror === 'galleon' && game.deep.awake))) {
      total += 40 + 10 * ours.length;
      continue;
    }
    // Sinking the Widow's Wake takes doom down with her, and leaves her weaker for good.
    if (theirs.some((s) => s.horror === 'galleon')) total += win * 12;
    if (ours.length === fleet) total -= WEIGHT.ruin * (1 - win) * (portless ? 1 : 0.4);
    // Against the Armada, every ship lost is a crew that joins her, and doom with it.
    if (game.deep.foe === 'armada') total -= (1 - win) * ours.length * 4;
  }
  return total;
}

/** Roughly how many moves or builds stand between the fleet and the objective; 0 when it is met. */
function distanceTo(game: Game, me: PlayerId, target: ObjectiveId, fleet: readonly Ship[], outlook: Outlook): number {
  const { garrisons, claims, coins } = outlook;
  const toCenter = (hex: Hex) => hexDistance(hex, CENTER);
  const island = (hex: Hex) => isIslandAt(game.map, hex);
  const mine = garrisons.filter((g) => g.owner === me);
  if (fleet.length === 0) return game.map.radius * 2;
  switch (target) {
    case 'center':
      return Math.min(...fleet.map((s) => toCenter(s.hex)));
    case 'landless':
      return fleet.filter((s) => island(s.hex)).length;
    case 'rim':
      return fleet.reduce((sum, s) => sum + game.map.radius - toCenter(s.hex), 0);
    case 'together': {
      const spread = Math.min(...fleet.map((a) => fleet.reduce((sum, b) => sum + hexDistance(a.hex, b.hex), 0)));
      return spread + Math.max(0, 2 - fleet.length);
    }
    case 'armada':
      return Math.max(0, 5 - fleet.length);
    case 'conquest': {
      // Each missing garrison means troops to raise and an island to reach.
      const carried = fleet.some((s) => s.troops > 0) ? 0 : 1;
      return Math.max(0, 3 - mine.length) * 1.5 + (mine.length >= 3 ? 0 : carried);
    }
    case 'purge': {
      // Each band of the Drowned needs troops carried to it.
      const bands = garrisons.filter((g) => g.owner === DEEP);
      if (bands.length === 0) return 0;
      const carriers = fleet.filter((s) => s.troops > 0);
      const trip = carriers.length === 0 ? 2 : Math.min(...carriers.flatMap((s) => bands.map((g) => hexDistance(s.hex, g.hex))));
      return bands.length * 1.5 + trip;
    }
    case 'hoard':
      return Math.max(0, 10 - coins - readyIslands({ claims }, me).reduce((n, h) => n + islandWorth(game, me, h).coin, 0)) / 2;
    case 'scholar':
      // Nothing at sea brings a technology closer but mana; the market does the rest.
      return Math.max(0, 3 - game.players[me]!.techs.length);
    case 'isles':
      return Math.max(0, 4 - islandsHeld({ claims }, me).length);
    case 'harbours':
      return Math.max(0, 3 - game.ports.filter((p) => p.owner === me).length) * 2;
    case 'pilgrim': {
      const nearest = (terrain: string) => {
        const spots = game.map.tiles.filter((t) => t.terrain === terrain).map((t) => t.hex);
        return spots.length === 0 ? 0 : Math.min(...fleet.flatMap((s) => spots.map((h) => hexDistance(s.hex, h))));
      };
      return nearest('temple') + nearest('ruins') + Math.max(0, 2 - fleet.length);
    }
    case 'silence': {
      // Each singing Choir ship needs a ship of its own sent to sink it.
      const choir = game.ships.filter((s) => s.horror === 'cultist' && SINGING_GROUNDS.has(terrainAt(game.map, s.hex) ?? 'sea'));
      if (choir.length === 0) return 0;
      return choir.length + Math.min(...fleet.flatMap((s) => choir.map((c) => hexDistance(s.hex, c.hex))));
    }
    case 'bastion':
      return Math.max(0, 4 - Math.max(0, ...garrisons.filter((g) => g.owner === me).map((g) => g.count))) * 0.7;
    case 'scattered':
      return Math.max(0, 5 - new Set(fleet.map((s) => hexKey(s.hex))).size);
    case 'frontier': {
      if (claims.some((c) => c.owner === me && isRisen(c.hex))) return 0;
      // Troops carried to the nearest island of the risen ring.
      const shores = game.map.tiles.filter((t) => ISLANDS.has(t.terrain) && isRisen(t.hex)).map((t) => t.hex);
      if (shores.length === 0) return 4;
      const carriers = fleet.filter((s) => s.troops > 0);
      const from = carriers.length > 0 ? carriers : fleet;
      return Math.min(...from.flatMap((s) => shores.map((h) => hexDistance(s.hex, h)))) + (carriers.length > 0 ? 0 : 1.5);
    }
    case 'beacons': {
      // The three ships nearest the edge, each still to reach it.
      const gaps = fleet.map((s) => Math.max(0, game.map.radius - toCenter(s.hex))).sort((a, b) => a - b);
      const lit = new Set(fleet.filter((s) => isRisen(s.hex)).map((s) => hexKey(s.hex))).size;
      return gaps.slice(0, 3).reduce((n, g) => n + g, 0) + Math.max(0, 3 - fleet.length) * 2 + Math.max(0, 3 - lit);
    }
  }
}

/** Battle cards from best to worst, for attacking and for holding on. */
const ATTACK: readonly CardKind[] = ['pact', 'crew', 'chainshot', 'gunners', 'axes', 'broadside', 'grapeshot', 'collectors', 'marque', 'ward', 'conduct'];
const DEFENCE: readonly CardKind[] = ['ward', 'crew', 'chainshot', 'pact', 'broadside', 'grapeshot', 'conduct', 'gunners', 'axes', 'collectors', 'marque'];

/** Its best battle card, chosen without peeking at what the other sides pledged. */
function choosePledge(game: Game, me: PlayerId): Action {
  const { hex, landing } = game.standoff!;
  let ours: number;
  let theirs: number;
  if (landing) {
    const held = garrisonAt(game, hex)!;
    ours = landing.owner === me ? landing.count : held.count;
    theirs = landing.owner === me ? held.count : landing.count;
  } else {
    const here = game.ships.filter((s) => sameHex(s.hex, hex));
    ours = here.filter((s) => s.owner === me).reduce((n, s) => n + strength(game, s), 0);
    theirs = here.filter((s) => s.owner !== me).reduce((n, s) => n + strength(game, s), 0);
  }
  const cards = game.players[me]!.hand.filter((c) => CARDS[c.kind].when === 'battle');
  // Outmatched, it wants to survive the first hits; otherwise it presses the attack.
  const order = ours < theirs ? DEFENCE : ATTACK;
  const pick = [...cards].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
  return { type: 'pledge', cardId: pick?.id ?? null };
}
