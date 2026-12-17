<script lang="ts">
  import { chooseAction } from '../engine/ai';
  import { FACTIONS } from '../engine/factions';
  import type { Battle } from '../engine/battle';
  import { CARDS } from '../engine/cards';
  import {
    applyAction, BUILD_COST, buildSites, cardProblem, cardTargets, newGame, portsOf, rivalOf, roomAt, routes, toAct,
    type Action, type Card, type Game, type Player, type PlayerId, type Ship, type YearEnd,
  } from '../engine/game';
  import { hexKey, type Hex } from '../engine/hex';
  import { TERRAIN_NAMES, type Tile } from '../engine/map';
  import { OBJECTIVES } from '../engine/objectives';
  import { drawCard } from '../render/cards';
  import { drawTile } from '../render/tiles';
  import { ACTION_TOKEN, FACTION_TOKEN } from '../render/icons';
  import { drawShip } from '../render/ship';
  import BattleReport from './BattleReport.svelte';
  import Dialog from './Dialog.svelte';
  import EndPage from './EndPage.svelte';
  import FactionSheet from './FactionSheet.svelte';
  import Hand from './Hand.svelte';
  import MapView from './MapView.svelte';
  import Objectives from './Objectives.svelte';
  import Market from './Market.svelte';
  import Pledge from './Pledge.svelte';
  import Rail from './Rail.svelte';
  import ShipPicker from './ShipPicker.svelte';
  import VictoryCounter from './VictoryCounter.svelte';
  import YearReport from './YearReport.svelte';

  const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;

  /** ?seed=123 reopens a given map. */
  function seedFromUrl(): number {
    const raw = new URLSearchParams(location.search).get('seed');
    return raw && /^\d{1,9}$/.test(raw) ? Number(raw) : randomSeed();
  }

  let game = $state.raw(newGame(seedFromUrl()));
  /** The player at this screen. */
  const ME: PlayerId = 0;
  /** Long enough to watch each ship arrive before the next one leaves. */
  const AI_DELAY = 1100;
  /** Choosing a battle card is quicker than sailing. */
  const PLEDGE_DELAY = 600;
  /** Cards and purchases come quickly, one after another. */
  const CARD_DELAY = 650;
  const BATTLE_DELAY = 900;

  const me = $derived(game.players[ME]!);
  const active = $derived(game.players[game.active]!);
  /** Whoever the game waits for: usually the active player, but both sides choose battle cards. */
  const actor = $derived(game.players[toAct(game)]!);
  const rival = $derived(rivalOf(game, ME));
  const nameOf = (player: Player) => FACTIONS[player.faction].name;
  const factionOf = (player: PlayerId) => game.players[player]!.faction;
  const sameHex = (a: Hex, b: Hex) => hexKey(a) === hexKey(b);

  /** A fight still being shown. The game has moved on, but the screen waits for it. */
  let battle = $state.raw<Battle | null>(null);
  let battleOpen = $state(false);
  /** The end-of-year news, shown once any battle has been seen. */
  let report = $state.raw<YearEnd | null>(null);
  /** Ships stay in view until the player has seen how they sank. */
  const shipsShown = $derived.by(() => {
    const lost = battle?.combatants.filter((c) => !game.ships.some((s) => s.id === c.id)) ?? [];
    return [...game.ships, ...lost];
  });
  /** Something on screen the game waits for the player to see. */
  const busy = $derived(battle !== null || report !== null);
  const over = $derived(game.result !== null && !busy);
  const myTurn = $derived(game.active === ME && game.phase === 'sail' && !game.result && !game.standoff && !busy);
  const shopping = $derived(game.phase === 'market' && game.active === ME && !game.result && !busy);
  /** The rival's latest purchase, told in the market. */
  let marketNews = $state('');
  const pledging = $derived(game.standoff !== null && toAct(game) === ME && !busy);

  $effect(() => history.replaceState(null, '', `?seed=${game.map.seed}`));

  $effect(() => {
    if (actor.controller !== 'ai' || game.result || busy) return;
    const action = chooseAction(game);
    const quick = ['card', 'buy', 'done'].includes(action.type);
    const timer = setTimeout(() => dispatch(action), game.standoff ? PLEDGE_DELAY : quick ? CARD_DELAY : AI_DELAY);
    return () => clearTimeout(timer);
  });

  /** Lets the ships meet before the dice come out. */
  $effect(() => {
    if (!battle) return;
    const timer = setTimeout(() => (battleOpen = true), BATTLE_DELAY);
    return () => clearTimeout(timer);
  });

  function endBattle() {
    battle = null;
    battleOpen = false;
  }

  type Panel = 'menu' | 'objectives' | 'faction';
  let panel = $state<Panel | null>(null);
  /** Whose faction sheet the 'faction' panel shows. */
  let sheetOf = $state<PlayerId>(ME);
  const sheetPlayer = $derived(game.players[sheetOf]!);
  let handOpen = $state(false);
  let selected = $state.raw<Tile | null>(null);
  /** What the player has picked up and is about to use on the map. */
  type Tool = { readonly kind: 'move' | 'faction' } | { readonly kind: 'card'; readonly card: Card };
  let tool = $state.raw<Tool | null>(null);
  /** Set when a tile needs a choice: which ships go there, or build instead. */
  let picker = $state.raw<{ readonly kind: 'move' | 'faction'; readonly to: Hex; readonly shipIds: readonly number[]; readonly canBuild: boolean } | null>(null);
  let notice = $state('');

  let view = $state.raw() as MapView;
  let rail: Rail;

  const isMyPort = (hex: Hex) => portsOf(game, ME).some((p) => sameHex(p, hex));
  const reachable = $derived(tool && tool.kind !== 'card' ? routes(game, tool.kind) : []);
  const sites = $derived(buildSites(game));
  const canBuild = $derived(sites.length > 0);
  /** For a card, the tiles it must go on, or null if anywhere will do. */
  const cardSpots = $derived(tool?.kind === 'card' ? cardTargets(game, ME, tool.card) : null);
  const targets = $derived.by(() => {
    if (!tool) return [];
    if (tool.kind === 'card') return cardSpots ?? [];
    const hexes = reachable.map((r) => r.to);
    if (tool.kind === 'move') hexes.push(...sites);
    return [...new Map(hexes.map((h) => [hexKey(h), h])).values()];
  });
  const toolHint = (tool: Tool): string => {
    if (tool.kind === 'card') {
      const { name } = CARDS[tool.card.kind];
      return cardSpots ? `${name}: choose a glowing tile` : `${name}: drop it anywhere on the map to play it`;
    }
    if (tool.kind === 'faction') return `Choose a glowing tile, two tiles away`;
    return canBuild ? 'Choose a glowing tile to sail, or your port to build' : 'Choose a glowing tile to sail';
  };

  const status = $derived(
    battle
      ? 'Battle!'
      : game.phase === 'market' && !game.result
        ? game.active === ME
          ? 'The market is open'
          : `${nameOf(active)} is at the market`
      : game.standoff
        ? toAct(game) === ME
          ? 'Battle! Choose a card'
          : `Battle! ${nameOf(actor)} is choosing a card`
        : notice ||
          (tool
            ? toolHint(tool)
            : selected
              ? tileName(selected)
              : game.active === ME
                ? 'Your turn'
                : `${nameOf(active)} is sailing`),
  );

  function tileName(tile: Tile): string {
    const port = game.ports.find((p) => sameHex(p.hex, tile.hex));
    if (!port) return TERRAIN_NAMES[tile.terrain];
    return port.owner === ME ? 'Your port' : `Port of ${nameOf(game.players[port.owner]!)}`;
  }

  let screen = $state({ width: innerWidth, height: innerHeight });
  const insets = $derived(
    screen.height < 500
      ? { top: 8, right: 76, bottom: 46, left: 76 }
      : { top: 60, right: screen.width < 700 ? 10 : 76, bottom: 88, left: 76 },
  );

  function dispatch(action: Action) {
    const before = game;
    game = applyAction(before, action);
    battle = game.battle;
    report = game.yearEnd;
    const news = describeChanges(before, action);
    if (before.phase === 'market' && before.active !== ME) marketNews = news;
    if (game.phase === 'sail') marketNews = '';
    if (before.active === ME && action.type !== 'pledge') {
      tool = null;
      picker = null;
      selected = null;
      notice = news;
    } else if (news) {
      notice = news;
    }
  }

  /** What just happened that the player should hear about. The year's end has a report of its own. */
  function describeChanges(before: Game, action: Action): string {
    const by = before.players[before.active]!;
    const mine = by.id === ME;
    const name = nameOf(by);
    const income = game.yearEnd?.income ?? [];
    const coinsOf = (g: Game, id: PlayerId) => g.players[id]!.coins;
    /** Coins the player lost to the rival, leaving out island income. */
    const taken = coinsOf(before, ME) - (coinsOf(game, ME) - (income[ME] ?? 0));
    switch (action.type) {
      case 'build':
        return mine ? 'A new ship is ready in port.' : `${name} built a ship.`;
      case 'card': {
        const info = CARDS[by.hand.find((c) => c.id === action.cardId)!.kind];
        if (!mine) return taken > 0 ? `${name} played ${info.name} and took ${coinCount(taken)} from you.` : `${name} played ${info.name}.`;
        const gained = coinsOf(game, ME) - coinsOf(before, ME) - (income[ME] ?? 0);
        const drawn = game.players[ME]!.hand.length - (before.players[ME]!.hand.length - 1);
        const parts = [
          gained > 0 && `+${coinCount(gained)}`,
          drawn > 0 && `drew ${drawn === 1 ? 'a card' : `${drawn} cards`}`,
          info.effect?.tokens && '+1 action token',
          info.effect?.port && 'a new port',
          info.effect?.ship && 'a new ship',
        ].filter(Boolean);
        return `${info.name}: ${parts.join(', ') || 'played'}.`;
      }
      case 'faction': {
        const special = FACTIONS[by.faction].action!;
        if (mine || special.levy === 0) return '';
        return taken > 0 ? `${special.name}: ${name} took a coin from you.` : `${name} sailed to collect the tithe, but your chest was empty.`;
      }
      case 'buy': {
        const info = CARDS[before.market.find((c) => c.id === action.cardId)!.kind];
        return mine ? `You bought ${info.name}.` : `${name} bought ${info.name}.`;
      }
      case 'done':
        return mine ? '' : `${name} is done buying.`;
      case 'pass':
        return mine ? '' : `${name} is done for this year.`;
      default:
        return '';
    }
  }

  const coinCount = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

  function showSheet(player: PlayerId) {
    sheetOf = player;
    panel = 'faction';
  }

  const PORT_FULL = $derived(`Your port is full. Only ${me.tokens.fleet} ships fit on one tile.`);

  /** Picks up a token or card if it can be used now, and says why if not. */
  function pickUp(next: Tool): boolean {
    selected = null;
    handOpen = false;
    notice = '';
    tool = null;
    if (!myTurn) return false; // The status line already says who is sailing.
    if (next.kind === 'faction' && me.factionActionUsed) {
      notice = `${FACTIONS[me.faction].action?.name} is used up until next year.`;
    } else if (next.kind === 'card' && cardProblem(game, next.card.id)) {
      notice = cardProblem(game, next.card.id)!;
    } else {
      tool = next;
    }
    return tool !== null;
  }

  function putDown() {
    tool = null;
    notice = '';
  }

  /** Uses the picked-up tool on a tile. `shipId` is set when a ship itself was dragged there. */
  function useOn(tile: Tile, shipId: number | null = null) {
    if (!tool) return;
    if (tool.kind === 'card') {
      if (!cardSpots) return dispatch({ type: 'card', cardId: tool.card.id });
      if (cardSpots.some((h) => sameHex(h, tile.hex))) return dispatch({ type: 'card', cardId: tool.card.id, at: tile.hex });
      notice = `${CARDS[tool.card.kind].name} must go on a glowing tile.`;
      return;
    }

    const { kind } = tool;
    const to = tile.hex;
    const shipIds = reachable.filter((r) => sameHex(r.to, to)).map((r) => r.shipId);
    if (shipId !== null && shipIds.includes(shipId)) return sail(kind, [shipId], to);
    const build = shipId === null && kind === 'move' && sites.some((h) => sameHex(h, to));

    // Ships on the same tile are alike, so if only one may go there is nothing to ask.
    const max = kind === 'faction' ? 1 : roomAt(game, to);
    const origins = new Set(game.ships.filter((s) => shipIds.includes(s.id)).map((s) => hexKey(s.hex)));
    const obvious = shipIds.length === 1 || (max === 1 && origins.size === 1);

    if (build && shipIds.length === 0) dispatch({ type: 'build', at: to });
    else if (!build && obvious) sail(kind, [shipIds[0]!], to);
    else if (shipId === null && shipIds.length > 0) {
      picker = { kind, to, shipIds, canBuild: build };
      putDown();
    } else notice = whyNot(kind, to);
  }

  function sail(kind: 'move' | 'faction', shipIds: readonly number[], to: Hex) {
    dispatch(kind === 'move' ? { type: 'move', shipIds, to } : { type: 'faction', shipId: shipIds[0]!, to });
  }

  function whyNot(kind: 'move' | 'faction', to: Hex): string {
    if (kind === 'move' && isMyPort(to) && roomAt(game, to) > 0 && me.coins < BUILD_COST) {
      return `A new ship costs ${BUILD_COST} coins, and you have ${me.coins}. Hold islands to earn more.`;
    }
    if (roomAt(game, to) <= 0) return isMyPort(to) ? PORT_FULL : `Only ${me.tokens.fleet} ships fit on one tile.`;
    return kind === 'move'
      ? 'Too far. Ships sail one tile at a time.'
      : `${FACTIONS[me.faction].action?.name} sails exactly two tiles.`;
  }

  function tapTile(tile: Tile | null, ship: Ship | null) {
    if (handOpen) {
      handOpen = false;
      return;
    }
    const isTarget = tile && (tool?.kind === 'card' || targets.some((t) => sameHex(t, tile.hex)));
    if (ship && ship.owner !== ME && !isTarget) {
      putDown();
      return showSheet(ship.owner);
    }
    if (tool && tile) return useOn(tile);
    putDown();
    selected = tile === selected ? null : tile;
  }

  // Dragging: a token from the rail, a card from the hand, or a ship once a token is picked up.
  interface Drag {
    readonly pointerId: number;
    readonly tool: Tool;
    readonly shipId: number | null;
    readonly startX: number;
    readonly startY: number;
    readonly x: number;
    readonly y: number;
    /** False until the pointer has travelled far enough to not be a tap. */
    readonly active: boolean;
    readonly over: Tile | null;
  }
  const DRAG_SLOP = 8;
  let drag = $state.raw<Drag | null>(null);
  /** The browser sends a click after a drag that ends on the token; it must not toggle it. */
  let ignoreClick = false;

  function startDrag(e: PointerEvent, tool: Tool, shipId: number | null = null) {
    if (e.button !== 0 || drag) return;
    ignoreClick = false;
    drag = {
      pointerId: e.pointerId, tool, shipId, active: false, over: null,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
    };
  }

  function moveDrag(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_SLOP) return;
      ignoreClick = true;
      if (!pickUp(drag.tool)) {
        drag = null;
        return;
      }
    }
    drag = { ...drag, active: true, x: e.clientX, y: e.clientY, over: view.tileAt(e.clientX, e.clientY) };
  }

  function endDrag(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { active, shipId } = drag;
    drag = null;
    const tile = view.tileAt(e.clientX, e.clientY);
    if (!active) {
      // A tap on an own ship still counts as a tap on its tile, so a port can build under it.
      if (shipId !== null && tile && targets.some((t) => sameHex(t, tile.hex))) useOn(tile);
      return;
    }
    const origin = game.ships.find((s) => s.id === shipId);
    // Letting go over the HUD, empty space or the ship's own tile just cancels.
    if (!tile || (origin && sameHex(origin.hex, tile.hex))) return putDown();
    useOn(tile, shipId);
    tool = null;
  }

  function cancelDrag(e: PointerEvent) {
    if (e.pointerId !== drag?.pointerId) return;
    drag = null;
    putDown();
  }

  function clickTool(e: MouseEvent, next: Tool) {
    const fromKeyboard = e.detail === 0;
    if (ignoreClick && !fromKeyboard) ignoreClick = false;
    else if (tool?.kind === next.kind) putDown();
    else pickUp(next);
  }

  /** A tap on a card in the open hand plays it at once if it needs no tile, and keeps the hand open for the next. */
  function tapCard(card: Card, e: MouseEvent) {
    if (ignoreClick && e.detail !== 0) {
      ignoreClick = false;
      return;
    }
    if (myTurn && !cardProblem(game, card.id) && cardTargets(game, ME, card) === null) {
      tool = null;
      dispatch({ type: 'card', cardId: card.id });
      if (me.hand.length === 0 || !myTurn) handOpen = false;
      return;
    }
    clickTool(e, { kind: 'card', card });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || panel || picker || busy || game.standoff) return;
    drag = null;
    handOpen = false;
    selected = null;
    putDown();
  }

  /** Ignores a late close event from a dialog that another has already replaced. */
  function closePanel(which: Panel) {
    if (panel === which) panel = null;
  }

  function startNewGame() {
    game = newGame(randomSeed());
    selected = null;
    handOpen = false;
    panel = null;
    picker = null;
    endBattle();
    report = null;
    putDown();
    view.recenter();
  }
