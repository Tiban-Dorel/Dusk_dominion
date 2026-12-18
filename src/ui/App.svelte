<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { chooseAction } from '../engine/ai';
  import { FACTIONS, type FactionId } from '../engine/factions';
  import type { Battle } from '../engine/battle';
  import { CARDS } from '../engine/cards';
  import {
    applyAction, buildCost, buildProblem, buildSites, cardPicks, cardProblem, cardRoutes, cardTargets, carriable,
    footing, funds, garrisonAt, holderOf, islandWorth, newGame, payment, paymentProblem, portsOf, priceOf, readyIslands,
    recallable, refitSites, roomAt, routes, stats, captainsLeft, techCost, techLock, toAct, troopRoom, DEEP, WIN_POINTS, type Currency,
    type Action, type Card, type Game, type Player, type PlayerId, type Ship, type YearEnd,
  } from '../engine/game';
  import { hexKey, type Hex } from '../engine/hex';
  import { ISLANDS, TERRAIN_NAMES, type Tile } from '../engine/map';
  import { DOOM_MAX, DROWNED, HORRORS, OLD_ONES, dreadsOf, type Dread, type HorrorKind, type OldOneId } from '../engine/deep';
  import { CAPTAIN_COST, HULL_IDS, HULLS, fleetSize, fleetWords, type Fleet, type HullId } from '../engine/hulls';
  import { knowsHull, reachOf, shipCost } from '../engine/stats';
  import { OBJECTIVES } from '../engine/objectives';
  import { TECH_IDS, TECHS } from '../engine/tech';
  import type { TechOffer } from './Market.svelte';
  import { drawCard } from '../render/cards';
  import { drawTile } from '../render/tiles';
  import { ACTION_TOKEN, FACTION_TOKEN } from '../render/icons';
  import { drawShip } from '../render/ship';
  import Banner, { type Shout } from './Banner.svelte';
  import Passage from './Passage.svelte';
  import BattleReport from './BattleReport.svelte';
  import BuildDialog from './BuildDialog.svelte';
  import type { Isle } from './PayPicker.svelte';
  import CardChooser from './CardChooser.svelte';
  import StartMenu from './StartMenu.svelte';
  import TechTree from './TechTree.svelte';
  import type { Camera } from './camera';
  import CardViewer, { type CardUse } from './CardViewer.svelte';
  import Dialog from './Dialog.svelte';
  import Dock from './Dock.svelte';
  import EndPage from './EndPage.svelte';
  import FactionSheet from './FactionSheet.svelte';
  import { attach, burst, buzz, centerOf, fly } from './fx';
  import Hand from './Hand.svelte';
  import MapView from './MapView.svelte';
  import Objectives from './Objectives.svelte';
  import Market from './Market.svelte';
  import Pledge from './Pledge.svelte';
  import Bestiary, { type Beast } from './Bestiary.svelte';
  import ShipPicker from './ShipPicker.svelte';
  import VictoryCounter from './VictoryCounter.svelte';
  import Words from './Words.svelte';
  import YearReport from './YearReport.svelte';

  const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;

  /** ?seed=123 reopens a given map. */
  function seedFromUrl(): number {
    const raw = new URLSearchParams(location.search).get('seed');
    return raw && /^\d{1,9}$/.test(raw) ? Number(raw) : randomSeed();
  }

  let seed = seedFromUrl();
  /** False while the start menu is up. The game behind it is only a backdrop until a faction is chosen. */
  let started = $state(false);
  let game = $state.raw(newGame(seed, 'lantern'));
  /** The player at this screen. */
  const ME: PlayerId = 0;
  /** Long enough to watch each ship arrive before the next one leaves. */
  const AI_DELAY = 1100;
  /** The Deep moves all its horrors at once, so it waits a little longer to let them be seen. */
  const DEEP_DELAY = 1000;
  /** Choosing a battle card is quicker than sailing. */
  const PLEDGE_DELAY = 600;
  /** Cards and purchases come quickly, one after another. */
  const CARD_DELAY = 650;
  /** How long ships take to sail between tiles; matches ShipSprite. */
  const SAIL_MS = 800;
  /** The pause before the dice, once the battle's opening has been seen. */
  const BATTLE_DELAY = 700;
  /** The opening of a battle: the camera closes in and the word 'Battle!' hangs in the air. */
  const BATTLE_INTRO_MS = 1500;

  const me = $derived(game.players[ME]!);
  const active = $derived(game.players[game.active]!);
  /** Whoever the game waits for: usually the player, but the Deep stirs between their turns. */
  const deepActs = $derived(toAct(game) === DEEP);
  const myStats = $derived(stats(me));
  const nameOf = (player: Player) => FACTIONS[player.faction].name;
  /** The Deep's pieces are drawn by MapView as horrors; this is only asked about the player's own. */
  const factionOf = (player: PlayerId) => (game.players[player] ?? me).faction;
  const sameHex = (a: Hex, b: Hex) => hexKey(a) === hexKey(b);

  /** A fight still being shown. The game has moved on, but the screen waits for it. */
  let battle = $state.raw<Battle | null>(null);
  let battleOpen = $state(false);
  /** Where ships have met, and where the camera was before it closed in on them. */
  let tension = $state.raw<{ readonly hex: Hex; readonly camera: Camera | null } | null>(null);
  /** False while a battle's opening plays, so the card choice waits for it. */
  let introDone = $state(true);
  /** The end-of-year news, shown once any battle has been seen. */
  let report = $state.raw<YearEnd | null>(null);
  /** Ships stay in view until the player has seen how they sank. Troops ashore are not ships. */
  const shipsShown = $derived.by(() => {
    const fought = battle?.kind === 'sea' ? (battle.combatants as readonly Ship[]) : [];
    const lost = fought.filter((c) => !game.ships.some((s) => s.id === c.id));
    return [...game.ships, ...lost];
  });
  /** Despair that came at the end of the year, told one page at a time once the year's report is read. */
  let passages = $state.raw<readonly Dread[]>([]);
  /** Something on screen the game waits for the player to see. */
  const busy = $derived(battle !== null || report !== null || passages.length > 0);
  const over = $derived(game.result !== null && !busy);
  const myTurn = $derived(game.active === ME && game.phase === 'sail' && !game.result && !game.standoff && !busy);
  const shopping = $derived(game.phase === 'market' && game.active === ME && !game.result && !busy);
  /** The rival's latest purchase, told in the market. */
  let marketNews = $state('');
  const pledging = $derived(game.standoff !== null && toAct(game) === ME && !busy && introDone);

  $effect(() => history.replaceState(null, '', `?seed=${game.map.seed}`));

  $effect(() => {
    if (!started || game.result || busy) return;
    if (deepActs) {
      const timer = setTimeout(() => dispatch({ type: 'deep' }), game.standoff ? PLEDGE_DELAY : DEEP_DELAY);
      return () => clearTimeout(timer);
    }
    if (game.players[toAct(game)]?.controller !== 'ai') return;
    const action = chooseAction(game);
    const quick = ['card', 'buy', 'done'].includes(action.type);
    const timer = setTimeout(() => dispatch(action), game.standoff ? PLEDGE_DELAY : quick ? CARD_DELAY : AI_DELAY);
    return () => clearTimeout(timer);
  });

  /** Lets the ships meet before the dice come out. */
  $effect(() => {
    if (!battle || !introDone) return;
    const timer = setTimeout(() => (battleOpen = true), BATTLE_DELAY);
    return () => clearTimeout(timer);
  });

  type Panel = 'menu' | 'objectives' | 'faction' | 'tech' | 'beast';
  let panel = $state<Panel | null>(null);
  /** Whose faction sheet the 'faction' panel shows. */
  let sheetOf = $state<PlayerId>(ME);
  const sheetPlayer = $derived(game.players[sheetOf]!);
  /** What the bestiary shows, when a piece of the Deep was tapped. */
  let beast = $state.raw<Beast | null>(null);
  /** The card the hand viewer opened on, or null while it is closed. */
  let viewing = $state<number | null>(null);
  let selected = $state.raw<Tile | null>(null);
  /**
   * What the player has picked up and is about to use on the map. A sailing tool with `from` was taken up by tapping
   * a ship or port, and only moves what is there.
   */
  type Tool =
    | { readonly kind: 'move' | 'faction'; readonly from?: Hex }
    | { readonly kind: 'card'; readonly card: Card };
  let tool = $state.raw<Tool | null>(null);
  /** Set when a tile needs a choice: which ships go there, or build instead. A card sails one ship. */
  let picker = $state.raw<{ readonly kind: 'move' | 'faction' | 'card'; readonly to: Hex; readonly shipIds: readonly number[]; readonly canBuild: boolean; readonly card?: Card } | null>(null);
  /** Set while asking whether ships sailing from an island take the troops ashore there along. */
  let asking = $state.raw<{ readonly kind: 'move' | 'faction' | 'card'; readonly to: Hex; readonly shipIds: readonly number[]; readonly card?: Card; readonly count: number; readonly from: Hex } | null>(null);
  /** Set when a card or Recall needs a card chosen: from the discard pile, or one to burn. */
  /** The port the player is building at, while they choose what to build and how to pay. */
  let building = $state.raw<Hex | null>(null);
  let chooser = $state.raw<{ readonly card: Card | null } | null>(null);
  let notice = $state('');
  /** True when the notice says why something cannot be done. */
  let warning = $state(false);

  let view = $state.raw() as MapView;
  let dock: Dock;
  let counter: VictoryCounter;
  let zoomed = $state(false);
  let mapMoving = $state(false);
  /** False while the map is still being painted, behind its loading wheel. */
  let mapReady = $state(false);

  const isMyPort = (hex: Hex) => portsOf(game, ME).some((p) => sameHex(p, hex));
  /** The player's islands not yet spent this year, for paying with. */
  const myIsles = $derived<Isle[]>(
    readyIslands(game, ME).map((hex) => ({
      key: hexKey(hex),
      name: tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!),
      ...islandWorth(game, ME, hex),
    })),
  );
  const hexesOf = (keys: readonly string[]): Hex[] => readyIslands(game, ME).filter((h) => keys.includes(hexKey(h)));
  /** The best islands to spend on a cost, by key, or null if the player cannot pay it. */
  const suggest = (cost: number, currency: Currency): string[] | null => payment(game, ME, cost, currency)?.exhaust.map(hexKey) ?? null;
  const myShipsAt = (hex: Hex) => game.ships.filter((s) => s.owner === ME && sameHex(s.hex, hex));
  const fromOf = (t: Tool | null): Hex | null => (t && t.kind !== 'card' ? t.from ?? null : null);

  const ability = $derived(FACTIONS[me.faction].action);
  const reachable = $derived.by(() => {
    if (!tool || tool.kind === 'card') return [];
    if (tool.kind === 'faction' && ability.kind !== 'sail') return [];
    const all = routes(game, tool.kind);
    const from = tool.from;
    if (!from) return all;
    const here = new Set(myShipsAt(from).map((s) => s.id));
    return all.filter((r) => here.has(r.shipId));
  });
  const sites = $derived(buildSites(game));
  /**
   * Ports the picked-up token can build in. A ship picked up from its port builds from the bar below instead, so a
   * second tap on that port never spends coins by surprise.
   */
  const toolSites = $derived(tool?.kind === 'move' && !tool.from ? sites : []);
  /** For a card, the tiles it must go on, or null if anywhere will do. */
  const cardSpots = $derived(tool?.kind === 'card' ? cardTargets(game, ME, tool.card) : null);
  const targets = $derived.by(() => {
    if (!tool) return [];
    if (tool.kind === 'card') return cardSpots ?? [];
    if (tool.kind === 'faction' && ability.kind === 'refit') return refitSites(game);
    const hexes = [...reachable.map((r) => r.to), ...toolSites];
    return [...new Map(hexes.map((h) => [hexKey(h), h])).values()];
  });
  /** Whether the faction's special move could be made from the selected tile. */
  const abilityHere = $derived.by(() => {
    const from = fromOf(tool);
    if (!from || ability.kind !== 'sail' || me.factionActionUsed) return false;
    const here = new Set(myShipsAt(from).map((s) => s.id));
    return routes(game, 'faction').some((r) => here.has(r.shipId));
  });
  const buildHere = $derived.by(() => {
    const from = fromOf(tool);
    return from !== null && sites.some((h) => sameHex(h, from));
  });
  /** What else the selected tile allows: a ship plated. */
  const fromHere = (sites: readonly Hex[]) => {
    const from = fromOf(tool);
    return from !== null && sites.some((h) => sameHex(h, from));
  };
  const plateHere = $derived(fromHere(refitSites(game)));

  const toolHint = (tool: Tool): string => {
    if (tool.kind === 'card') {
      const { name } = CARDS[tool.card.kind];
      return cardSpots ? `${name}: tap a glowing tile` : `${name}: drop it anywhere on the map to play it`;
    }
    if (tool.kind === 'faction') return `${ability.name}: tap a glowing tile`;
    if (tool.from) {
      if (targets.length > 0) return 'Tap a glowing tile to sail';
      return myShipsAt(tool.from).length === 0 ? 'Your port' : 'No room to sail from here';
    }
    return toolSites.length > 0 ? 'Tap a glowing tile to sail, or your port to build' : 'Tap a glowing tile to sail';
  };

  const status = $derived(
    tension && !battle && !game.standoff
      ? 'Battle!'
      : battle
        ? 'Battle!'
        : game.phase === 'market' && !game.result
          ? game.active === ME
            ? 'The market is open'
            : `${nameOf(active)} is at the market`
          : game.standoff
            ? toAct(game) === ME
              ? 'Battle! Choose a card'
              : 'Battle! The Deep is coming'
            : deepActs
              ? game.deep.awake ? 'Ommoth stirs on the Maw…' : 'The Deep stirs…'
            : notice ||
              (tool
                ? toolHint(tool)
                : selected
                  ? tileInfo(selected)
                  : game.active === ME
                    ? 'Your turn: tap a ship'
                    : `${nameOf(active)} is sailing…`),
  );
  const warnShown = $derived(warning && status === notice);

  function tileName(tile: Tile): string {
    const port = game.ports.find((p) => sameHex(p.hex, tile.hex));
    if (!port) return TERRAIN_NAMES[tile.terrain];
    if (port.owner === DEEP) return OLD_ONES[game.deep.foe].shrine.name;
    return port.owner === ME ? 'Your port' : `Port of ${nameOf(game.players[port.owner]!)}`;
  }

  /** A tile's name, and what it is worth, for a tap on the map. */
  function tileInfo(tile: Tile): string {
    const name = tileName(tile);
    if (!ISLANDS.has(tile.terrain)) return name;
    const holder = holderOf(game, tile.hex);
    const garrison = garrisonAt(game, tile.hex);
    const held = !garrison
      ? ''
      : garrison.owner === DEEP
        ? `, ${garrison.count} of the Drowned ashore`
        : `, ${garrison.count} ${garrison.count === 1 ? 'troop' : 'troops'} ashore`;
    const { coin, mana } = islandWorth(game, ME, tile.hex);
    const worth = `${coin} coin, ${mana} mana${tile.relic ? `, a relic of ${FACTIONS[tile.relic].name}` : ''}`;
    if (holder === null) return `${name} (${worth}): sail troops here to claim it`;
    if (holder === DEEP) return `${name} (${worth}): the Deep holds it${held}`;
    if (holder !== ME) return `${name} (${worth}): ${nameOf(game.players[holder]!)} holds it${held}`;
    const spent = game.claims.some((c) => c.owner === ME && c.spent && sameHex(c.hex, tile.hex));
    return `${name} (${worth}): yours, ${spent ? 'spent until next year' : 'ready to spend'}${held || ', unguarded'}`;
  }

  // Layout: the map fits in the space the top bar and the dock leave free.
  let screen = $state({ width: innerWidth, height: innerHeight });
  let topH = $state(0);
  let bottomH = $state(0);
  let dockW = $state(0);
  /** Phones on their side keep the dock down the left edge. */
  const sideways = $derived(screen.height <= 500 && screen.width > screen.height);
  const wide = $derived(screen.width >= 900 && screen.height >= 600);
  /** Room kept free above the hand for the bar of choices, so it never hides the ship it is about. */
  const CONTEXT_ROOM = 58;
  const insets = $derived(
    sideways
      ? { top: topH + 4, right: 76, bottom: bottomH + 4, left: dockW + 8 }
      : { top: topH + 8, right: wide ? 76 : 8, bottom: bottomH + CONTEXT_ROOM, left: wide ? 76 : 8 },
  );

  // Effects: particles, banners and the camera, so each move is felt as well as seen.
  let fxCanvas: HTMLCanvasElement;
  onMount(() => attach(fxCanvas));

  let shout = $state.raw<Shout | null>(null);
  let shoutId = 0;
  function cry(title: string, sub?: string, tone?: Shout['tone']) {
    shout = { id: ++shoutId, title, sub, tone };
  }
  $effect(() => {
    if (!shout) return;
    const timer = setTimeout(() => (shout = null), 2100);
    return () => clearTimeout(timer);
  });

  /** A card the player has just played, rising from the hand as it takes effect. */
  let cast = $state.raw<{ readonly id: number; readonly card: Card } | null>(null);
  $effect(() => {
    if (!cast) return;
    const timer = setTimeout(() => (cast = null), 900);
    return () => clearTimeout(timer);
  });

  const purse = () => centerOf(dock?.purse());
  const emblemOf = (player: PlayerId) => centerOf(counter?.spot(player));
  const middle = () => ({ x: innerWidth / 2, y: innerHeight * 0.42 });
  const later = (ms: number, run: () => void) => setTimeout(run, ms);

  /** The new year is announced as it begins; after that the dock's glow says whose turn it is. */
  let yearShown = 0;
  $effect(() => {
    // Waits for the map, so the words do not sit on top of its loading wheel.
    // Waits too for the story page, which opens as the game starts.
    const sailing = started && mapReady && game.phase === 'sail' && !busy && !game.result && !game.standoff && panel === null;
    const year = game.year;
    if (!sailing || year === yearShown) return;
    yearShown = year;
    const left = DOOM_MAX - game.deep.doom;
    untrack(() =>
      game.deep.awake
        ? cry(`The Last Dusk`, 'Ommoth has risen. Sink it before the year is out!', 'red')
        : cry(`Year ${year}`, left <= 3 ? `The Sleeper is close to waking: doom ${game.deep.doom} of ${DOOM_MAX}` : 'Your turn: tap a ship to sail'),
    );
  });

  function dispatch(action: Action) {
    const before = game;
    game = applyAction(before, action);
    battle = game.battle;
    report = game.yearEnd;
    const news = describeChanges(before, action);
    if (game.phase === 'sail') marketNews = '';
    if (action.type === 'deep') {
      if (news) notice = news;
      warning = false;
    } else if (before.active === ME && action.type !== 'pledge') {
      tool = null;
      picker = null;
      selected = null;
      notice = news;
      warning = false;
    } else if (news) {
      notice = news;
      warning = false;
    }
    celebrate(before, action);
    const meeting = game.standoff?.hex ?? game.battle?.hex;
    const sailed = action.type === 'move' || action.type === 'faction' || (action.type === 'card' && action.shipId !== undefined);
    if (meeting && !tension) beginBattle(meeting, sailed);
  }

  /** Splashes, sparks and coins for what an action did. */
  function celebrate(before: Game, action: Action) {
    const mine = before.active === ME;
    const coinsBefore = before.players[ME]!.coins;
    const gained = me.coins - coinsBefore;
    switch (action.type) {
      case 'move':
      case 'faction': {
        const ids = action.type === 'move' ? action.shipIds : action.shipId !== undefined ? [action.shipId] : [];
        const to = action.to;
        const from = before.ships.find((s) => s.id === ids[0])?.hex;
        if (from && to && !sameHex(from, to)) burst(view.shipPoint(from), 'splash', 0.5);
        if (to) later(SAIL_MS - 80, () => burst(view.shipPoint(to), from && !sameHex(from, to) ? 'splash' : 'spark', 0.8 + ids.length * 0.25));
        if (gained > 0 && to) later(SAIL_MS, () => fly(view.screenOf(to), purse(), gained));
        if (gained < 0) later(SAIL_MS, () => fly(purse(), emblemOf(DEEP), -gained));
        if (mine) buzz(10);
        break;
      }
      case 'build':
        later(120, () => {
          burst(view.shipPoint(action.at), 'spark', 1.2);
          burst(view.shipPoint(action.at), 'splash', 0.6);
        });
        if (mine) buzz(15);
        break;
      case 'card': {
        const at = action.at ? view.screenOf(action.at) : null;
        if (mine) {
          const card = before.players[ME]!.hand.find((c) => c.id === action.cardId)!;
          cast = { id: card.id, card };
          later(380, () => burst(at ?? middle(), 'spark', 1.3));
          if (gained > 0) later(450, () => fly(at ?? middle(), purse(), gained));
          buzz(12);
        }
        break;
      }
      case 'deep': {
        for (const deed of game.deep.deeds) {
          if (!sameHex(deed.from, deed.to)) burst(view.shipPoint(deed.from), 'splash', 0.6);
          later(SAIL_MS - 80, () => burst(view.shipPoint(deed.to), deed.kind === 'kraken' ? 'splash' : 'ember', 0.7));
        }
        const burned = before.ports.filter((p) => p.owner === ME && !game.ports.some((q) => q.owner === ME && sameHex(q.hex, p.hex)));
        for (const port of burned) {
          later(SAIL_MS, () => {
            burst(view.shipPoint(port.hex), 'ember', 1.4);
            burst(view.shipPoint(port.hex), 'smoke', 1.2);
          });
        }
        if (burned.length > 0) buzz([30, 50, 30]);
        if (game.deep.doom < before.deep.doom) later(200, () => burst(emblemOf(DEEP), 'gold', 0.6));
        break;
      }
      default:
        break;
    }
  }

  /** Ships have met: the camera closes in, the word hangs in the air, then cards and dice. */
  function beginBattle(hex: Hex, afterSailing: boolean) {
    const wait = afterSailing ? SAIL_MS - 200 : 0;
    introDone = false;
    tension = { hex, camera: null };
    later(wait, () => {
      if (!tension) return;
      tension = { hex, camera: view.focus(hex) };
      cry('Battle!', tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!), 'red');
      buzz([40, 60, 40]);
      later(500, () => burst(view.screenOf(hex), 'ember', 1.2));
      later(BATTLE_INTRO_MS, () => (introDone = true));
    });
  }

  function endBattle() {
    const fought = battle;
    battle = null;
    battleOpen = false;
    const after = tension;
    tension = null;
    introDone = true;
    const sank = !!fought?.combatants.some((c) => !game.ships.some((s) => s.id === c.id));
    if (fought && sank) {
      const at = view.shipPoint(fought.hex);
      later(150, () => {
        burst(at, 'splinter', 1.2);
        burst(at, 'smoke', 1);
        burst(at, 'splash', 1);
      });
    }
    // Back to where the player was looking, once the wreckage has settled.
    if (after) later(sank ? 900 : 300, () => view.glide(after.camera, 800));
  }

  /** The year's report has been read: its coins fly home and any new point is cheered. */
  function closeReport() {
    const done = report;
    report = null;
    // At the very end the board is covered by the closing page, which has fanfare of its own.
    if (!done || game.result) return;
    if (done.sealed.length > 0) later(300, () => burst(emblemOf(ME), 'gold', 0.8 + done.sealed.length * 0.2));
    if (done.mythos && done.mythos.doom > done.mythos.doomBefore) later(500, () => burst(emblemOf(DEEP), 'ember', 0.8));
    const dreads = (done.mythos?.dreads ?? []).map((come) => dreadsOf(game.deep.foe).find((d) => d.id === come.id)!);
    if (dreads.length > 0 && !done.mythos?.awoke) {
      buzz([50, 90, 50]);
      passages = dreads;
    }
    if (done.mythos?.awoke) {
      buzz([60, 80, 60, 80, 120]);
      later(400, () => {
        const foe = game.deep.foe;
        const heart =
          game.ships.find((s) => s.horror === 'sleeper' || s.horror === 'galleon')?.hex ?? game.map.tiles.find((t) => t.terrain === 'atlantis')?.hex;
        view.glide(view.focus(heart ?? game.map.tiles[0]!.hex), 900);
        cry(OLD_ONES[foe].waking.title, WAKING_LINE[foe], 'red');
      });
    }
  }

  /** The banner line when each Old One wakes. */
  const WAKING_LINE: Record<OldOneId, string> = {
    ommoth: 'The Drowned Sun rises from the Maw',
    armada: 'The Widow’s Wake calls her dead to muster',
    atlantis: 'The Sunken Court comes up out of the sea',
  };

  /** What just happened that the player should hear about. The year's end has a report of its own. */
  function describeChanges(before: Game, action: Action): string {
    const by = before.players[before.active]!;
    const mine = by.id === ME;
    const name = nameOf(by);
    const coinsOf = (g: Game, id: PlayerId) => g.players[id]!.coins;
    switch (action.type) {
      case 'build': {
        const captains = action.captains ?? 0;
        const what = [
          fleetSize(action.ships) > 0 && fleetWords(action.ships),
          action.troops > 0 && (action.troops === 1 ? 'a troop' : `${action.troops} troops`),
          captains > 0 && (captains === 1 ? 'a captain' : `${captains} captains`),
        ].filter(Boolean).join(' and ');
        return mine ? `In port: ${what}.` : `${name} built ${what}.`;
      }
      case 'move':
        return mine ? ashoreNews(before, action.to) : '';
      case 'card': {
        const info = CARDS[by.hand.find((c) => c.id === action.cardId)!.kind];
        if (!mine) return `${name} played ${info.name}.`;
        const gained = coinsOf(game, ME) - coinsOf(before, ME);
        const drawn = game.players[ME]!.hand.length - (before.players[ME]!.hand.length - 1);
        const parts = [
          gained > 0 && `+${coinCount(gained)}`,
          drawn > 0 && `drew ${drawn === 1 ? 'a card' : `${drawn} cards`}`,
          info.effect?.tokens && '+1 action token',
          info.effect?.port && 'a new port',
          info.effect?.ship && 'a new ship',
        ].filter(Boolean);
        const ashore = action.at ? ashoreNews(before, action.at) : '';
        return `${info.name}: ${parts.join(', ') || 'played'}.${ashore ? ` ${ashore}` : ''}`;
      }
      case 'faction': {
        const special = FACTIONS[by.faction].action;
        if (mine) {
          if (special.kind === 'refit') return 'Your ship is plated in brass.';
          if (special.kind === 'recall') return `${CARDS[game.players[ME]!.hand.at(-1)!.kind].name} is back in your hand.`;
          return action.to ? ashoreNews(before, action.to) : '';
        }
        if (special.kind === 'refit') return `${name} plated a ship in brass.`;
        if (special.kind === 'recall') return `${name} took a card back from its discard pile.`;
        return '';
      }
      case 'learn':
        return mine ? `You learn ${TECHS[action.techId].name}: ${TECHS[action.techId].text}` : `${name} learned ${TECHS[action.techId].name}.`;
      case 'buy': {
        const info = CARDS[before.market.find((c) => c.id === action.cardId)!.kind];
        return mine ? `You bought ${info.name}.` : `${name} bought ${info.name}.`;
      }
      case 'done':
        return mine ? '' : `${name} is done buying.`;
      case 'pass':
        return mine ? '' : `${name} is done for this year.`;
      case 'deep':
        return deepNews(before);
      default:
        return '';
    }
  }

  const coinCount = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

  /** What the player's troops did where their ships came in: stormed a beach, claimed an island, or went ashore. */
  function ashoreNews(before: Game, at: Hex): string {
    const tile = game.map.tiles.find((t) => sameHex(t.hex, at));
    if (!tile || !ISLANDS.has(tile.terrain)) return '';
    const landing = game.standoff?.landing ?? (game.battle?.kind === 'land' ? game.battle : null);
    if (landing) return 'Your troops storm the beach!';
    const ashore = (g: Game) => (garrisonAt(g, at)?.owner === ME ? garrisonAt(g, at)!.count : 0);
    if (ashore(game) <= ashore(before)) return '';
    const island = TERRAIN_NAMES[tile.terrain].toLowerCase();
    const worth = islandWorth(game, ME, at);
    const claimed = before.claims.some((c) => c.owner === ME && sameHex(c.hex, at));
    if (claimed) return 'Your troops go ashore.';
    const relic = tile.relic ? ` A relic of ${FACTIONS[tile.relic].name} lies here: a footing in their technologies.` : '';
    return `Your troops claim the ${island}: ${worth.coin} coin and ${worth.mana} mana a year.${relic}`;
  }

  /** Who the player is fighting at a tile: horrors at sea, or the Drowned on a beach. */
  function foeName(hex: Hex, ashore: boolean): string {
    if (ashore) return DROWNED.name.replace('The', 'the');
    const kinds: HorrorKind[] = [...new Set(game.ships.filter((s) => s.owner === DEEP && sameHex(s.hex, hex)).map((s) => s.horror ?? 'cultist'))];
    if (kinds.length === 0) return 'the Deep';
    return kinds.map((k) => (k === 'sleeper' || k === 'galleon' ? HORRORS[k].name : `the ${HORRORS[k].name.toLowerCase()}`)).join(' and ');
  }

  /** What the Deep's horrors just did, in a line. */
  function deepNews(before: Game): string {
    const burned = before.ports.filter((p) => p.owner === ME).length - game.ports.filter((p) => p.owner === ME).length;
    const raiders = { ommoth: 'The Choir', armada: 'The dead', atlantis: 'The sea' }[game.deep.foe];
    if (burned > 0) return burned === 1 ? `${raiders} took one of your ports!` : `${raiders} took ${burned} of your ports!`;
    if (game.standoff || game.battle) {
      const hex = (game.standoff ?? game.battle)!.hex;
      const kinds = [...new Set(game.ships.filter((s) => s.owner === DEEP && sameHex(s.hex, hex)).map((s) => s.horror!))];
      return kinds.length > 0 ? `${kinds.map((k) => HORRORS[k].name).join(' and ')} attacks!` : 'The Deep attacks!';
    }
    const moved = game.deep.deeds.filter((d) => !sameHex(d.from, d.to));
    if (moved.length === 0) return '';
    const kinds = new Set(moved.map((d) => d.kind));
    if (kinds.size === 1) {
      const kind = moved[0]!.kind;
      return moved.length === 1 ? `A ${HORRORS[kind].name.toLowerCase()} moves.` : `${moved.length} ${HORRORS[kind].plural.toLowerCase()} move.`;
    }
    return `${moved.length} horrors move through the water.`;
  }

  /** Says why something cannot be done, with a buzz, and lets the words fade after a while. */
  let warnTimer: ReturnType<typeof setTimeout> | undefined;
  function warn(text: string) {
    notice = text;
    warning = true;
    buzz([20, 40, 20]);
    clearTimeout(warnTimer);
    warnTimer = setTimeout(() => {
      if (notice === text) {
        notice = '';
        warning = false;
      }
    }, 3800);
  }

  function showSheet(player: PlayerId) {
    sheetOf = player;
    panel = 'faction';
  }

  function showBeast(next: Beast) {
    beast = next;
    panel = 'beast';
  }

  const PORT_FULL = $derived(`Your port is full. Only ${me.tokens.fleet} ships fit on one tile.`);
  const TOO_POOR = $derived(
    `A ship costs at least ${Math.min(...HULL_IDS.filter((id) => knowsHull(me, id)).map((id) => shipCost(myStats, id)))} coins, and you have ${funds(game, ME, 'coin')} to spend. Claim islands with troops to earn more.`,
  );
  const NO_TOKENS = 'No action tokens left. Play a card, or pass.';

  /** Picks up a token or card if it can be used now, and says why if not. */
  function pickUp(next: Tool): boolean {
    const from = fromOf(next);
    if (!from) selected = null;
    viewing = null;
    notice = '';
    warning = false;
    tool = null;
    if (!myTurn) return false; // The status line already says who is sailing.
    if (next.kind !== 'card' && me.tokens.action === 0) {
      warn(NO_TOKENS);
    } else if (next.kind === 'faction' && me.factionActionUsed) {
      warn(`${ability.name} is used up until next year.`);
    } else if (next.kind === 'faction' && ability.kind === 'recall') {
      // Recall needs no tile: it asks which card to take back.
      if (recallable(game).length === 0) warn('Your discard pile is empty.');
      else chooser = { card: null };
    } else if (next.kind === 'faction' && ability.kind === 'refit' && refitSites(game).length === 0) {
      warn('All your ships are plated already.');
    } else if (next.kind === 'card' && cardProblem(game, next.card.id)) {
      warn(cardProblem(game, next.card.id)!);
    } else {
      tool = next;
      if (from) selected = game.map.tiles.find((t) => sameHex(t.hex, from)) ?? null;
    }
    return tool !== null;
  }

  function putDown() {
    tool = null;
    if (warning) {
      notice = '';
      warning = false;
    }
  }

  /** Taps on one of the player's own ships or ports pick it up, ready to sail. Returns false for any other tile. */
  function selectOwn(tile: Tile): boolean {
    if (!myTurn) return false;
    const ships = myShipsAt(tile.hex).length;
    if (ships === 0 && !isMyPort(tile.hex)) return false;
    tool = null;
    selected = tile;
    notice = '';
    warning = false;
    if (me.tokens.action === 0) {
      warn(NO_TOKENS);
    } else if (ships === 0 && !sites.some((h) => sameHex(h, tile.hex))) {
      warn(roomAt(game, tile.hex) > 0 ? TOO_POOR : PORT_FULL);
    } else {
      tool = { kind: 'move', from: tile.hex };
      buzz(8);
    }
    return true;
  }

  /** Uses the picked-up tool on a tile. `shipId` is set when a ship itself was dragged there. */
  function useOn(tile: Tile, shipId: number | null = null) {
    if (!tool) return;
    if (tool.kind === 'card') {
      const card = tool.card;
      if (!cardSpots) return playChosen(card);
      if (!cardSpots.some((h) => sameHex(h, tile.hex))) return warn(`${CARDS[card.kind].name} must go on a glowing tile.`);
      if (!CARDS[card.kind].effect?.sail) return dispatch({ type: 'card', cardId: card.id, at: tile.hex });
      // A card that sails a ship: ask which, unless only one can go.
      const able = cardRoutes(game, ME, card).filter((r) => sameHex(r.to, tile.hex)).map((r) => r.shipId);
      const pick = shipId !== null && able.includes(shipId) ? shipId : able.length === 1 ? able[0]! : null;
      if (pick !== null) return sail('card', [pick], tile.hex, card);
      picker = { kind: 'card', to: tile.hex, shipIds: able, canBuild: false, card };
      tool = null;
      return;
    }
    if (tool.kind === 'faction' && ability.kind === 'refit') {
      if (refitSites(game).some((h) => sameHex(h, tile.hex))) return dispatch({ type: 'faction', to: tile.hex });
      return warn(`${ability.name} needs a glowing tile, with an unplated ship of yours.`);
    }

    const { kind } = tool;
    const to = tile.hex;
    const shipIds = reachable.filter((r) => sameHex(r.to, to)).map((r) => r.shipId);
    if (shipId !== null && shipIds.includes(shipId)) return sail(kind, [shipId], to);
    const build = shipId === null && kind === 'move' && toolSites.some((h) => sameHex(h, to));

    // Ships on the same tile are alike, so if only one may go there is nothing to ask.
    const max = kind === 'faction' ? 1 : roomAt(game, to);
    const origins = new Set(game.ships.filter((s) => shipIds.includes(s.id)).map((s) => hexKey(s.hex)));
    const obvious = shipIds.length === 1 || (max === 1 && origins.size === 1);

    if (build && shipIds.length === 0) openBuild(to);
    else if (!build && obvious) sail(kind, [shipIds[0]!], to);
    else if (shipIds.length > 0) {
      picker = { kind, to, shipIds, canBuild: build };
      tool = null;
    } else warn(whyNot(kind, to));
  }

  /** Opens the build dialog for a port. */
  function openBuild(at: Hex) {
    tool = null;
    picker = null;
    building = at;
  }

  function build(ships: Fleet, troops: number, captains: number, keys: readonly string[]) {
    const at = building;
    building = null;
    if (at) dispatch({ type: 'build', at, ships, troops, ...(captains > 0 ? { captains } : {}), exhaust: hexesOf(keys) });
  }

  /** What each hull costs the player, and why it cannot be built yet. */
  const hullOffer = $derived(
    Object.fromEntries(
      HULL_IDS.map((id) => {
        const needs = HULLS[id].needs;
        const locked = knowsHull(me, id) || !needs ? null : `Buy ${TECHS[needs].name} in the market to build ${HULLS[id].plural.toLowerCase()}.`;
        return [id, { cost: shipCost(myStats, id), locked }];
      }),
    ) as Record<HullId, { cost: number; locked: string | null }>,
  );

  /** Sails ships, first asking whether they take along the troops ashore where they start, if there are any. */
  function sail(kind: 'move' | 'faction' | 'card', shipIds: readonly number[], to: Hex, card?: Card) {
    const count = carriable(game, shipIds);
    if (count === 0) return sailWith(kind, shipIds, to, card, false);
    const from = game.ships.find((s) => shipIds.includes(s.id) && garrisonAt(game, s.hex)?.owner === ME)!.hex;
    tool = null;
    picker = null;
    asking = { kind, shipIds, to, card, count, from };
  }

  function sailWith(kind: 'move' | 'faction' | 'card', shipIds: readonly number[], to: Hex, card: Card | undefined, carry: boolean) {
    if (kind === 'card') return dispatch({ type: 'card', cardId: card!.id, at: to, shipId: shipIds[0]!, carry });
    dispatch(kind === 'move' ? { type: 'move', shipIds, to, carry } : { type: 'faction', shipId: shipIds[0]!, to, carry });
  }

  function answer(carry: boolean) {
    const question = asking;
    asking = null;
    if (question) sailWith(question.kind, question.shipIds, question.to, question.card, carry);
  }

  /** Plays a card that needs no tile: at once, or once a card to take or burn has been chosen. */
  function playChosen(card: Card) {
    if (cardPicks(game, ME, card) === null) return dispatch({ type: 'card', cardId: card.id });
    chooser = { card };
    tool = null;
  }

  function choose(cardId: number | null) {
    const choice = chooser;
    chooser = null;
    if (!choice) return;
    if (!choice.card) {
      if (cardId !== null) dispatch({ type: 'faction', pickId: cardId });
      return;
    }
    dispatch(cardId === null ? { type: 'card', cardId: choice.card.id } : { type: 'card', cardId: choice.card.id, pickId: cardId });
  }

  function whyNot(kind: 'move' | 'faction', to: Hex): string {
    if (kind === 'move' && isMyPort(to) && roomAt(game, to) > 0 && !sites.some((h) => sameHex(h, to))) return TOO_POOR;
    if (roomAt(game, to) <= 0) return isMyPort(to) ? PORT_FULL : `Only ${me.tokens.fleet} ships fit on one tile.`;
    if (kind === 'move') {
      const [slow, fast] = [reachOf(myStats, 'brigantine'), reachOf(myStats, 'clipper')];
      const tiles = (n: number) => (n === 1 ? 'one tile' : `${n} tiles`);
      return `Too far. A fleet sails as far as its slowest ship: ${tiles(slow)}, or ${tiles(fast)} for clippers alone.`;
    }
    if (ability.kind !== 'sail') return `${ability.name} works on a glowing tile.`;
    return `${ability.name} sails exactly ${ability.range === 2 ? 'two tiles' : 'to a neighbouring island'}.`;
  }

  function tapTile(tile: Tile | null, ship: Ship | null) {
    if (!tile) {
      putDown();
      selected = null;
      return;
    }
    const isTarget = tool?.kind === 'card' || targets.some((t) => sameHex(t, tile.hex));
    if (tool && isTarget) return useOn(tile);
    // A second tap on the chosen tile lets it go.
    if (selected && sameHex(selected.hex, tile.hex)) {
      putDown();
      selected = null;
      return;
    }
    if (selectOwn(tile)) return;
    if (ship && ship.owner === DEEP) {
      putDown();
      return showBeast({ kind: ship.horror ?? 'cultist', hp: ship.hp });
    }
    // Shrines and the Drowned have their own page too.
    if (!tool) {
      const port = game.ports.find((p) => sameHex(p.hex, tile.hex));
      const held = garrisonAt(game, tile.hex);
      const deepShip = game.ships.find((s) => s.owner === DEEP && sameHex(s.hex, tile.hex));
      if (deepShip) return showBeast({ kind: deepShip.horror ?? 'cultist', hp: deepShip.hp });
      if (port?.owner === DEEP) return showBeast({ kind: 'shrine' });
      if (held?.owner === DEEP) return showBeast({ kind: 'drowned', count: held.count });
    }
    // A token picked up from the dock explains why it cannot go there.
    if (tool && tool.kind !== 'card' && !tool.from) return useOn(tile);
    putDown();
    selected = tile;
  }

  // Dragging: a token from the dock, a card from the hand, or a ship.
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

  /** A ship grabbed on the map sails with whatever token is up, or else as a plain move from where it is. */
  function grabShip(ship: Ship, e: PointerEvent) {
    const current = tool && tool.kind !== 'card' && (!tool.from || sameHex(tool.from, ship.hex)) ? tool : null;
    startDrag(e, current ?? { kind: 'move', from: ship.hex }, ship.id);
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
      // A tap on a ship is a tap on its tile.
      if (shipId !== null) tapTile(tile, game.ships.find((s) => s.id === shipId) ?? null);
      return;
    }
    const origin = game.ships.find((s) => s.id === shipId);
    // Letting go over the HUD, empty space or the ship's own tile just cancels.
    if (!tile || (origin && sameHex(origin.hex, tile.hex))) {
      if (!origin) putDown();
      return;
    }
    const isTarget = tool?.kind === 'card' || targets.some((t) => sameHex(t, tile.hex));
    if (shipId !== null && !isTarget && fromOf(tool)) {
      // A ship dropped where it cannot go slips back; the glowing tiles stay lit to show where it can.
      warn(tool?.kind === 'move' ? whyNot('move', tile.hex) : whyNot('faction', tile.hex));
      return;
    }
    useOn(tile, shipId);
    if (!picker) tool = null;
  }

  function cancelDrag(e: PointerEvent) {
    if (e.pointerId !== drag?.pointerId) return;
    drag = null;
    putDown();
  }

  function clickTool(e: MouseEvent, next: Tool) {
    const fromKeyboard = e.detail === 0;
    if (ignoreClick && !fromKeyboard) ignoreClick = false;
    else if (tool?.kind === next.kind && !fromOf(tool)) putDown();
    else pickUp(next);
  }

  // The hand: a tap opens the viewer, where each card says what it can do.
  const playable = (card: Card) => myTurn && !cardProblem(game, card.id);

  function openHand(card: Card) {
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    putDown();
    viewing = card.id;
  }

  function useOf(card: Card): CardUse {
    const info = CARDS[card.kind];
    if (info.when === 'battle') return { action: null, note: 'A battle card: you choose it when your ships meet a rival.' };
    if (info.when === 'dead') return { action: null, note: 'It does nothing, and leaves your hand when the year ends.' };
    if (!myTurn) return { action: null, note: 'You can play it on your turn.' };
    const problem = cardProblem(game, card.id);
    if (problem) return { action: null, note: problem };
    const spots = cardTargets(game, ME, card);
    if (spots && (spots.length > 1 || CARDS[card.kind].effect?.sail)) return { action: 'Choose a tile', note: 'Then tap one of the glowing tiles.' };
    if (cardPicks(game, ME, card) !== null) return { action: 'Choose a card', note: null };
    return { action: 'Play', note: null };
  }

  function useCard(card: Card) {
    viewing = null;
    if (!playable(card)) return;
    const spots = cardTargets(game, ME, card);
    if (spots === null) playChosen(card);
    else if (spots.length === 1 && !CARDS[card.kind].effect?.sail) dispatch({ type: 'card', cardId: card.id, at: spots[0] });
    else pickUp({ kind: 'card', card });
  }

  /** True while passing would throw away something the player could still do. */
  const hasMoves = $derived(myTurn && (me.tokens.action > 0 || me.hand.some((c) => playable(c))));
  /** The technologies the player does not know yet, for the market. */
  const techOffers = $derived<TechOffer[]>(
    TECH_IDS.filter((id) => !me.techs.includes(id)).map((id) => ({ id, cost: techCost(me, id), lock: techLock(game, ME, id) })),
  );

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !started || panel || picker || asking || chooser || busy || game.standoff || viewing !== null) return;
    drag = null;
    selected = null;
    putDown();
  }

  /** Ignores a late close event from a dialog that another has already replaced. */
  function closePanel(which: Panel) {
    if (panel === which) panel = null;
  }

  function begin(faction: FactionId, foe: OldOneId) {
    game = newGame(seed, faction, foe);
    started = true;
    yearShown = 0;
    view?.recenter();
    // The story, and the wards it asks of the player, come first.
    panel = 'objectives';
  }

  /** The next page of despair, or back to the sea, where the black tide may have raised new shores to look at. */
  function nextPassage() {
    passages = passages.slice(1);
    if (passages.length > 0) return;
    later(200, () => {
      view?.recenter();
      burst(emblemOf(DEEP), 'smoke', 1.4);
    });
  }

  function startNewGame() {
    seed = randomSeed();
    started = false;
    game = newGame(seed, 'lantern');
    chooser = null;
    selected = null;
    viewing = null;
    panel = null;
    picker = null;
    endBattle();
    report = null;
    passages = [];
    yearShown = 0;
    putDown();
    view.recenter();
  }

  /*
   * A few motes of light drift up over the sea. Each layer is one element whose motes are its box shadows, drawn
   * twice, a screen apart, so the climb loops without a seam. Two moving elements, however many motes: a pan does
   * not have to restyle a crowd of them on every frame.
   */
  function moteLayer(count: number, seed: number, glow: string): string {
    const spots = Array.from({ length: count }, (_, i) => {
      const x = (i * 37 + seed * 17) % 100;
      const y = (i * 53 + seed * 29) % 100;
      return [x, y] as const;
    });
    return [0, 100]
      .flatMap((lift) => spots.map(([x, y]) => `${x}vw ${y + lift}vh 3px 1px ${glow}`))
      .join(', ');
  }
  const MOTES = [moteLayer(5, 1, '#ffc48a99'), moteLayer(4, 4, '#ffd9a066')];
