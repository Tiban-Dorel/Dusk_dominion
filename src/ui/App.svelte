<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { FACTIONS, type FactionId } from '../engine/factions';
  import type { Battle } from '../engine/battle';
  import { allied, CARDS } from '../engine/cards';
  import {
    applyAction, BATTERY, BATTERY_ID, batteryAt, bombardSites, buildCost, buildProblem, buildSites, cardPicks, cardProblem, cardRoutes, cardTargets, holdOfShip, isTech,
    loadProblem, musters, footing, funds, garrisonAt, holderOf, islandWorth, newGame, payment, paymentProblem, portsOf, priceOf, readyIslands,
    roomAt, routes, stats, captainsLeft, techCost, techLock, toAct, troopRoom, DEEP, WIN_POINTS, type Currency,
    type Action, type Card, type Game, type Load, type Mythos, type Player, type PlayerId, type Ship, type YearEnd,
  } from '../engine/game';
  import { CENTER, hexDistance, hexKey, includesHex, sameHex, uniqueHexes, type Hex } from '../engine/hex';
  import { ISLANDS, TERRAIN_NAMES, terrainAt, tileAt, type Tile } from '../engine/map';
  import { DOOM_MAX, DROWNED, HORRORS, OLD_ONES, OMENS, dreadsOf, type Dread, type HorrorKind, type OldOneId, type OmenId } from '../engine/deep';
  import { CAPTAIN_COST, HULL_IDS, HULLS, fleetSize, fleetWords, hullOf, type Fleet, type HullId } from '../engine/hulls';
  import { knowsHull, reachOf, shipCost } from '../engine/stats';
  import { OBJECTIVES, type ObjectiveId } from '../engine/objectives';
  import { TECHS } from '../engine/tech';
  import { SAVE_VERSION, decodeSave, encodeSave, nextCheckpoints, type Save } from '../engine/save';
  import { drawCard } from '../render/cards';
  import { drawTile } from '../render/tiles';
  import { ACTION_TOKEN } from '../render/icons';
  import { drawShip } from '../render/ship';
  import type { Point } from '../render/layout';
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
  import DoomDraw from './DoomDraw.svelte';
  import Storm from './Storm.svelte';
  import EndPage from './EndPage.svelte';
  import FactionSheet from './FactionSheet.svelte';
  import { attach, burst, buzz, centerOf, fly } from './fx';
  import Hand from './Hand.svelte';
  import { clearSave, loadSave, writeSave } from './storage';
  import MapView from './MapView.svelte';
  import Objectives from './Objectives.svelte';
  import Market from './Market.svelte';
  import Pledge from './Pledge.svelte';
  import Bestiary, { type Beast } from './Bestiary.svelte';
  import SailDialog from './SailDialog.svelte';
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
  /** The game kept in this browser from an earlier visit, offered on the start menu. */
  let saved = $state.raw<Save | null>(loadSave());
  /** Earlier states of this game, oldest first, one from the start of each of the player’s last few turns. */
  let checkpoints = $state.raw<readonly Game[]>([]);
  /** Set when the game could not go on by itself, so the player can choose how to carry on. */
  let fault = $state<string | null>(null);
  /** Whether the player has been told this browser will not keep their game. */
  let unsavedTold = false;
  /** The player at this screen. */
  const ME: PlayerId = 0;
  /** The Deep moves all its horrors at once, so it waits a little longer to let them be seen. */
  const DEEP_DELAY = 1000;
  /** Choosing a battle card is quicker than sailing. */
  const PLEDGE_DELAY = 600;
  /** How long ships take to sail between tiles; matches ShipSprite. */
  const SAIL_MS = 800;
  /** The pause before the dice, once the battle's opening has been seen. */
  const BATTLE_DELAY = 700;
  /** The opening of a battle: the camera closes in and the word 'Battle!' hangs in the air. */
  const BATTLE_INTRO_MS = 1500;

  /** What the screen says about each Old One: as it stirs awake, once risen, when it is near, and in the rules. */
  const FOE_LINES: Record<OldOneId, { stirs: string; risen: string; near: string; doom: string; end: string }> = {
    ommoth: {
      stirs: 'Ommoth stirs on the Maw…',
      risen: 'Ommoth has risen. Sink it before the year is out!',
      near: 'The Sleeper is close to waking',
      doom: 'Every year the Sleeper’s doom rises; burn the Choir’s shrines and stop its rites to slow it.',
      end: 'it wakes, and you have one year to sink it.',
    },
    armada: {
      stirs: 'The dead fleet hunts…',
      risen: 'The dead fleet sails. Sink the Widow’s Wake before the year is out!',
      near: 'The muster roll is nearly full',
      doom: 'Every year the Armada’s doom rises; burn its graveyards, keep its ghost ships off the wrecks and sink the Widow’s Wake to slow it, and lose no ships.',
      end: 'the dead fleet musters, and you have one year to sink the Widow’s Wake.',
    },
    atlantis: {
      stirs: 'The Sunken Court stirs on its walls…',
      risen: 'Atlantis has risen. Take it before the year is out!',
      near: 'Atlantis is close to rising',
      doom: 'Every year the sea rises, and doom with it; burn the coral spires and keep troops on your islands to slow it.',
      end: 'Atlantis rises at the Maw, and you have one year to take it with your troops.',
    },
  };

  const me = $derived(game.players[ME]!);
  /** Whoever the game waits for: usually the player, but the Deep stirs between their turns. */
  const deepActs = $derived(toAct(game) === DEEP);
  const myStats = $derived(stats(me));
  const nameOf = (player: Player) => FACTIONS[player.faction].name;
  /** The Deep's pieces are drawn by MapView as horrors; this is only asked about the player's own. */
  const factionOf = (player: PlayerId) => (game.players[player] ?? me).faction;

  /** A fight still being shown. The game has moved on, but the screen waits for it. */
  let battle = $state.raw<Battle | null>(null);
  let battleOpen = $state(false);
  /** Where ships have met, and where the camera was before it closed in on them. */
  let tension = $state.raw<{ readonly hex: Hex; readonly camera: Camera | null } | null>(null);
  /** False while a battle's opening plays, so the card choice waits for it. */
  let introDone = $state(true);
  /** The end-of-year news, shown once any battle has been seen. */
  let report = $state.raw<YearEnd | null>(null);
  /**
   * The doom deck being turned at the year's end, before the report: the card, the line under it, the doom the eye
   * shows so far, and the servants that sang their rites, kept on the map until they are seen to be used up.
   */
  let doomShow = $state.raw<{
    readonly omen: OmenId;
    readonly deck: number;
    readonly stage: 'seal' | 'draw' | 'aside';
    /** The ward being sealed, while the stage is 'seal'. */
    readonly ward: ObjectiveId | null;
    /** Wards the counter shows as sealed so far. */
    readonly sealed: number;
    readonly outcome: string;
    readonly caption: string;
    readonly doom: number;
    readonly ghosts: readonly Ship[];
  } | null>(null);
  /** The year whose doom deck has been turned already, so it is shown once. */
  let doomSeen = $state.raw<YearEnd | null>(null);
  /** True while the storm blows, during the doom deck and what follows it. */
  let stormy = $state(false);
  let storm = $state<Storm>();
  /** Ships stay in view until the player has seen how they sank. Troops ashore are not ships. */
  const shipsShown = $derived.by(() => {
    const fought = battle?.kind === 'sea' ? (battle.combatants as readonly Ship[]).filter((c) => c.id !== BATTERY_ID) : [];
    const lost = fought.filter((c) => !game.ships.some((s) => s.id === c.id));
    return [...game.ships, ...lost, ...(doomShow?.ghosts ?? [])];
  });
  /** Despair that came at the end of the year, told one page at a time once the year's report is read. */
  let passages = $state.raw<readonly Dread[]>([]);
  /** Something on screen the game waits for the player to see. */
  const busy = $derived(battle !== null || report !== null || passages.length > 0 || doomShow !== null);
  /** The year's report waits for any battle, and for the doom deck when the Old One took its turn. */
  const reportOpen = $derived(report !== null && !battle && !doomShow && (!report.mythos || doomSeen === report));
  const over = $derived(game.result !== null && !busy);
  const myTurn = $derived(game.phase === 'sail' && !game.result && !game.standoff && !busy);
  const shopping = $derived(game.phase === 'market' && !game.result && !busy);
  const pledging = $derived(game.standoff !== null && toAct(game) === ME && !busy && introDone);

  $effect(() => history.replaceState(null, '', `?seed=${game.map.seed}`));

  $effect(() => {
    if (!started || game.result || busy || fault) return;
    if (!deepActs) return;
    const timer = setTimeout(() => dispatch({ type: 'deep' }), game.standoff ? PLEDGE_DELAY : DEEP_DELAY);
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
  /** What the bestiary shows, when a piece of the Deep was tapped. */
  let beast = $state.raw<Beast | null>(null);
  /** The card the hand viewer opened on, or null while it is closed. */
  let viewing = $state<number | null>(null);
  let selected = $state.raw<Tile | null>(null);
  /**
   * What the player has picked up and is about to use on the map. A sailing tool with `from` was taken up by tapping
   * a ship or port, and only moves what is there. Bombarding is chosen from the ships' bar, with Bomb Ketches.
   */
  type Tool =
    | { readonly kind: 'move'; readonly from?: Hex }
    | { readonly kind: 'bombard'; readonly from: Hex }
    | { readonly kind: 'card'; readonly card: Card };
  let tool = $state.raw<Tool | null>(null);
  /**
   * Set while ships are about to sail to a tile: which of them go, and which troops go aboard which ship; or, at a
   * port, whether to build instead. A card or the faction's move sails one ship. `preset` are the ships chosen at first.
   */
  let picker = $state.raw<{
    readonly kind: 'move' | 'card';
    readonly to: Hex;
    readonly shipIds: readonly number[];
    readonly preset: readonly number[];
    readonly canBuild: boolean;
    readonly card?: Card;
  } | null>(null);
  /** The port the player is building at, while they choose what to build and how to pay. */
  let building = $state.raw<Hex | null>(null);
  /** Set when a card needs a card chosen: from the discard pile, or one to burn. */
  let chooser = $state.raw<{ readonly card: Card } | null>(null);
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

  const isMyPort = (hex: Hex) => includesHex(portsOf(game, ME), hex);
  /** The player's islands not yet spent this year, for paying with. */
  const myIsles = $derived<Isle[]>(
    readyIslands(game, ME).map((hex) => ({
      key: hexKey(hex),
      name: tileName(tileAt(game.map, hex)!),
      ...islandWorth(game, ME, hex),
    })),
  );
  const hexesOf = (keys: readonly string[]): Hex[] => readyIslands(game, ME).filter((h) => keys.includes(hexKey(h)));
  /** The best islands to spend on a cost, by key, or null if the player cannot pay it. */
  const suggest = (cost: number, currency: Currency): string[] | null => payment(game, ME, cost, currency)?.exhaust.map(hexKey) ?? null;
  const myShipsAt = (hex: Hex) => game.ships.filter((s) => s.owner === ME && sameHex(s.hex, hex));
  const fromOf = (t: Tool | null): Hex | null => (t && t.kind !== 'card' ? t.from ?? null : null);

  const reachable = $derived.by(() => {
    if (!tool || tool.kind !== 'move') return [];
    const all = routes(game);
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
  /** Islands of the Drowned the ships on a tile could bombard. */
  const bombardFrom = (from: Hex): Hex[] => bombardSites(game, ME).filter((h) => hexDistance(h, from) <= 1);
  const targets = $derived.by(() => {
    if (!tool) return [];
    if (tool.kind === 'card') return cardSpots ?? [];
    if (tool.kind === 'bombard') return bombardFrom(tool.from);
    const hexes = [...reachable.map((r) => r.to), ...toolSites];
    return uniqueHexes(hexes);
  });
  const buildHere = $derived.by(() => {
    const from = fromOf(tool);
    return from !== null && includesHex(sites, from);
  });

  const toolHint = (tool: Tool): string => {
    if (tool.kind === 'card') {
      const { name } = CARDS[tool.card.kind];
      return cardSpots ? `${name}: tap a glowing tile` : `${name}: drop it anywhere on the map to play it`;
    }
    if (tool.kind === 'bombard') return 'Tap a glowing island to bombard the Drowned there';
    if (tool.from) {
      if (targets.length > 0) return 'Tap a glowing tile to sail';
      return myShipsAt(tool.from).length === 0 ? 'Your port' : 'No room to sail from here';
    }
    return toolSites.length > 0 ? 'Tap a glowing tile to sail, or your port to build' : 'Tap a glowing tile to sail';
  };

  const status = $derived(
    battle || (tension && !game.standoff)
      ? 'Battle!'
      : doomShow
        ? `A storm gathers: ${OLD_ONES[game.deep.foe].name.split(',')[0]} takes its turn`
        : game.phase === 'market' && !game.result
          ? 'The market is open'
          : game.standoff
            ? toAct(game) === ME
              ? 'Battle! Choose a card'
              : 'Battle! The Deep is coming'
            : deepActs
              ? game.deep.awake ? FOE_LINES[game.deep.foe].stirs : 'The Deep stirs…'
            : notice ||
              (tool
                ? toolHint(tool)
                : selected
                  ? tileInfo(selected)
                  : 'Your turn: tap a ship'),
  );
  const warnShown = $derived(warning && status === notice);

  function tileName(tile: Tile): string {
    const port = game.ports.find((p) => sameHex(p.hex, tile.hex));
    if (!port) return TERRAIN_NAMES[tile.terrain];
    if (port.owner === DEEP) return OLD_ONES[game.deep.foe].shrine.name;
    return 'Your port';
  }

  /** A tile's name, and what it is worth, for a tap on the map. */
  function tileInfo(tile: Tile): string {
    const guns = batteryAt(game, tile.hex)?.guns;
    const name = guns ? `${tileName(tile)}, its guns able to take ${guns} more ${guns === 1 ? 'hit' : 'hits'}` : tileName(tile);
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
  /** Runs a flourish after a while. A flourish that fails is only a missed sparkle, never a reason to stop the game. */
  const later = (ms: number, run: () => void) => setTimeout(() => flourish(run), ms);
  function flourish(run: () => void) {
    try {
      run();
    } catch (error) {
      console.error('A flourish failed', error);
    }
  }

  // Anything that goes wrong outside the game’s own moves is reported, not left to fail silently.
  onMount(() => {
    const onError = (event: ErrorEvent | PromiseRejectionEvent) => {
      console.error('Unhandled error', 'error' in event ? event.error : event.reason);
      if (started) warn('Something went wrong on screen. Your game is saved.');
    };
    addEventListener('error', onError);
    addEventListener('unhandledrejection', onError);
    return () => {
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onError);
    };
  });

  // Once any battle has been seen, a year the Old One took its turn in opens with its doom deck.
  $effect(() => {
    const done = report;
    if (!started || !mapReady || !done?.mythos || battle || doomSeen === done) return;
    untrack(() => playDoom(done, done.mythos!));
  });

  /** Counts the shows of the doom deck, so one that is skipped or swapped for another game stops where it is. */
  let doomRun = 0;
  /** Ends the beat the doom deck is waiting on, for a tap that hurries it on. */
  let hurry: (() => void) | null = null;
  /** A beat of the doom deck's show: it waits a while, or until the player hurries it on. */
  const beat = (ms: number) =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        if (hurry === done) hurry = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      hurry = done;
    });

  /**
   * The year's end, played out before the report: a storm blows up, each ward sealed this year is stamped and flies to
   * the counter, the doom deck's top card is turned and read, the
   * camera goes to whatever the omen touched, and then to each servant of the Old One that raised doom or put out from
   * a shrine, while the eye on the counter opens step by step. The storm passes, and the report opens.
   */
  async function playDoom(done: YearEnd, mythos: Mythos) {
    const run = ++doomRun;
    const going = () => run === doomRun;
    doomSeen = done;
    doomShow = {
      omen: mythos.omen,
      deck: game.deep.omens.length + 1,
      stage: done.sealed.length > 0 ? 'seal' : 'draw',
      ward: null,
      sealed: me.scored.length - done.sealed.length,
      outcome: mythos.outcome,
      caption: '',
      doom: mythos.doomBefore,
      ghosts: mythos.rites,
    };
    const show = (change: Partial<NonNullable<typeof doomShow>>) => {
      if (going() && doomShow) doomShow = { ...doomShow, ...change };
    };
    const rise = (amount: number, from: Point | null) => {
      fly(from, emblemOf(DEEP), 3 + amount * 2, 'doom');
      later(800, () => {
        if (!going() || !doomShow) return;
        show({ doom: Math.min(DOOM_MAX, doomShow.doom + amount) });
        burst(emblemOf(DEEP), 'doom', 0.6);
      });
    };
    stormy = true;
    view.recenter();
    buzz([30, 60, 30]);

    // The wards sealed this year, one by one: a seal stamped in gold light against the storm, which then flies home.
    if (done.sealed.length > 0) await beat(1000);
    for (const id of done.sealed) {
      if (!going()) return;
      show({ ward: id });
      // The seal lands about here in its animation.
      later(550, () => {
        if (!going()) return;
        burst(middle(), 'gold', 0.9);
        buzz(30);
      });
      await beat(2600);
      if (!going()) return;
      show({ ward: null });
      fly(middle(), emblemOf(ME), 6, 'gold');
      later(750, () => {
        if (!going() || !doomShow) return;
        show({ sealed: doomShow.sealed + 1 });
        burst(emblemOf(ME), 'gold', 0.7);
      });
      await beat(1100);
    }
    if (!going()) return;
    show({ stage: 'draw' });

    // The card turns over at about this point of its animation, and the sky answers.
    later(1500, () => going() && storm?.flash());
    await beat(5200);
    if (!going()) return;

    // The omen, on the map.
    show({ stage: 'aside', caption: mythos.outcome });
    const dreamt = mythos.causes.find((c) => c.label === OMENS.dreams.title);
    const struck = mythos.omenAt.slice(0, 3);
    if (dreamt) rise(dreamt.amount, middle());
    if (struck.length === 0) {
      burst(OMEN_FALLOUT[mythos.omen] === 'purse' ? purse() : emblemOf(DEEP), 'doom', 0.9);
      await beat(2400);
    }
    for (const hex of struck) {
      view.focus(hex, 1.5);
      await beat(750);
      if (!going()) return;
      burst(view.shipPoint(hex), 'doom', 1.1);
      burst(view.shipPoint(hex), 'smoke', 0.8);
      buzz(20);
      await beat(1500);
      if (!going()) return;
    }

    // The Old One's servants, raising doom and putting out to sea.
    const causes = mythos.causes.filter((c) => c !== dreamt);
    const [stirs, ...rest] = causes;
    // The rites are shown servant by servant, below.
    if (mythos.rites.length > 0) rest.shift();
    if (stirs) {
      show({ caption: `${stirs.label}: doom +${stirs.amount}` });
      view.focus(CENTER, 1.3);
      await beat(750);
      if (!going()) return;
      burst(view.screenOf(CENTER), 'doom', 1.2);
      rise(stirs.amount, view.screenOf(CENTER));
      await beat(1500);
      if (!going()) return;
    }
    for (const servant of mythos.rites) {
      show({ caption: `A ${HORRORS[servant.horror ?? 'cultist'].name.toLowerCase()} finishes its rite, and is spent: doom +1` });
      view.focus(servant.hex, 1.6);
      await beat(800);
      if (!going()) return;
      const at = view.shipPoint(servant.hex);
      burst(at, 'doom', 1.4);
      rise(1, at);
      buzz(25);
      await beat(700);
      if (!going()) return;
      // Its rite done, the servant is used up and gone.
      show({ ghosts: doomShow?.ghosts.filter((s) => s.id !== servant.id) ?? [] });
      burst(at, 'smoke', 1.1);
      burst(at, 'splash', 0.8);
      await beat(1000);
      if (!going()) return;
    }
    for (const cause of rest) {
      show({ caption: `${cause.label}: doom +${cause.amount}` });
      rise(cause.amount, middle());
      await beat(1600);
      if (!going()) return;
    }
    const servant = HORRORS[OLD_ONES[game.deep.foe].servant];
    for (const hex of mythos.launchedAt.slice(0, 4)) {
      show({ caption: `A ${servant.name.toLowerCase()} puts out from the ${OLD_ONES[game.deep.foe].shrine.name.toLowerCase()}.` });
      view.focus(hex, 1.5);
      await beat(800);
      if (!going()) return;
      burst(view.shipPoint(hex), 'ember', 1);
      burst(view.shipPoint(hex), 'splash', 0.8);
      await beat(1200);
      if (!going()) return;
    }

    // Whatever else came of the year, such as despair, shows on the eye at last.
    show({ doom: mythos.doom, caption: `Doom stands at ${mythos.doom} of ${DOOM_MAX}.` });
    view.recenter();
    await beat(1300);
    if (going()) endDoom();
  }

  /** The storm passes and the report opens: at the end of the show, or at once when it is skipped. */
  function endDoom() {
    doomRun++;
    hurry?.();
    hurry = null;
    if (!doomShow) return;
    doomShow = null;
    stormy = false;
    view?.recenter();
  }

  /** Where an omen that touches no tile is felt: on the player's purse and hand, or on the doom eye. */
  const OMEN_FALLOUT: Partial<Record<OmenId, 'purse'>> = { moon: 'purse', whispers: 'purse' };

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
        ? cry(`The Last Dusk`, FOE_LINES[game.deep.foe].risen, 'red')
        : cry(`Year ${year}`, left <= 3 ? `${FOE_LINES[game.deep.foe].near}: doom ${game.deep.doom} of ${DOOM_MAX}` : 'Your turn: tap a ship to sail'),
    );
  });

  /**
   * Plays an action. An action the engine refuses leaves the game as it was; if it was the Deep’s, the game cannot
   * go on by itself and the player is asked what to do.
   */
  function dispatch(action: Action) {
    const before = game;
    let next: Game;
    try {
      next = applyAction(before, action);
    } catch (error) {
      console.error('The engine refused an action', action, error);
      if (action.type === 'deep' || toAct(before) === DEEP) fault = 'The Deep could not make its move.';
      else warn('That could not be done.');
      return;
    }
    if (toAct(before) === ME) checkpoints = nextCheckpoints(checkpoints, before);
    game = next;
    battle = game.battle;
    report = game.yearEnd;
    try {
      showAction(before, action);
    } catch (error) {
      console.error('Showing an action failed', action, error);
    }
    persist();
  }

  /** Writes the game down after each move; a finished game is cleared, so there is nothing to continue. */
  function persist() {
    if (!started) return;
    if (game.result) {
      clearSave();
      saved = null;
      return;
    }
    if (writeSave(game, checkpoints) || unsavedTold) return;
    unsavedTold = true;
    warn('This browser will not keep a save: the game is lost if the page closes.');
  }

  /** The news, flourishes and camera work for an action that has just been played. */
  function showAction(before: Game, action: Action) {
    const news = describeChanges(before, action);
    if (action.type === 'deep') {
      if (news) notice = news;
      warning = false;
    } else if (action.type !== 'pledge') {
      tool = null;
      picker = null;
      selected = null;
      notice = news;
      warning = false;
    }
    celebrate(before, action);
    const meeting = game.standoff?.hex ?? game.battle?.hex;
    const sailed = action.type === 'move' || (action.type === 'card' && action.shipId !== undefined);
    if (meeting && !tension) beginBattle(meeting, sailed);
  }

  /** Splashes, sparks and coins for what an action did. */
  function celebrate(before: Game, action: Action) {
    const coinsBefore = before.players[ME]!.coins;
    const gained = me.coins - coinsBefore;
    switch (action.type) {
      case 'move': {
        const ids = action.shipIds;
        const to = action.to;
        const from = before.ships.find((s) => s.id === ids[0])?.hex;
        if (from && to && !sameHex(from, to)) burst(view.shipPoint(from), 'splash', 0.5);
        if (to) later(SAIL_MS - 80, () => burst(view.shipPoint(to), from && !sameHex(from, to) ? 'splash' : 'spark', 0.8 + ids.length * 0.25));
        if (gained > 0 && to) later(SAIL_MS, () => fly(view.screenOf(to), purse(), gained));
        if (gained < 0) later(SAIL_MS, () => fly(purse(), emblemOf(DEEP), -gained));
        buzz(10);
        break;
      }
      case 'build':
        later(120, () => {
          burst(view.shipPoint(action.at), 'spark', 1.2);
          burst(view.shipPoint(action.at), 'splash', 0.6);
        });
        buzz(15);
        break;
      case 'card': {
        const at = action.at ? view.screenOf(action.at) : null;
        const card = before.players[ME]!.hand.find((c) => c.id === action.cardId)!;
        cast = { id: card.id, card };
        later(380, () => burst(at ?? middle(), 'spark', 1.3));
        if (gained > 0) later(450, () => fly(at ?? middle(), purse(), gained));
        buzz(12);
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
      cry('Battle!', tileName(tileAt(game.map, hex)!), 'red');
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
    // Wards sealed in a year the Old One took its turn were cheered during the storm.
    if (done.sealed.length > 0 && !done.mythos) later(300, () => burst(emblemOf(ME), 'gold', 0.8 + done.sealed.length * 0.2));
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
        view.focus(heart ?? game.map.tiles[0]!.hex);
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
    const by = before.players[ME]!;
    const coinsOf = (g: Game, id: PlayerId) => g.players[id]!.coins;
    switch (action.type) {
      case 'build': {
        const captains = action.captains ?? 0;
        const what = [
          fleetSize(action.ships) > 0 && fleetWords(action.ships),
          action.troops > 0 && (action.troops === 1 ? 'a troop' : `${action.troops} troops`),
          captains > 0 && (captains === 1 ? 'a captain' : `${captains} captains`),
        ].filter(Boolean).join(' and ');
        return `In port: ${what}.`;
      }
      case 'move':
        return ashoreNews(before, action.to);
      case 'card': {
        const info = CARDS[by.hand.find((c) => c.id === action.cardId)!.kind];
        const gained = coinsOf(game, ME) - coinsOf(before, ME);
        const drawn = game.players[ME]!.hand.length - (before.players[ME]!.hand.length - 1);
        const parts = [
          gained > 0 && `+${coinCount(gained)}`,
          drawn > 0 && `drew ${drawn === 1 ? 'a card' : `${drawn} cards`}`,
          info.effect?.tokens && '+1 action token',
          info.effect?.port && 'a new port',
          info.effect?.ship && 'a new ship',
          info.effect?.stun && 'horrors stunned',
          info.ally && allied(by, info.kind) && 'ally bonus',
        ].filter(Boolean);
        const ashore = action.at ? ashoreNews(before, action.at) : '';
        return `${info.name}: ${parts.join(', ') || 'played'}.${ashore ? ` ${ashore}` : ''}`;
      }
      case 'learn':
        return `You learn ${TECHS[action.techId].name}: ${TECHS[action.techId].text}`;
      case 'buy': {
        const info = CARDS[before.market.find((c): c is Card => c.id === action.cardId && !isTech(c))!.kind];
        return `You bought ${info.name}.`;
      }
      case 'deep':
        return deepNews(before);
      default:
        return '';
    }
  }

  const coinCount = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

  /** What the player's troops did where their ships came in: stormed a beach, claimed an island, or went ashore. */
  function ashoreNews(before: Game, at: Hex): string {
    const tile = tileAt(game.map, at);
    if (!tile || !ISLANDS.has(tile.terrain)) return '';
    const landing = game.standoff?.landing ?? (game.battle?.kind === 'land' ? game.battle : null);
    if (landing) return 'Your troops storm the beach!';
    const ashore = (g: Game) => {
      const garrison = garrisonAt(g, at);
      return garrison?.owner === ME ? garrison.count : 0;
    };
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

  const showSheet = () => (panel = 'faction');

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
    } else if (next.kind === 'card' && cardProblem(game, next.card.id)) {
      warn(cardProblem(game, next.card.id)!);
    } else {
      tool = next;
      if (from) selected = tileAt(game.map, from) ?? null;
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
    } else if (ships === 0 && !includesHex(sites, tile.hex)) {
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
      if (!includesHex(cardSpots, tile.hex)) return warn(`${CARDS[card.kind].name} must go on a glowing tile.`);
      if (!CARDS[card.kind].effect?.sail) return dispatch({ type: 'card', cardId: card.id, at: tile.hex });
      // A card that sails a ship: ask which, unless only one can go.
      const able = cardRoutes(game, ME, card).filter((r) => sameHex(r.to, tile.hex)).map((r) => r.shipId);
      const pick = shipId !== null && able.includes(shipId) ? shipId : able.length === 1 ? able[0]! : null;
      return sail('card', able, tile.hex, pick === null ? [] : [pick], card);
    }

    if (tool.kind === 'bombard') {
      if (!includesHex(targets, tile.hex)) return warn('Your guns must aim at a glowing island.');
      tool = null;
      return dispatch({ type: 'bombard', at: tile.hex });
    }
    const { kind } = tool;
    const to = tile.hex;
    const shipIds = reachable.filter((r) => sameHex(r.to, to)).map((r) => r.shipId);
    if (shipId !== null && shipIds.includes(shipId)) return sail(kind, shipIds, to, [shipId]);
    const build = shipId === null && kind === 'move' && includesHex(toolSites, to);

    // Ships on one tile are alike: as many as may go are chosen at first. From several tiles, the player chooses.
    const max = roomAt(game, to);
    const origins = new Set(game.ships.filter((s) => shipIds.includes(s.id)).map((s) => hexKey(s.hex)));
    const preset = build ? [] : origins.size === 1 ? shipIds.slice(0, max) : [];

    if (build && shipIds.length === 0) openBuild(to);
    else if (shipIds.length > 0) {
      picker = { kind, to, shipIds, preset, canBuild: build };
      tool = null;
    } else warn(whyNot(to));
  }

  /** Opens the build dialog for a port. */
  function openBuild(at: Hex) {
    tool = null;
    picker = null;
    building = at;
  }

  function build(ships: Fleet, troops: number, captains: number, guns: boolean, keys: readonly string[]) {
    const at = building;
    building = null;
    if (at) dispatch({ type: 'build', at, ships, troops, ...(captains > 0 ? { captains } : {}), ...(guns ? { guns } : {}), exhaust: hexesOf(keys) });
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

  /**
   * Opens the sailing dialog, where the player chooses which of these ships go and shares out the troops where they
   * start among them. It always opens, even for one ship and no troops, so nothing sails unseen.
   */
  function sail(kind: 'move' | 'card', shipIds: readonly number[], to: Hex, preset: readonly number[] = [], card?: Card) {
    tool = null;
    picker = { kind, to, shipIds, preset: shipIds.length === 1 ? shipIds : preset, canBuild: false, card };
  }

  function sailWith(kind: 'move' | 'card', shipIds: readonly number[], to: Hex, card: Card | undefined, load: readonly Load[]) {
    picker = null;
    if (kind === 'card') return dispatch({ type: 'card', cardId: card!.id, at: to, shipId: shipIds[0]!, load });
    dispatch({ type: 'move', shipIds, to, load });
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
    dispatch(cardId === null ? { type: 'card', cardId: choice.card.id } : { type: 'card', cardId: choice.card.id, pickId: cardId });
  }

  /** Why the ships in hand cannot sail to `to`. */
  function whyNot(to: Hex): string {
    if (isMyPort(to) && roomAt(game, to) > 0 && !includesHex(sites, to)) return TOO_POOR;
    if (roomAt(game, to) <= 0) return isMyPort(to) ? PORT_FULL : `Only ${me.tokens.fleet} ships fit on one tile.`;
    // How far each kind of ship the player has can go in one move, the slowest first.
    const owned = HULL_IDS.filter((id) => game.ships.some((s) => s.owner === ME && hullOf(s) === id));
    const reaches = [...new Set(owned.map((id) => reachOf(myStats, id)))].sort((a, b) => a - b);
    const tiles = (n: number) => (n === 1 ? 'one tile' : `${n} tiles`);
    if (reaches.length <= 1) return `Too far. Your ships sail ${tiles(reaches[0] ?? reachOf(myStats, 'brigantine'))} a move.`;
    const names = (reach: number) => {
      const plurals = owned.filter((id) => reachOf(myStats, id) === reach).map((id) => HULLS[id].plural.toLowerCase());
      return plurals.length === 1 ? plurals[0] : `${plurals.slice(0, -1).join(', ')} and ${plurals.at(-1)}`;
    };
    return `Too far. A fleet sails as far as its slowest ship: ${reaches.map((r) => `${tiles(r)} for ${names(r)}`).join(', ')}.`;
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
    const current = tool?.kind === 'move' && (!tool.from || sameHex(tool.from, ship.hex)) ? tool : null;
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
      warn(whyNot(tile.hex));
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

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !started || fault || panel || picker || chooser || busy || game.standoff || viewing !== null) return;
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
    checkpoints = [];
    started = true;
    persist();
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

  /** Back to the start menu. A game left unfinished stays saved until another one begins, and can be continued. */
  function startNewGame() {
    seed = randomSeed();
    started = false;
    game = newGame(seed, 'lantern');
    checkpoints = [];
    saved = loadSave();
    clearScreen();
    view?.recenter();
  }

  /** Closes everything on screen, for a game that has just been swapped for another. */
  function clearScreen() {
    chooser = null;
    selected = null;
    viewing = null;
    panel = null;
    picker = null;
    building = null;
    fault = null;
    endBattle();
    endDoom();
    report = null;
    passages = [];
    yearShown = 0;
    putDown();
  }

  /** Takes up a saved game. A year’s report that was never read is shown again; a battle is not replayed. */
  function resume(save: Save) {
    game = save.game;
    checkpoints = save.checkpoints;
    seed = game.map.seed;
    clearScreen();
    battle = null;
    report = game.yearEnd;
    started = true;
    persist();
    view?.recenter();
  }

  /** Undoes the last of the player’s turns, and whatever the Deep did after it. */
  function goBack() {
    const back = checkpoints.at(-1);
    if (!back) return;
    game = back;
    checkpoints = checkpoints.slice(0, -1);
    clearScreen();
    battle = null;
    persist();
    later(100, () => view?.recenter());
  }

  /** Puts the game in a file, for safekeeping beyond this browser or to carry to another. */
  function saveToFile() {
    const text = encodeSave({ version: SAVE_VERSION, savedAt: Date.now(), game, checkpoints });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `dusk-dominion-${FACTIONS[me.faction].name.toLowerCase().replace(/\W+/g, '-')}-year-${game.year}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadFromFile(file: File) {
    const save = decodeSave(await file.text().catch(() => null));
    if (save) resume(save);
    else warn('That file is not a game this version can play.');
  }

  let fileInput = $state.raw<HTMLInputElement>();
  function pickFile() {
    fileInput?.click();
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
<Storm bind:this={storm} active={stormy} />

<header class="top" bind:clientHeight={topH}>
  <VictoryCounter
    bind:this={counter}
    sealed={doomShow?.sealed ?? me.scored.length}
    doom={doomShow?.doom ?? game.deep.doom}
    foe={game.deep.foe}
    awake={game.deep.awake && !doomShow}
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
        {/if}
        {#if buildHere}
          <button class="chip build" title="Build ships and troops here" onclick={() => openBuild(from)}>Build…</button>
        {/if}
        {#if myShipsAt(from).length > 0 && bombardFrom(from).length > 0}
          <button
            class="chip"
            class:on={tool.kind === 'bombard'}
            aria-pressed={tool.kind === 'bombard'}
            title="Every ship of yours on or next to the island fires on the Drowned, for an action token"
            onclick={() => (tool = { kind: 'bombard', from })}
          >
            Bombard
          </button>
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
      armed={tool?.kind === 'move' && !tool.from ? 'move' : null}
      ready={myTurn}
      {hasMoves}
      onfaction={showSheet}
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
        {@html ACTION_TOKEN}
      </svg>
    {:else}
      <svg viewBox="-46 -40 92 80" width="80" height="70">{@html drawShip(me.faction)}</svg>
    {/if}
  </div>
{/if}

<Banner {shout} />

{#if doomShow}
  <DoomDraw
    omen={doomShow.omen}
    foe={game.deep.foe}
    deck={doomShow.deck}
    stage={doomShow.stage}
    ward={doomShow.ward}
    outcome={doomShow.outcome}
    caption={doomShow.caption}
    onhurry={() => hurry?.()}
    onskip={endDoom}
  />
{/if}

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
    <button onclick={showSheet}>Faction sheet</button>
    <button onclick={() => (panel = 'tech')}>Technologies</button>
    {#if checkpoints.length > 0}
      <button onclick={goBack}>Go back a turn</button>
    {/if}
    <button onclick={saveToFile}>Save to a file</button>
    <button onclick={pickFile}>Load a file</button>
    <button onclick={startNewGame}>New game</button>
  </div>
  <p class="how">Your game is saved in this browser after every move, and waits on the start menu if you leave.</p>
  <p class="how">
    Tap one of your ships, then a glowing tile, to sail. Sail troops to islands to claim them, and they go ashore by
    themselves; ships leaving an island ask whether its troops come along. Once a year each island can be
    spent for its coins, to build ships and troops in port, or for its mana, to buy cards and technologies. Play cards from your hand. Meet the wards to seal them: <span class="num">{WIN_POINTS}</span> sealed wins.
    {FOE_LINES[game.deep.foe].doom} At <span class="num">{DOOM_MAX}</span>
    {FOE_LINES[game.deep.foe].end} Tap a horror to learn what it does.
  </p>
</Dialog>

<Dialog open={panel === 'faction'} label={nameOf(me)} onclose={() => closePanel('faction')}>
  <FactionSheet
    player={me}
    shipCount={game.ships.filter((s) => s.owner === ME).length}
    troops={game.ships.filter((s) => s.owner === ME).reduce((n, s) => n + s.troops, 0) + game.garrisons.filter((g) => g.owner === ME).reduce((n, g) => n + g.count, 0)}
  />
</Dialog>

<Dialog open={panel === 'tech'} label="Technologies" onclose={() => closePanel('tech')}>
  <h2 class="tech-title">Technologies</h2>
  <p class="tech-note">
    Technologies are cards, dealt in the market among the others and bought with mana at the end of each year: five
    mana each, whatever their level. Once bought they are known for good. Each faction starts with its own level I
    technology; anyone may buy any level I. A level II technology needs a footing in its faction, one of its
    technologies or an island held that carries one of its relics, and only comes face up in the market once you have it.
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
    {#if CARDS[card.kind].effect?.recall}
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

<!-- Closing it leaves every ship and troop where they are. -->
<Dialog open={picker !== null} label="Set sail" onclose={() => (picker = null)}>
  {#if picker}
    {@const choice = picker}
    <SailDialog
      faction={me.faction}
      ships={game.ships.filter((s) => choice.shipIds.includes(s.id))}
      to={choice.to}
      placeName={(hex) => tileName(tileAt(game.map, hex)!)}
      max={choice.kind === 'move' ? roomAt(game, choice.to) : 1}
      preset={choice.preset}
      canBuild={choice.canBuild}
      hold={(ship) => holdOfShip(game, ship)}
      musters={(ids) => musters(game, ids)}
      problem={(ids, load) => loadProblem(game, ids, load)}
      onsail={(shipIds, load) => sailWith(choice.kind, shipIds, choice.to, choice.card, load)}
      onbuild={() => openBuild(choice.to)}
    />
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
      place={tileName(tileAt(game.map, hex)!)}
      rival={foeName(hex, landing !== null)}
      mine={count(ME)}
      theirs={sides.filter((id) => id !== ME).reduce((n, id) => n + count(id), 0)}
      ashore={landing !== null}
      onpledge={(cardId) => dispatch({ type: 'pledge', cardId })}
    />
  {/if}
</Dialog>

<Dialog open={reportOpen} label="The end of the year" onclose={closeReport}>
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
      place={tileName(tileAt(game.map, at)!).toLowerCase()}
      maxShips={Math.max(0, roomAt(game, at))}
      hulls={hullOffer}
      troopRoom={(ships) => troopRoom(game, at, ships)}
      costOf={(ships, troops, captains, guns) => buildCost(me, ships, troops, captains, guns)}
      battery={myStats.batteries ? { cost: BATTERY.cost, built: batteryAt(game, at) !== undefined } : null}
      captainsLeft={captainsLeft(game, ME)}
      captainCost={CAPTAIN_COST}
      perCoin={myStats.recruit}
      purse={me.coins}
      islands={myIsles}
      suggest={(cost) => suggest(cost, 'coin')}
      problem={(ships, troops, captains, guns, keys) =>
        buildProblem(game, at, ships, troops, captains, guns) ??
        paymentProblem(game, ME, hexesOf(keys), buildCost(me, ships, troops, captains, guns), 'coin')}
      onbuild={build}
    />
  {/if}
</Dialog>

<!-- Closing the market means being done with it. -->
<Dialog open={shopping} label="The market" onclose={() => shopping && dispatch({ type: 'done' })}>
  <Market
    wares={game.market}
    mana={me.mana}
    islands={myIsles}
    price={(kind) => priceOf(me, kind)}
    techPrice={(id) => techCost(me, id)}
    suggest={(cost) => suggest(cost, 'mana')}
    problem={(cost, keys) => paymentProblem(game, ME, hexesOf(keys), cost, 'mana')}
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
      court={fight.kind === 'land' && terrainAt(game.map, fight.hex) === 'atlantis'}
      ondone={endBattle}
    />
  {/if}
</Dialog>
</div>

{#if over}
  <EndPage {game} me={ME} onplayagain={startNewGame} />
{/if}

<Dialog open={fault !== null} label="Something went wrong" onclose={() => (fault = null)}>
  <h2 class="tech-title">The tide stalls</h2>
  <p class="how">{fault} Your game was saved just before. Try again, or go back to the start of your last turn.</p>
  <div class="menu-items">
    <button onclick={() => (fault = null)}>Try again</button>
    {#if checkpoints.length > 0}
      <button onclick={goBack}>Go back a turn</button>
    {/if}
    <button onclick={saveToFile}>Save to a file</button>
    <button onclick={startNewGame}>New game</button>
  </div>
</Dialog>

{#if !started}
  <StartMenu onstart={begin} {saved} oncontinue={resume} onload={pickFile} />
{/if}

<input
  class="file"
  type="file"
  accept="application/json,.json"
  bind:this={fileInput}
  onchange={(e) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (file) loadFromFile(file);
  }}
/>

<!-- Above everything but dialogs, which the browser always puts on top. -->
<canvas class="fx" bind:this={fxCanvas} aria-hidden="true"></canvas>

<style>
  .file {
    display: none;
  }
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
