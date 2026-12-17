import { CARDS, type Card, type CardKind } from './cards';
import {
  BUILD_COST, buildSites, cardTargets, islandsHeld, rivalOf, roomAt, routes, toAct,
  type Action, type Game, type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';
import { ISLANDS } from './map';
import type { ObjectiveId } from './objectives';
import { createRng, hashSeed } from './rng';

/**
 * The rival's mind. Each year it picks one face-up objective it has not scored and works toward it, while keeping an
 * eye on islands, coins and fights it can win. It never looks at the dice before they are thrown, nor at the player's
 * hand, and the same game always plays out the same way.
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
  readonly coins: number;
  readonly rivalCoins: number;
}

const WEIGHT = {
  /** Per step closer to the objective. */
  objective: 10,
  /** Per island held, since each pays every year. */
  island: 2.2,
  coin: 1.2,
  /** Keeping coins from the rival. */
  rivalCoin: 0.6,
  ship: 3,
  /** Per ship of difference in a fight about to happen. */
  odds: 3,
  /** Losing every ship, which loses the game. */
  ruin: 30,
  /** Sinking every rival ship, which wins it. */
  conquest: 18,
};

/** Some indecision, so it does not always pick the same of two equal moves. */
const NOISE = 0.6;

export function chooseAction(game: Game): Action {
  const me = toAct(game);
  if (game.standoff) return choosePledge(game, me);
  const rng = createRng(hashSeed(game.map.seed, game.turn, 0xa1));
  if (game.phase === 'market') return chooseBuy(game, me, rng.next());
  const target = targetOf(game, me);
  const player = game.players[me]!;
  const now: Outlook = { ships: game.ships, coins: player.coins, rivalCoins: rivalOf(game, me).coins };
  const worth = (outlook: Outlook) => value(game, me, target, outlook);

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

  for (const { shipId, to } of routes(game, 'faction')) {
    const outlook = moveTo([shipId], to);
    const taken = Math.min(1, now.rivalCoins);
    options.push({
      action: { type: 'faction', shipId, to },
      outlook: player.faction === 'tithe' ? { ...outlook, coins: now.coins + taken, rivalCoins: now.rivalCoins - taken } : outlook,
    });
  }

  for (const at of buildSites(game)) {
    const ship: Ship = { id: game.nextShipId, owner: me, hex: at };
    options.push({ action: { type: 'build', at }, outlook: { ...now, ships: [...game.ships, ship], coins: now.coins - BUILD_COST } });
  }

  // Cards cost nothing to play and are discarded at the end of the year anyway, so it plays every one it can.
  const card = [...player.hand].sort((a, b) => PLAY_ORDER.indexOf(a.kind) - PLAY_ORDER.indexOf(b.kind)).find((c) => cardTargets(game, me, c)?.length !== 0);
  if (card) return playCard(game, me, card, worth, now);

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

/** Cards that draw or give actions first, so the cards they bring can be played too; launching ships last. */
const PLAY_ORDER: readonly CardKind[] = ['chart', 'orders', 'parley', 'wisp', 'levy', 'sapphire', 'seal', 'ledger', 'charter', 'blackmail', 'deed', 'shipwright'];

/** Plays a card, on the tile where it does the most good if it needs one. */
function playCard(game: Game, me: PlayerId, card: Card, worth: (o: Outlook) => number, now: Outlook): Action {
  const targets = cardTargets(game, me, card);
  if (!targets) return { type: 'card', cardId: card.id };
  const score = (at: Hex) => {
    // A port is best where ships are wanted: near the centre. A new ship is judged like a build.
    if (CARDS[card.kind].effect?.port) return -hexDistance(at, CENTER);
    return worth({ ...now, ships: [...game.ships, { id: game.nextShipId, owner: me, hex: at }] });
  };
  const at = [...targets].sort((a, b) => score(b) - score(a))[0]!;
  return { type: 'card', cardId: card.id, at };
}

/** Buys the dearest card it can afford, keeping enough to build while its fleet is small. */
function chooseBuy(game: Game, me: PlayerId, luck: number): Action {
  const player = game.players[me]!;
  const fleet = game.ships.filter((s) => s.owner === me).length;
  const budget = player.coins - (fleet < 3 ? BUILD_COST : 0);
  const wanted = (c: Card) => CARDS[c.kind].cost + (targetOf(game, me) === 'armada' && c.kind === 'shipwright' ? 3 : 0) + luck * 0.5;
  const affordable = game.market.filter((c) => CARDS[c.kind].cost <= budget).sort((a, b) => wanted(b) - wanted(a));
  return affordable[0] ? { type: 'buy', cardId: affordable[0].id } : { type: 'done' };
}

function value(game: Game, me: PlayerId, target: ObjectiveId | null, outlook: Outlook): number {
  // Ships in a fight they do not outnumber are counted as lost: it hopes for nothing from them.
  const mine = outlook.ships.filter((s) => {
    if (s.owner !== me) return false;
    const here = outlook.ships.filter((o) => hexKey(o.hex) === hexKey(s.hex));
    const ours = here.filter((o) => o.owner === me).length;
    return ours === here.length || ours > here.length - ours;
  });
  const held = islandsHeld({ map: game.map, ships: mine }, me);
  return (
    -WEIGHT.objective * (target ? distanceTo(game, target, mine) : 0) +
    WEIGHT.island * held.length +
    WEIGHT.coin * outlook.coins -
    WEIGHT.rivalCoin * outlook.rivalCoins +
    WEIGHT.ship * mine.length +
    fights(outlook.ships, me)
  );
}

/**
 * Fights the outlook would start. Each counts for the ships it is likely to sink and lose, and far more when a whole
 * fleet is at stake, since a side with no ships left loses the game. It fears losing more than it likes winning.
 */
function fights(ships: readonly Ship[], me: PlayerId): number {
  let total = 0;
  for (const key of new Set(ships.map((s) => hexKey(s.hex)))) {
    const here = ships.filter((s) => hexKey(s.hex) === key);
    const ours = here.filter((s) => s.owner === me).length;
    const theirs = here.length - ours;
    if (ours === 0 || theirs === 0) continue;
    total += WEIGHT.odds * (ours - theirs);
    const wiped = (side: number, other: number) => Math.min(0.95, Math.max(0.05, 0.59 + 0.2 * (other - side)));
    if (ours === ships.filter((s) => s.owner === me).length) total -= WEIGHT.ruin * wiped(ours, theirs);
    if (theirs === ships.filter((s) => s.owner !== me).length) total += WEIGHT.conquest * wiped(theirs, ours);
  }
  return total;
}

/** Roughly how many moves or builds stand between the fleet and the objective; 0 when it is met. */
function distanceTo(game: Game, target: ObjectiveId, fleet: readonly Ship[]): number {
  if (fleet.length === 0) return game.map.radius * 2;
  const toCenter = (hex: Hex) => hexDistance(hex, CENTER);
  const island = (hex: Hex) => ISLANDS.has(game.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))?.terrain ?? 'sea');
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
  }
}

/** Battle cards from best to worst, for attacking and for holding on. */
const ATTACK: readonly CardKind[] = ['pact', 'gunners', 'marque', 'ward', 'conduct'];
const DEFENCE: readonly CardKind[] = ['ward', 'pact', 'conduct', 'gunners', 'marque'];

/** Its best battle card, chosen without peeking at what the other side pledged. */
function choosePledge(game: Game, me: PlayerId): Action {
  const { hex } = game.standoff!;
  const here = game.ships.filter((s) => hexKey(s.hex) === hexKey(hex));
  const ours = here.filter((s) => s.owner === me).length;
  const cards = game.players[me]!.hand.filter((c) => CARDS[c.kind].when === 'battle');
  // Outnumbered, it wants to survive the first hits; otherwise it presses the attack.
  const order = ours < here.length - ours ? DEFENCE : ATTACK;
  const pick = [...cards].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
  return { type: 'pledge', cardId: pick?.id ?? null };
}