</script>

<svelte:window
  onpointermove={moveDrag}
  onpointerup={endDrag}
  onpointercancel={cancelDrag}
  onresize={() => (screen = { width: innerWidth, height: innerHeight })}
  {onkeydown}
/>

<!-- The end page covers the board, so nothing under it should take focus. -->
<div class="board" inert={over}>
{#key game.map}
  <MapView
    bind:this={view}
    map={game.map}
    ports={game.ports}
    ships={shipsShown}
    me={ME}
    {factionOf}
    {insets}
    {selected}
    {targets}
    canGrab={tool !== null && tool.kind !== 'card'}
    hovered={drag?.over ?? null}
    grabbedShip={drag?.active ? drag.shipId : null}
    ontap={tapTile}
    onshipgrab={(ship: Ship, e) => tool && startDrag(e, tool, ship.id)}
    ontargetkey={(tile) => {
      useOn(tile);
      if (!picker) rail.focusToken();
    }}
  />
{/key}

<p class="status" aria-live="polite">{status}</p>

<VictoryCounter players={game.players} onclick={() => (panel = 'objectives')} />

<button class="round-button menu" onclick={() => (panel = 'menu')} aria-label="Menu">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg>
</button>

<Rail
  bind:this={rail}
  faction={FACTIONS[me.faction]}
  tokens={me.tokens}
  coins={me.coins}
  armed={tool && tool.kind !== 'card' ? tool.kind : null}
  factionActionUsed={me.factionActionUsed}
  ready={myTurn}
  onfaction={() => showSheet(ME)}
  ontokendown={(kind, e) => startDrag(e, { kind })}
  ontokenclick={(kind, e) => clickTool(e, { kind })}
/>

<div class="corner">
  <button class="round-button zoom" onclick={() => view.zoom(1.35)} aria-label="Zoom in">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
  </button>
  <button class="round-button zoom" onclick={() => view.zoom(1 / 1.35)} aria-label="Zoom out">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
  </button>
  <button class="round-button" onclick={() => view.recenter()} aria-label="Show whole map">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
  </button>
  <button class="pass" disabled={!myTurn} onclick={() => dispatch({ type: 'pass' })}>
    <span>Year <b class="num">{game.year}</b></span>
    Pass
  </button>
</div>

<!-- After the corner buttons, so an open hand lies on top of them. -->
{#if me.hand.length > 0}
  <Hand
    cards={me.hand}
    open={handOpen}
    picked={tool?.kind === 'card' ? tool.card.id : null}
    onopen={() => {
      if (ignoreClick) {
        ignoreClick = false;
        return;
      }
      putDown();
      handOpen = true;
    }}
    oncarddown={(card, e) => startDrag(e, { kind: 'card', card })}
    oncardclick={tapCard}
    piles={{ deck: me.deck.length, discard: me.discard.length }}
  />
{/if}

{#if drag?.active}
  <div class="ghost" style:transform="translate({drag.x}px, {drag.y}px)">
    {#if drag.tool.kind === 'card'}
      <svg viewBox="0 0 100 170" width="66" height="112">{@html drawCard(drag.tool.card)}</svg>
    {:else if drag.shipId === null}
      <svg viewBox="0 0 48 48" width="38" height="38">
        {@html drag.tool.kind === 'faction' ? FACTION_TOKEN : ACTION_TOKEN}
      </svg>
    {:else}
      <svg viewBox="-46 -40 92 80" width="80" height="70">{@html drawShip(me.faction)}</svg>
    {/if}
  </div>
{/if}

<Dialog open={panel === 'menu'} label="Menu" onclose={() => closePanel('menu')}>
  <h1>Dusk Dominion</h1>
  <div class="menu-items">
    <button onclick={() => (panel = null)}>Continue</button>
    <button onclick={() => (panel = 'objectives')}>Objectives</button>
    <button onclick={() => showSheet(ME)}>Faction sheet</button>
    <button onclick={startNewGame}>New game</button>
  </div>
</Dialog>

<Dialog open={panel === 'faction'} label={nameOf(sheetPlayer)} onclose={() => closePanel('faction')}>
  <FactionSheet player={sheetPlayer} shipCount={game.ships.filter((s) => s.owner === sheetOf).length} />
</Dialog>

<Dialog open={panel === 'objectives'} label="Objectives" onclose={() => closePanel('objectives')}>
  <Objectives
    players={game.players}
    revealed={game.revealed}
    hidden={game.hidden.length}
    meets={(player, id) => OBJECTIVES[id].isMet(game, player.id)}
    onplayer={(player) => showSheet(player.id)}
  />
</Dialog>

<Dialog open={picker !== null} label="Choose ships" onclose={() => (picker = null)}>
  {#if picker}
    {@const choice = picker}
    <ShipPicker
      faction={me.faction}
      ships={game.ships.filter((s) => choice.shipIds.includes(s.id))}
      to={choice.to}
      placeName={(hex) => tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!)}
      max={choice.kind === 'faction' ? 1 : roomAt(game, choice.to)}
      canBuild={choice.canBuild}
      onsail={(shipIds) => sail(choice.kind, shipIds, choice.to)}
      onbuild={() => dispatch({ type: 'build', at: choice.to })}
    />
  {/if}
</Dialog>

<!-- Closing without a choice means fighting without a card. -->
<Dialog open={pledging} label="Choose a battle card" onclose={() => pledging && dispatch({ type: 'pledge', cardId: null })}>
  {#if game.standoff}
    {@const hex = game.standoff.hex}
    {@const here = game.ships.filter((s) => sameHex(s.hex, hex))}
    <Pledge
      cards={me.hand.filter((c) => CARDS[c.kind].when === 'battle')}
      place={tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!)}
      rival={nameOf(rival)}
      mine={here.filter((s) => s.owner === ME).length}
      theirs={here.filter((s) => s.owner !== ME).length}
      onpledge={(cardId) => dispatch({ type: 'pledge', cardId })}
    />
  {/if}
</Dialog>

<Dialog open={report !== null && !battle} label="The end of the year" onclose={() => (report = null)}>
  {#if report}
    {@const tale = report.event}
    <YearReport
      {report}
      players={game.players}
      me={ME}
      final={game.result !== null}
      tileArt={tale && drawTile({ hex: tale.hex, terrain: tale.terrain }, game.map.seed)}
      ondone={() => (report = null)}
    />
  {/if}
</Dialog>

<!-- Closing the market means being done with it. -->
<Dialog open={shopping} label="The market" onclose={() => shopping && dispatch({ type: 'done' })}>
  <Market
    cards={game.market}
    coins={me.coins}
    news={marketNews}
    onbuy={(cardId) => dispatch({ type: 'buy', cardId })}
    ondone={() => dispatch({ type: 'done' })}
  />
</Dialog>

<Dialog open={battleOpen} label="Battle" onclose={endBattle}>
  {#if battle}
    <BattleReport {battle} players={game.players} me={ME} ondone={endBattle} />
  {/if}
</Dialog>
</div>

{#if over}
  <EndPage {game} me={ME} onplayagain={startNewGame} />
{/if}

<style>
  .board {
    display: contents;
  }
  .status {
    position: absolute;
    top: max(14px, env(safe-area-inset-top));
    left: 64px;
    right: 64px;
    margin: 0;
    font-size: 1.35rem;
    line-height: 1.15;
    text-align: center;
    text-wrap: balance;
    color: var(--sun);
    text-shadow: 0 1px 6px var(--night), 0 0 2px var(--night);
    pointer-events: none;
  }
  /* Phones have no room between the counter and the menu, but plenty below them. */
  @media (max-width: 700px) {
    .status {
      top: calc(max(10px, env(safe-area-inset-top)) + 60px);
      left: 24px;
      right: 24px;
    }
  }
  /* Phones on their side: the map fills the height, so use the space beside it. */
  @media (max-height: 420px) {
    .status {
      top: 22px;
      left: auto;
      right: 72px;
      max-width: 170px;
      text-align: right;
    }
  }
  .round-button {
    box-sizing: border-box;
    width: 46px;
    height: 46px;
    padding: 11px;
    border: 1px solid #ffc48a66;
    border-radius: 50%;
    background: var(--panel);
    color: var(--foam);
    cursor: pointer;
    touch-action: manipulation;
  }
  .round-button:hover {
    border-color: var(--sun);
    color: var(--sun);
  }
  .round-button svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .menu {
    position: absolute;
    top: max(10px, env(safe-area-inset-top));
    right: max(12px, env(safe-area-inset-right));
  }
  .corner {
    position: absolute;
    right: max(12px, env(safe-area-inset-right));
    bottom: max(12px, env(safe-area-inset-bottom));
    display: grid;
    justify-items: end;
    gap: 8px;
  }
  /* Touch screens pinch instead. */
  @media (pointer: coarse) {
    .zoom {
      display: none;
    }
  }
  .pass {
    display: grid;
    justify-items: center;
    min-width: 72px;
    padding: 8px 12px 9px;
    border: 1px solid #ffc48a66;
    border-radius: 14px;
    background: var(--panel);
    color: var(--foam);
    font: inherit;
    font-size: 1.25rem;
    line-height: 1.1;
    cursor: pointer;
    touch-action: manipulation;
  }
  .pass span {
    font-size: 0.95rem;
    opacity: 0.85;
  }
  .pass b {
    font-weight: 400;
  }
  .pass:hover:enabled {
    border-color: var(--sun);
  }
  .pass:disabled {
    color: #f7e6d399;
    border-color: #ffc48a26;
    cursor: default;
  }
  .ghost {
    position: fixed;
    top: 0;
    left: 0;
    pointer-events: none;
    filter: drop-shadow(0 6px 8px #0d1226c0);
  }
  .ghost svg {
    display: block;
    translate: -50% -50%;
  }
  h1 {
    margin: 4px 0 20px;
    font-size: 2.1rem;
    font-weight: 400;
    text-align: center;
  }
  .menu-items {
    display: grid;
    gap: 10px;
  }
  .menu-items button {
    padding: 12px;
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.25rem;
    cursor: pointer;
  }
  .menu-items button:hover {
    border-color: var(--sun);
    background: #303b6e;
  }
  .round-button:focus-visible,
  .pass:focus-visible,
  .menu-items button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
</style>
