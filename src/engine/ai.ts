import { CARDS, type Card, type CardKind } from './cards';
import { FACTIONS, type FactionId } from './factions';
import {
  buildSites, cardPicks, cardRoutes, cardTargets, garrisonAt, islandsHeld, landSites, recallable, recruitSites,
  refitSites, richestRival, roomAt, routes, stats, studyProblem, toAct,
  type Action, type Game, type Garrison, type PlayerId, type Port, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';
import { ISLANDS } from './map';
import type { ObjectiveId } from './objectives';
import { createRng, hashSeed } from './rng';
import { TECH_IDS, type TechId } from './tech';

/**
 * The rivals' minds. Each year an AI picks one face-up objective it has not scored and works toward it, while keeping
 * an eye on islands, coins, its ports and fights it can win. It never looks at the dice before they are thrown, nor at
 * anyone's hand, and the same game always plays out the same way.
 */

/** The objective the AI works toward this year, or null if it has scored them all. */
export function targetOf(game: Game, player: PlayerId): ObjectiveId | null {
  const scored = game.players[player]!.scored;
  const open = game.revealed.filter((id) => !scored.includes(id));
  if (open.length === 0) return null;
  return open[createRng(hashSeed(game.map.seed, game.year, player, 0x7a)).int(0, open.length - 1)]!;
}

/** What the AI imagines the board will look like after an action. Battles are only guessed at. */
interface Outlook {
  readonly ships: readonly Ship[];
  readonly garrisons: readonly Garrison[];
  readonly coins: number;
  readonly rivalCoins: number;
  /** Worth that the board does not show, such as a good card back in hand. */
  readonly bonus?: number;
}

const WEIGHT = {
  /** Per step closer to the objective. */
  objective: 10,
  /** Per island held, since each pays every year. */
  island: 2.2,
  coin: 1.2,
  /** Keeping coins from the richest rival. */
  rivalCoin: 0.6,
  ship: 3,
  /** Per troop, aboard or ashore. */
  troop: 0.7,
  plate: 1.5,
  /** Per port of its own: where it builds, and what keeps it in the game. */
  port: 5,
  /** Per rival port still standing. */
  rivalPort: 2.5,
  /** A port of its own with no ship in it and a rival close by. */
  exposed: 2.5,
  /** Per ship of difference in a fight about to happen. */
  odds: 3,
  /** Losing every ship, which can lose the game. */
  ruin: 30,
  /** Sinking every ship of a portless rival, which knocks them out. */
  conquest: 18,
};

/** Some indecision, so it does not always pick the same of two equal moves. */
const NOISE = 0.6;

export function chooseAction(game: Game): Action {
  const me = toAct(game);
  if (game.standoff) return choosePledge(game, me);
  const rng = createRng(hashSeed(game.map.seed, game.turn, 0xa1));
  if (game.phase === 'market') return chooseMarket(game, me, rng.next());
  const target = targetOf(game, me);
  const player = game.players[me]!;
  const now: Outlook = { ships: game.ships, garrisons: game.garrisons, coins: player.coins, rivalCoins: richestRival(game, me)?.coins ?? 0 };
  const worth = (outlook: Outlook) => value(game, me, target, outlook);

  // Cards cost nothing to play and are discarded at the end of the year anyway, so it plays every one that helps.
  const hand = [...player.hand].sort((a, b) => rank(a.kind) - rank(b.kind));
  for (const card of hand) {
    if (cardTargets(game, me, card)?.length === 0) continue;
    const action = playCard(game, me, card, worth, now);
    if (action) return action;
  }

  const options: { action: Action; outlook: Outlook }[] = [];
  const moveTo = (ids: readonly number[], to: Hex): Outlook => ({
    ...now,
    ships: game.ships.map((s) => (ids.includes(s.id) ? { ...s, hex: to } : s)),
  });

  // Each ship alone, and every ship that can reach a tile together.
  const moves = routes(game, 'move');
  for (const key of new Set(moves.map((m) => hexKey(m.to)))) {
    const here = moves.filter((m) => hexKey(m.to) === key);
    const to = here[0]!.to;
    for (const { shipId } of here) options.push({ action: { type: 'move', shipIds: [shipId], to }, outlook: moveTo([shipId], to) });
    const all = here.map((m) => m.shipId).slice(0, roomAt(game, to));
    if (all.length > 1) options.push({ action: { type: 'move', shipIds: all, to }, outlook: moveTo(all, to) });
  }

  const special = FACTIONS[player.faction].action;
  for (const { shipId, to } of routes(game, 'faction')) {
    const outlook = moveTo([shipId], to);
    const taken = special.kind === 'sail' ? Math.min(special.levy, now.rivalCoins) : 0;
    options.push({ action: { type: 'faction', shipId, to }, outlook: { ...outlook, coins: now.coins + taken, rivalCoins: now.rivalCoins - taken } });
  }
  for (const to of refitSites(game)) {
    const ship = game.ships.find((s) => s.owner === me && !s.plated && hexKey(s.hex) === hexKey(to))!;
    options.push({ action: { type: 'faction', shipId: ship.id, to }, outlook: { ...now, ships: game.ships.map((s) => (s === ship ? { ...s, plated: true } : s)) } });
  }
  const recall = bestOf(recallable(game), (c) => CARDS[c.kind].cost - (CARDS[c.kind].when === 'turn' ? 0 : 2));
  if (recall && CARDS[recall.kind].cost >= 3) {
    options.push({ action: { type: 'faction', pickId: recall.id }, outlook: { ...now, bonus: CARDS[recall.kind].cost * 0.6 } });
  }

  const cost = stats(player).buildCost;
  for (const at of buildSites(game)) {
    const ship: Ship = { id: game.nextShipId, owner: me, hex: at, troops: 0, plated: false };
    options.push({ action: { type: 'build', at }, outlook: { ...now, ships: [...game.ships, ship], coins: now.coins - cost } });
  }

  for (const at of recruitSites(game)) {
    let left = stats(player).recruit;
    const hold = stats(player).hold;
    const ships = game.ships.map((s) => {
      if (s.owner !== me || hexKey(s.hex) !== hexKey(at) || left <= 0) return s;
      const take = Math.min(left, hold - s.troops);
      left -= take;
      return { ...s, troops: s.troops + take };
    });
    options.push({ action: { type: 'recruit', at }, outlook: { ...now, ships, coins: now.coins - 1 } });
  }

  for (const at of landSites(game)) {
    const count = game.ships.filter((s) => s.owner === me && hexKey(s.hex) === hexKey(at)).reduce((n, s) => n + s.troops, 0);
    const held = garrisonAt(game, at);
    const ships = game.ships.map((s) => (s.owner === me && hexKey(s.hex) === hexKey(at) ? { ...s, troops: 0 } : s));
    const others = game.garrisons.filter((g) => hexKey(g.hex) !== hexKey(at));
    if (!held || held.owner === me) {
      options.push({ action: { type: 'land', at }, outlook: { ...now, ships, garrisons: [...others, { owner: me, hex: at, count: count + (held?.count ?? 0) }] } });
    } else if (count >= held.count + 2) {
      // An assault it expects to win, with a few troops to spare.
      options.push({ action: { type: 'land', at }, outlook: { ...now, ships, garrisons: [...others, { owner: me, hex: at, count: count - held.count }] } });
    }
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

const bestOf = <T>(items: readonly T[], score: (item: T) => number): T | undefined =>
  [...items].sort((a, b) => score(b) - score(a))[0];

/** Cards that draw or give actions first, so the cards they bring can be played too; launching and sailing last. */
const PLAY_ORDER: readonly CardKind[] = [
  'tide', 'chart', 'orders', 'parley', 'logbook', 'burn', 'index', 'wisp', 'lamplighters', 'atlas', 'astrolabe', 'pearl',
  'codex', 'annals', 'schematics', 'rivets', 'levy', 'interest', 'sapphire', 'seal', 'ledger', 'charter', 'blackmail',
  'grapnel', 'sheathing', 'boarding', 'deed', 'shipwright', 'gate', 'passage',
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
    const best = bestOf(cardRoutes(game, me, card), (r) => worth({ ...now, ships: game.ships.map((s) => (s.id === r.shipId ? { ...s, hex: r.to } : s)) }));
    if (!best) return null;
    const gain = worth({ ...now, ships: game.ships.map((s) => (s.id === best.shipId ? { ...s, hex: best.to } : s)) }) - base;
    return gain > 0.5 ? { type: 'card', cardId: card.id, at: best.to, shipId: best.shipId } : null;
  }

  const targets = cardTargets(game, me, card);
  if (!targets) return with_({ type: 'card', cardId: card.id });
  const score = (at: Hex) => {
    // A port is best where ships are wanted: near the centre. A new ship is judged like a build.
    if (effect.port) return -hexDistance(at, CENTER);
    if (effect.ship) return worth({ ...now, ships: [...game.ships, { id: game.nextShipId, owner: me, hex: at, troops: 0, plated: false }] });
    // Troops and plating go where the fighting is likeliest: nearest a rival.
    const rivals = game.ships.filter((s) => s.owner !== me);
    return -Math.min(99, ...rivals.map((s) => hexDistance(s.hex, at)));
  };
  const at = bestOf(targets, score)!;
  return with_({ type: 'card', cardId: card.id, at });
}

/** What each faction studies first. */
const TECH_ORDER: Record<FactionId, readonly TechId[]> = {
  lantern: ['winds', 'ledgers', 'charts', 'compass', 'shipyards', 'marines', 'guild', 'carronades', 'citadels'],
  tithe: ['ledgers', 'shipyards', 'winds', 'guild', 'marines', 'charts', 'carronades', 'compass', 'citadels'],
  archive: ['ledgers', 'winds', 'shipyards', 'guild', 'charts', 'marines', 'compass', 'carronades', 'citadels'],
  leviathan: ['marines', 'carronades', 'winds', 'citadels', 'ledgers', 'shipyards', 'charts', 'guild', 'compass'],
};

/**
 * Studies a technology whenever it can, then buys the card it wants most among those it can afford, keeping enough to
 * build while its fleet is small. Lore is rare, so it reaches for lore cards while its tree is unfinished.
 */
function chooseMarket(game: Game, me: PlayerId, luck: number): Action {
  const player = game.players[me]!;
  const tech = TECH_ORDER[player.faction].find((id) => studyProblem(game, id) === null);
  if (tech) return { type: 'study', techId: tech };
  const fleet = game.ships.filter((s) => s.owner === me).length;
  const budget = player.coins - (fleet < 3 ? stats(player).buildCost : 0);
  const learning = player.techs.length < TECH_IDS.length;
  const wanted = (c: Card) => {
    const info = CARDS[c.kind];
    return (
      info.cost +
      (targetOf(game, me) === 'armada' && c.kind === 'shipwright' ? 3 : 0) +
      (info.rare && learning ? 3 : 0) +
      (info.affinity === player.faction ? 1 : 0) +
      luck * 0.5
    );
  };
  const affordable = game.market.filter((c) => CARDS[c.kind].cost <= budget).sort((a, b) => wanted(b) - wanted(a));
  return affordable[0] ? { type: 'buy', cardId: affordable[0].id } : { type: 'done' };
}

/** Ports still standing on the outlook: one with a rival's ships on it and none of its owner's falls. */
function standing(game: Game, ships: readonly Ship[]): Port[] {
  return game.ports.filter((port) => {
    const here = ships.filter((s) => hexKey(s.hex) === hexKey(port.hex));
    return here.some((s) => s.owner === port.owner) || !here.some((s) => s.owner !== port.owner);
  });
}

function value(game: Game, me: PlayerId, target: ObjectiveId | null, outlook: Outlook): number {
  // Ships in a fight they do not outnumber are counted as lost: it hopes for nothing from them.
  const mine = outlook.ships.filter((s) => {
    if (s.owner !== me) return false;
    const here = outlook.ships.filter((o) => hexKey(o.hex) === hexKey(s.hex));
    const ours = here.filter((o) => o.owner === me).length;
    return ours === here.length || ours > here.length - ours;
  });
  const ports = standing(game, outlook.ships);
  const board = { map: game.map, ships: [...mine, ...outlook.ships.filter((s) => s.owner !== me)], garrisons: outlook.garrisons, ports };
  const held = islandsHeld(board, me);
  const troops = mine.reduce((n, s) => n + s.troops, 0) + outlook.garrisons.filter((g) => g.owner === me).reduce((n, g) => n + g.count, 0);
  const ownPorts = ports.filter((p) => p.owner === me);
  const exposed = ownPorts.filter(
    (p) =>
      !mine.some((s) => hexKey(s.hex) === hexKey(p.hex)) &&
      outlook.ships.some((s) => s.owner !== me && hexDistance(s.hex, p.hex) <= 1),
  ).length;
  return (
    -WEIGHT.objective * (target ? distanceTo(game, me, target, mine, outlook.garrisons, outlook.coins) : 0) +
    WEIGHT.island * held.length * stats(game.players[me]!).islandPay +
    WEIGHT.coin * outlook.coins -
    WEIGHT.rivalCoin * outlook.rivalCoins +
    WEIGHT.ship * mine.length +
    WEIGHT.troop * troops +
    WEIGHT.plate * mine.filter((s) => s.plated).length +
    WEIGHT.port * ownPorts.length -
    WEIGHT.rivalPort * ports.filter((p) => p.owner !== me).length -
    WEIGHT.exposed * exposed +
    fights(outlook.ships, me, ports) +
    (outlook.bonus ?? 0)
  );
}

/**
 * Fights the outlook would start. Each counts for the ships it is likely to sink and lose, and far more when a whole
 * fleet is at stake with no port to rebuild from, since that knocks a player out. It fears losing more than it likes
 * winning.
 */
function fights(ships: readonly Ship[], me: PlayerId, ports: readonly Port[]): number {
  let total = 0;
  const fleet = (owner: PlayerId) => ships.filter((s) => s.owner === owner).length;
  const portless = (owner: PlayerId) => !ports.some((p) => p.owner === owner);
  for (const key of new Set(ships.map((s) => hexKey(s.hex)))) {
    const here = ships.filter((s) => hexKey(s.hex) === key);
    const ours = here.filter((s) => s.owner === me);
    const theirs = here.filter((s) => s.owner !== me);
    if (ours.length === 0 || theirs.length === 0) continue;
    const strength = (side: readonly Ship[]) => side.length + side.filter((s) => s.plated).length * 0.5;
    total += WEIGHT.odds * (strength(ours) - strength(theirs));
    const wiped = (side: number, other: number) => Math.min(0.95, Math.max(0.05, 0.59 + 0.2 * (other - side)));
    if (ours.length === fleet(me)) total -= WEIGHT.ruin * wiped(ours.length, theirs.length) * (portless(me) ? 1 : 0.4);
    const owners = new Set(theirs.map((s) => s.owner));
    if (owners.size === 1) {
      const rival = [...owners][0]!;
      if (theirs.length === fleet(rival) && portless(rival)) total += WEIGHT.conquest * wiped(theirs.length, ours.length);
    }
  }
  return total;
}

/** Roughly how many moves or builds stand between the fleet and the objective; 0 when it is met. */
function distanceTo(game: Game, me: PlayerId, target: ObjectiveId, fleet: readonly Ship[], garrisons: readonly Garrison[], coins: number): number {
  const toCenter = (hex: Hex) => hexDistance(hex, CENTER);
  const island = (hex: Hex) => ISLANDS.has(game.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))?.terrain ?? 'sea');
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
    case 'beachhead': {
      const rivals = game.ports.filter((p) => p.owner !== me).map((p) => p.hex);
      if (rivals.length === 0) return 0;
      if (mine.some((g) => rivals.some((p) => hexDistance(p, g.hex) <= 2))) return 0;
      const carriers = fleet.filter((s) => s.troops > 0);
      if (carriers.length === 0) return game.map.radius;
      return Math.min(...carriers.flatMap((s) => rivals.map((p) => Math.max(0, hexDistance(s.hex, p) - 2)))) + 1;
    }
    case 'hoard':
      return Math.max(0, 10 - coins) / 2;
    case 'scholar':
      // Nothing at sea brings lore closer; the market does that.
      return Math.max(0, 2 - game.players[me]!.techs.length);
    case 'isles':
      return Math.max(0, 4 - islandsHeld({ map: game.map, ships: fleet, garrisons }, me).length);
    case 'harbours':
      return Math.max(0, 3 - game.ports.filter((p) => p.owner === me).length) * 2;
    case 'pilgrim': {
      const nearest = (terrain: string) => {
        const spots = game.map.tiles.filter((t) => t.terrain === terrain).map((t) => t.hex);
        return spots.length === 0 ? 0 : Math.min(...fleet.flatMap((s) => spots.map((h) => hexDistance(s.hex, h))));
      };
      return nearest('temple') + nearest('ruins') + Math.max(0, 2 - fleet.length);
    }
    case 'blockade': {
      const rivals = game.ports.filter((p) => p.owner !== me).map((p) => p.hex);
      if (rivals.length === 0) return 0;
      return Math.min(...fleet.flatMap((s) => rivals.map((p) => Math.abs(hexDistance(s.hex, p) - 1))));
    }
    case 'bastion':
      return Math.max(0, 4 - Math.max(0, ...garrisons.filter((g) => g.owner === me).map((g) => g.count))) * 0.7;
    case 'scattered':
      return Math.max(0, 5 - new Set(fleet.map((s) => hexKey(s.hex))).size);
  }
}

/** Battle cards from best to worst, for attacking and for holding on. */
const ATTACK: readonly CardKind[] = ['pact', 'broadside', 'gunners', 'collectors', 'marque', 'ward', 'conduct'];
const DEFENCE: readonly CardKind[] = ['ward', 'pact', 'conduct', 'broadside', 'gunners', 'collectors', 'marque'];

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
    const here = game.ships.filter((s) => hexKey(s.hex) === hexKey(hex));
    ours = here.filter((s) => s.owner === me).length;
    theirs = here.length - ours;
  }
  const cards = game.players[me]!.hand.filter((c) => CARDS[c.kind].when === 'battle');
  // Outnumbered, it wants to survive the first hits; otherwise it presses the attack.
  const order = ours < theirs ? DEFENCE : ATTACK;
  const pick = [...cards].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
  return { type: 'pledge', cardId: pick?.id ?? null };
}