</script>

<svelte:window
  onpointermove={moveDrag}
  onpointerup={endDrag}
  onpointercancel={cancelDrag}
  onresize={() => (screen = { width: innerWidth, height: innerHeight })}
  {onkeydown}
/>

<!-- The end page covers the board, so nothing under it should take focus. -->
<div class="board" class:sideways inert={over} style:--dock="{dockW}px">
{#key game.map}
  <MapView
    bind:this={view}
    bind:zoomed
    bind:moving={mapMoving}
    bind:ready={mapReady}
    map={game.map}
    ports={game.ports}
    ships={shipsShown}
    garrisons={game.garrisons}
    claims={game.claims}
    me={ME}
    {factionOf}
    awake={game.deep.awake}
    foe={game.deep.foe}
    foundering={game.deep.foundering}
    walls={game.deep.walls}
    {insets}
    {selected}
    {targets}
    canGrab={myTurn && me.tokens.action > 0}
    armed={tool !== null && tool.kind !== 'card' && !tool.from}
    battleAt={tension?.hex ?? null}
    hovered={drag?.over ?? null}
    grabbedShip={drag?.active ? drag.shipId : null}
    ontap={tapTile}
    onshipgrab={grabShip}
    ontargetkey={(tile) => {
      useOn(tile);
      if (!picker) dock.focusToken();
    }}
  />
{/key}

<div class="motes" class:resting={mapMoving} aria-hidden="true">
  {#each MOTES as shadows, i (i)}
    <span style:box-shadow={shadows}></span>
  {/each}
</div>
<div class="vignette" class:on={tension !== null} aria-hidden="true"></div>

<header class="top" bind:clientHeight={topH}>
  <VictoryCounter
    bind:this={counter}
    sealed={me.scored.length}
    doom={game.deep.doom}
    foe={game.deep.foe}
    awake={game.deep.awake}
    dread={game.deep.dread}
    onclick={() => (panel = 'objectives')}
  />
  <div class="status-slot">
    {#key status}
      <p class="status" class:warn={warnShown} class:waiting={!myTurn && !game.result} aria-live="polite"><Words text={status} /></p>
    {/key}
  </div>
  <button class="round-button menu" onclick={() => (panel = 'menu')} aria-label="Menu">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg>
  </button>
</header>

<div class="corner" style:bottom="{bottomH + 12}px">
  <button class="round-button zoom" onclick={() => view.zoom(1.35)} aria-label="Zoom in" title="Zoom in (+)">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
  </button>
  <button class="round-button zoom" onclick={() => view.zoom(1 / 1.35)} aria-label="Zoom out" title="Zoom out (−)">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
  </button>
  {#if zoomed || wide}
    <button class="round-button recenter" onclick={() => view.recenter()} aria-label="Show whole map" title="Show whole map (0)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
    </button>
  {/if}
</div>

<div class="bottom" bind:clientHeight={bottomH}>
  {#if myTurn && tool && (tool.kind === 'card' || tool.from)}
    <div class="context" role="toolbar" aria-label="Choices for the chosen tile">
      {#if tool.kind === 'card'}
        <span class="what">{CARDS[tool.card.kind].name}</span>
      {:else}
        {@const from = tool.from!}
        {#if myShipsAt(from).length > 0}
          <button class="chip" class:on={tool.kind === 'move'} aria-pressed={tool.kind === 'move'} onclick={() => (tool = { kind: 'move', from })}>
            Sail
          </button>
          {#if abilityHere}
            <button class="chip" class:on={tool.kind === 'faction'} aria-pressed={tool.kind === 'faction'} title={ability.text} onclick={() => (tool = { kind: 'faction', from })}>
              {ability.name}
            </button>
          {/if}
          {#if plateHere}
            <button class="chip" title={ability.text} onclick={() => dispatch({ type: 'faction', to: from })}>{ability.name}</button>
          {/if}
        {/if}
        {#if buildHere}
          <button class="chip build" title="Build ships and troops here" onclick={() => openBuild(from)}>Build…</button>
        {/if}
      {/if}
      <button class="chip cancel" onclick={() => { putDown(); selected = null; }} aria-label="Cancel">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
  {/if}

  {#if me.hand.length > 0}
    <Hand
      cards={me.hand}
      picked={tool?.kind === 'card' ? tool.card.id : null}
      {playable}
      onopen={openHand}
      oncarddown={(card, e) => startDrag(e, { kind: 'card', card })}
    />
  {:else}
    <div class="no-hand"></div>
  {/if}

  <div class="dock-slot" bind:clientWidth={dockW}>
    <Dock
      bind:this={dock}
      faction={FACTIONS[me.faction]}
      tokens={me.tokens}
      coins={me.coins}
      mana={me.mana}
      year={game.year}
      armed={tool && tool.kind !== 'card' && !tool.from ? tool.kind : null}
      factionActionUsed={me.factionActionUsed}
      ready={myTurn}
      {hasMoves}
      onfaction={() => showSheet(ME)}
      ontokendown={(kind, e) => startDrag(e, { kind })}
      ontokenclick={(kind, e) => clickTool(e, { kind })}
      onpass={() => dispatch({ type: 'pass' })}
      onmana={() => (panel = 'tech')}
    />
  </div>
</div>

{#if cast}
  {#key cast.id}
    <div class="cast" aria-hidden="true">
      <svg viewBox="0 0 100 170">{@html drawCard(cast.card)}</svg>
    </div>
  {/key}
{/if}

{#if drag?.active}
  <div class="ghost" style:transform="translate({drag.x}px, {drag.y}px)">
    {#if drag.tool.kind === 'card'}
      <svg viewBox="0 0 100 170" width="66" height="112">{@html drawCard(drag.tool.card)}</svg>
    {:else if drag.shipId === null}
      <svg viewBox="0 0 48 48" width="44" height="44">
        {@html drag.tool.kind === 'faction' ? FACTION_TOKEN : ACTION_TOKEN}
      </svg>
    {:else}
      <svg viewBox="-46 -40 92 80" width="80" height="70">{@html drawShip(me.faction)}</svg>
    {/if}
  </div>
{/if}

<Banner {shout} />

{#if passages[0]}
  {#key passages[0].id}
    <Passage dread={passages[0]} onclose={nextPassage} />
  {/key}
{/if}

{#if viewing !== null && me.hand.length > 0}
  <CardViewer
    cards={me.hand}
    first={viewing}
    piles={{ deck: me.deck.length, discard: me.discard.length }}
    {useOf}
    onuse={useCard}
    onclose={() => (viewing = null)}
  />
{/if}

<Dialog open={panel === 'menu'} label="Menu" onclose={() => closePanel('menu')}>
  <h1>Dusk Dominion</h1>
  <div class="menu-items">
    <button onclick={() => (panel = null)}>Continue</button>
    <button onclick={() => (panel = 'objectives')}>The wards</button>
    <button onclick={() => showSheet(ME)}>Faction sheet</button>
    <button onclick={() => (panel = 'tech')}>Technologies</button>
    <button onclick={startNewGame}>New game</button>
  </div>
  <p class="how">
    Tap one of your ships, then a glowing tile, to sail. Sail troops to islands to claim them, and they go ashore by
    themselves; ships leaving an island ask whether its troops come along. Once a year each island can be
    spent for its coins, to build ships and troops in port, or for its mana, to buy cards and technologies. Play cards from your hand. Meet the wards to seal them: <span class="num">{WIN_POINTS}</span> sealed wins. Every year the
    Sleeper's doom rises; burn the Choir's shrines and stop its rites to slow it. At <span class="num">{DOOM_MAX}</span>
    it wakes, and you have one year to sink it. Tap a horror to learn what it does.
  </p>
</Dialog>

<Dialog open={panel === 'faction'} label={nameOf(sheetPlayer)} onclose={() => closePanel('faction')}>
  <FactionSheet
    player={sheetPlayer}
    shipCount={game.ships.filter((s) => s.owner === sheetOf).length}
    troops={game.ships.filter((s) => s.owner === sheetOf).reduce((n, s) => n + s.troops, 0) + game.garrisons.filter((g) => g.owner === sheetOf).reduce((n, g) => n + g.count, 0)}
  />
</Dialog>

<Dialog open={panel === 'tech'} label="Technologies" onclose={() => closePanel('tech')}>
  <h2 class="tech-title">Technologies</h2>
  <p class="tech-note">
    Technologies are cards, bought in the market with mana at the end of each year, and known for good once bought. Each
    faction starts with its own level I technology; anyone may buy any level I. A level II technology needs a footing in
    its faction: one of its technologies, or an island held that carries one of its relics.
  </p>
  <TechTree
    known={me.techs}
    mana={me.mana}
    footing={(faction) => footing(game, ME, faction)}
    lock={(id) => techLock(game, ME, id)}
    cost={(id) => techCost(me, id)}
  />
</Dialog>

<Dialog open={chooser !== null} label="Choose a card" onclose={() => (chooser = null)}>
  {#if chooser}
    {@const card = chooser.card}
    {#if card === null}
      <CardChooser
        title={ability.name}
        note="Which card comes back from your discard pile into your hand?"
        cards={recallable(game)}
        onchoose={choose}
      />
    {:else if CARDS[card.kind].effect?.recall}
      <CardChooser title={CARDS[card.kind].name} note="Which card comes back into your hand?" cards={cardPicks(game, ME, card) ?? []} onchoose={choose} />
    {:else}
      <CardChooser
        title={CARDS[card.kind].name}
        note="Burn a card? It leaves the game for good."
        cards={cardPicks(game, ME, card) ?? []}
        whereOf={(c) => (me.hand.some((h) => h.id === c.id) ? 'In your hand' : 'In your discard pile')}
        skip="Burn nothing"
        onchoose={choose}
      />
    {/if}
  {/if}
</Dialog>

<Dialog open={panel === 'objectives'} label="The wards" onclose={() => closePanel('objectives')}>
  <Objectives
    revealed={game.revealed}
    foe={game.deep.foe}
    hidden={game.hidden.length}
    sealed={me.scored}
    broken={game.broken}
    deadlines={game.deadlines}
    year={game.year}
    doom={game.deep.doom}
    dread={game.deep.dread}
    awake={game.deep.awake}
    meets={(id) => OBJECTIVES[id].isMet(game, ME)}
  />
</Dialog>

<Dialog open={panel === 'beast'} label="The Deep" onclose={() => closePanel('beast')}>
  {#if beast}
    <Bestiary {beast} doom={game.deep.doom} foe={game.deep.foe} />
  {/if}
</Dialog>

<Dialog open={picker !== null} label="Choose ships" onclose={() => (picker = null)}>
  {#if picker}
    {@const choice = picker}
    <ShipPicker
      faction={me.faction}
      ships={game.ships.filter((s) => choice.shipIds.includes(s.id))}
      to={choice.to}
      placeName={(hex) => tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!)}
      max={choice.kind === 'move' ? roomAt(game, choice.to) : 1}
      canBuild={choice.canBuild}
      onsail={(shipIds) => sail(choice.kind, shipIds, choice.to, choice.card)}
      onbuild={() => openBuild(choice.to)}
    />
  {/if}
</Dialog>

<!-- Closing without an answer leaves the troops ashore and the ships in port. -->
<Dialog open={asking !== null} label="Take the troops along?" onclose={() => (asking = null)}>
  {#if asking}
    {@const q = asking}
    {@const place = tileName(game.map.tiles.find((t) => sameHex(t.hex, q.from))!)}
    {@const ashore = garrisonAt(game, q.from)?.count ?? 0}
    <h2 class="ask-title">Take the troops along?</h2>
    <p class="ask-note">
      {ashore === 1 ? 'One troop holds' : `${ashore} troops hold`} {place.toLowerCase().startsWith('your') ? place.toLowerCase() : `the ${place.toLowerCase()}`}.
      {q.count === ashore
        ? q.count === 1 ? 'It can come aboard.' : `All ${q.count} can come aboard.`
        : `There is room aboard for ${q.count}; the rest stay ashore.`}
      An island left with nobody on it stays yours, but the Drowned can walk up its beach.
    </p>
    <div class="menu-items">
      <button onclick={() => answer(true)}>Take {q.count === 1 ? 'it' : q.count} aboard</button>
      <button onclick={() => answer(false)}>Leave them ashore</button>
    </div>
  {/if}
</Dialog>

<!-- Closing without a choice means fighting without a card. -->
<Dialog open={pledging} label="Choose a battle card" onclose={() => pledging && dispatch({ type: 'pledge', cardId: null })}>
  {#if game.standoff}
    {@const { hex, landing, sides } = game.standoff}
    {@const here = game.ships.filter((s) => sameHex(s.hex, hex))}
    {@const held = garrisonAt(game, hex)}
    {@const count = (id: PlayerId) => (landing ? (id === landing.owner ? landing.count : held?.owner === id ? held.count : 0) : here.filter((s) => s.owner === id).length)}
    <Pledge
      cards={me.hand.filter((c) => CARDS[c.kind].when === 'battle')}
      place={tileName(game.map.tiles.find((t) => sameHex(t.hex, hex))!)}
      rival={foeName(hex, landing !== null)}
      mine={count(ME)}
      theirs={sides.filter((id) => id !== ME).reduce((n, id) => n + count(id), 0)}
      ashore={landing !== null}
      onpledge={(cardId) => dispatch({ type: 'pledge', cardId })}
    />
  {/if}
</Dialog>

<Dialog open={report !== null && !battle} label="The end of the year" onclose={closeReport}>
  {#if report}
    {@const tale = report.event}
    <YearReport
      {report}
      foe={game.deep.foe}
      final={game.result !== null}
      tileArt={tale && drawTile({ hex: tale.hex, terrain: tale.terrain }, game.map.seed)}
      ondone={closeReport}
    />
  {/if}
</Dialog>

<Dialog open={building !== null} label="Build" onclose={() => (building = null)}>
  {#if building}
    {@const at = building}
    <BuildDialog
      faction={me.faction}
      place={tileName(game.map.tiles.find((t) => sameHex(t.hex, at))!).toLowerCase()}
      maxShips={Math.max(0, roomAt(game, at))}
      hulls={hullOffer}
      troopRoom={(ships) => troopRoom(game, at, ships)}
      costOf={(ships, troops, captains) => buildCost(me, ships, troops, captains)}
      captainsLeft={captainsLeft(game, ME)}
      captainCost={CAPTAIN_COST}
      perCoin={myStats.recruit}
      purse={me.coins}
      islands={myIsles}
      suggest={(cost) => suggest(cost, 'coin')}
      problem={(ships, troops, captains, keys) =>
        buildProblem(game, at, ships, troops, captains) ??
        paymentProblem(game, ME, hexesOf(keys), buildCost(me, ships, troops, captains), 'coin')}
      onbuild={build}
    />
  {/if}
</Dialog>

<!-- Closing the market means being done with it. -->
<Dialog open={shopping} label="The market" onclose={() => shopping && dispatch({ type: 'done' })}>
  <Market
    cards={game.market}
    techs={techOffers}
    mana={me.mana}
    islands={myIsles}
    price={(kind) => priceOf(me, kind)}
    suggest={(cost) => suggest(cost, 'mana')}
    problem={(cost, keys) => paymentProblem(game, ME, hexesOf(keys), cost, 'mana')}
    news={marketNews}
    onbuy={(cardId, keys) => dispatch({ type: 'buy', cardId, exhaust: hexesOf(keys) })}
    onlearn={(techId, keys) => dispatch({ type: 'learn', techId, exhaust: hexesOf(keys) })}
    ondone={() => dispatch({ type: 'done' })}
  />
</Dialog>

<Dialog open={battleOpen} label="Battle" onclose={endBattle}>
  <!-- Only once the dialog is up, so the first throw is not over before anyone sees it. -->
  {#if battle && battleOpen}
    {@const fight = battle}
    <BattleReport
      battle={fight}
      players={game.players}
      me={ME}
      court={fight.kind === 'land' && game.map.tiles.some((t) => t.terrain === 'atlantis' && sameHex(t.hex, fight.hex))}
      ondone={endBattle}
    />
  {/if}
</Dialog>
</div>

{#if over}
  <EndPage {game} me={ME} onplayagain={startNewGame} />
{/if}

{#if !started}
  <StartMenu onstart={begin} />
{/if}

<!-- Above everything but dialogs, which the browser always puts on top. -->
<canvas class="fx" bind:this={fxCanvas} aria-hidden="true"></canvas>

<style>
  .board {
    display: contents;
  }

  /* The top bar: score on the left, menu on the right, and what is going on beneath, or between them on wide screens. */
  .top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: grid;
    grid-template-columns: auto 1fr auto;
    grid-template-areas: 'score . menu' 'status status status';
    align-items: center;
    gap: 6px 10px;
    padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) 0 max(10px, env(safe-area-inset-left));
    pointer-events: none;
  }
  .top > :global(*) {
    pointer-events: auto;
  }
  .top > :global(.victory) {
    grid-area: score;
    justify-self: start;
  }
  .menu {
    grid-area: menu;
  }
  .status-slot {
    grid-area: status;
    display: grid;
    justify-items: center;
    min-height: 2.1rem;
    pointer-events: none !important;
  }
  .status {
    grid-area: 1 / 1;
    max-width: min(560px, 100%);
    margin: 0;
    padding: 5px 16px 6px;
    border-radius: 18px;
    background: #141c3acc;
    color: var(--sun);
    font-size: 1.15rem;
    line-height: 1.2;
    text-align: center;
    text-wrap: balance;
    box-shadow: 0 2px 10px #0d122680;
    animation: say 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  .status.waiting {
    color: var(--foam);
    opacity: 0.9;
  }
  .status.warn {
    background: #5a2440e6;
    color: #ffd6cf;
    animation:
      say 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2),
      shake 0.36s ease-in-out 0.05s;
  }
  @keyframes say {
    from {
      opacity: 0;
      transform: translateY(-8px) scale(0.96);
    }
  }
  @keyframes shake {
    25%,
    75% {
      translate: -5px 0;
    }
    50% {
      translate: 5px 0;
    }
  }
  @media (min-width: 700px) {
    .top {
      grid-template-areas: 'score status menu';
      align-items: start;
    }
    .status-slot {
      padding-top: 6px;
    }
  }

  /* The bottom tray: choices for the chosen tile, the hand, and the dock. */
  .bottom {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: grid;
    justify-items: center;
    pointer-events: none;
  }
  .bottom > :global(*) {
    pointer-events: auto;
  }
  .dock-slot {
    position: relative;
    z-index: 1;
    width: 100%;
    display: flex;
    justify-content: center;
    /* The hand's cards tuck in behind the dock. */
    margin-top: -14px;
  }
  .no-hand {
    height: 22px;
  }
  .context {
    position: absolute;
    bottom: calc(100% + 6px);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px;
    max-width: calc(100vw - 20px);
    padding: 6px;
    border-radius: 26px;
    background: #141c3ae6;
    box-shadow: 0 6px 20px #0d1226b0;
    animation: lift 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  @keyframes lift {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.95);
    }
  }
  .what {
    padding: 0 6px 0 12px;
    color: var(--sun);
    font-size: 1.1rem;
  }
  .chip {
    min-height: 42px;
    padding: 6px 16px;
    border: 1px solid #ffc48a59;
    border-radius: 21px;
    background: #26305c;
    color: var(--foam);
    font: inherit;
    font-size: 1.1rem;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition:
      background 0.15s,
      transform 0.12s;
  }
  .chip:active {
    transform: scale(0.95);
  }
  .chip.on {
    border-color: var(--sun);
    background: var(--sun);
    color: #3a1f3a;
  }
  .chip.build {
    border-color: #ffd77a;
  }
  .chip.cancel {
    width: 42px;
    padding: 10px;
  }
  .chip svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .chip:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }

  /* Phones on their side: the dock runs down the left edge, and the rest moves over to make room. */
  .sideways .dock-slot {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    width: auto;
    margin: 0;
  }
  .sideways .top {
    left: var(--dock);
    padding-top: 6px;
  }
  .sideways .bottom {
    left: var(--dock);
  }
  .sideways .no-hand {
    height: 0;
  }
  .sideways .status {
    font-size: 1.05rem;
  }
  /* The choices stand down the right edge, clear of the map. */
  .sideways .context {
    position: fixed;
    top: 50%;
    right: max(10px, env(safe-area-inset-right));
    bottom: auto;
    flex-direction: column;
    flex-wrap: nowrap;
    max-width: 150px;
    translate: 0 -50%;
    border-radius: 22px;
  }
  .sideways .chip:not(.cancel) {
    width: 100%;
  }

  .corner {
    position: absolute;
    right: max(12px, env(safe-area-inset-right));
    display: grid;
    justify-items: end;
    gap: 8px;
    pointer-events: none;
  }
  .corner > * {
    pointer-events: auto;
  }
  /* Touch screens pinch instead. */
  @media (pointer: coarse) {
    .zoom {
      display: none;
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
    transition: transform 0.12s;
  }
  .round-button:active {
    transform: scale(0.92);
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
  .recenter {
    animation: lift 0.22s ease-out;
  }

  .motes {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .motes span {
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    animation:
      drift 34s linear infinite,
      shimmer 5s ease-in-out infinite alternate;
  }
  /* The camera is moving: the motes hold still, so every frame goes to the map. */
  .motes.resting span {
    animation-play-state: paused;
  }
  .motes span + span {
    animation-duration: 52s, 7s;
  }
  @keyframes drift {
    to {
      transform: translateY(-100vh);
    }
  }
  @keyframes shimmer {
    to {
      opacity: 0.35;
    }
  }
  .vignette {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(ellipse at center, transparent 45%, #3a0f22 100%);
    opacity: 0;
    transition: opacity 0.8s ease;
  }
  .vignette.on {
    opacity: 0.85;
  }

  /* A played card rises, glows and is gone. */
  .cast {
    position: fixed;
    left: 50%;
    top: 42%;
    z-index: 16;
    width: min(150px, 36vw);
    pointer-events: none;
    animation: cast 0.9s cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
  }
  .cast svg {
    display: block;
    width: 100%;
    border-radius: 9px;
    box-shadow: 0 0 40px #ffc48a, 0 10px 30px #0d1226;
  }
  @keyframes cast {
    from {
      transform: translate(-50%, 60vh) scale(0.5) rotate(-8deg);
      opacity: 0;
    }
    40% {
      transform: translate(-50%, -50%) scale(1) rotate(0);
      opacity: 1;
    }
    70% {
      transform: translate(-50%, -55%) scale(1.06);
      opacity: 1;
      filter: brightness(1.4);
    }
    to {
      transform: translate(-50%, -70%) scale(1.25);
      opacity: 0;
      filter: brightness(2);
    }
  }

  .fx {
    position: fixed;
    inset: 0;
    z-index: 18;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .ghost {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 17;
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
  .ask-title {
    margin: 0 34px 8px 0;
    font-weight: 400;
    font-size: 1.5rem;
  }
  .ask-note {
    margin: 0 0 14px;
    font-size: 1.05rem;
    line-height: 1.4;
    opacity: 0.85;
  }
  .how {
    margin: 18px 0 0;
    font-size: 1rem;
    line-height: 1.4;
    opacity: 0.8;
    text-align: center;
  }
  .round-button:focus-visible,
  .menu-items button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .status,
    .status.warn,
    .context,
    .recenter,
    .cast {
      animation: none;
    }
    .cast {
      display: none;
    }
    .motes {
      display: none;
    }
  }
</style>
