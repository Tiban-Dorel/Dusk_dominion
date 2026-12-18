<script lang="ts">
  import type { Faction, Tokens } from '../engine/factions';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, COIN_ICON, FACTION_TOKEN, LORE_ICON } from '../render/icons';

  interface Props {
    faction: Faction;
    tokens: Tokens;
    coins: number;
    /** Lore for technologies; shown once there is some. */
    lore: number;
    year: number;
    /** The token picked up, if any. */
    armed: 'move' | 'faction' | null;
    factionActionUsed: boolean;
    /** False while a rival is playing. */
    ready: boolean;
    /** True while the player still has something worth doing this year, so passing asks twice. */
    hasMoves: boolean;
    onfaction: () => void;
    ontokendown: (token: 'move' | 'faction', e: PointerEvent) => void;
    ontokenclick: (token: 'move' | 'faction', e: MouseEvent) => void;
    onpass: () => void;
    /** True when the lore in hand is enough to study something now. */
    canStudy?: boolean;
    /** Opens the technologies. */
    onlore?: () => void;
  }
  let {
    faction, tokens, coins, lore, year, armed, factionActionUsed, ready, hasMoves, onfaction, ontokendown, ontokenclick, onpass,
    canStudy = false, onlore,
  }: Props = $props();

  let tokenButton: HTMLButtonElement;
  let coinIcon: HTMLElement;
  export const focusToken = () => tokenButton.focus();
  /** The purse, for coins to fly into. */
  export const purse = () => coinIcon;

  /** Passing by mistake loses the rest of the year, so with moves left it takes a second tap. */
  let confirming = $state(false);
  $effect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => (confirming = false), 3200);
    return () => clearTimeout(timer);
  });
  $effect(() => {
    if (!ready) confirming = false;
  });

  function pass() {
    if (hasMoves && !confirming) {
      confirming = true;
      return;
    }
    confirming = false;
    onpass();
  }

  const abilityOff = $derived(tokens.action === 0 || factionActionUsed);
</script>

<nav class="dock" class:ready aria-label="Your fleet">
  <button class="emblem" onclick={onfaction} aria-label="Faction sheet: {faction.name}" title="Faction sheet">
    <svg viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[faction.id].emblem}</svg>
  </button>

  <button
    class="token"
    class:armed={armed === 'move'}
    class:empty={tokens.action === 0}
    class:waiting={!ready}
    bind:this={tokenButton}
    aria-pressed={armed === 'move'}
    aria-label="Action tokens: {tokens.action}. Pick one up to sail or build."
    title="Sail a ship one tile, or build one in port"
    onpointerdown={(e) => ontokendown('move', e)}
    onclick={(e) => ontokenclick('move', e)}
  >
    <span class="disc">
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html ACTION_TOKEN}</svg>
      {#key tokens.action}<b class="badge num">{tokens.action}</b>{/key}
    </span>
    <span class="label">Actions</span>
  </button>

  {#if faction.action}
    <button
      class="token"
      class:armed={armed === 'faction'}
      class:empty={abilityOff}
      class:waiting={!ready}
      aria-pressed={armed === 'faction'}
      aria-label="{faction.action.name}: {factionActionUsed ? 'used this year' : faction.action.text}"
      title={faction.action.text}
      onpointerdown={(e) => ontokendown('faction', e)}
      onclick={(e) => ontokenclick('faction', e)}
    >
      <span class="disc">
        <svg viewBox="0 0 48 48" aria-hidden="true">{@html FACTION_TOKEN}</svg>
        {#if factionActionUsed}<b class="badge used" aria-hidden="true">✓</b>{/if}
      </span>
      <span class="label">{factionActionUsed ? 'Used' : faction.action.name}</span>
    </button>
  {/if}

  <div class="purse" aria-label="Coins: {coins}" role="status">
    <span class="disc" bind:this={coinIcon}>
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
    </span>
    {#key coins}<span class="coins num">{coins}</span>{/key}
  </div>

  {#if lore > 0}
    <button
      class="purse lore-button"
      class:ready={canStudy}
      aria-label="Lore: {lore}.{canStudy ? ' Enough to study a technology.' : ''} Show technologies."
      title={canStudy ? 'Enough lore to study: tap to open the technologies' : 'Lore, spent on technologies'}
      onclick={onlore}
    >
      <span class="disc">
        <svg viewBox="0 0 48 48" aria-hidden="true">{@html LORE_ICON}</svg>
      </span>
      {#key lore}<span class="coins lore num">{lore}</span>{/key}
    </button>
  {/if}

  <button
    class="pass"
    class:confirming
    class:nudge={ready && !hasMoves}
    disabled={!ready}
    onclick={pass}
    aria-label={confirming ? 'Tap again to pass for the rest of the year' : `Pass: done for year ${year}`}
  >
    {#if confirming}
      <span class="small">Tap again</span>
      <span class="big">to pass</span>
    {:else}
      <span class="small">Year <span class="num">{year}</span></span>
      <span class="big">Pass</span>
    {/if}
  </button>
</nav>

<style>
  .dock {
    display: flex;
    align-items: center;
    gap: 6px;
    box-sizing: border-box;
    width: 100%;
    padding: 8px 10px;
    padding-bottom: max(8px, env(safe-area-inset-bottom));
    border-top: 1px solid #ffc48a40;
    background: linear-gradient(#1a2248, #10162f);
    color: var(--foam);
    box-shadow: 0 -6px 18px #0d122680;
  }
  /* A soft glow when it is the player's move, so nobody waits on themselves. */
  .dock.ready {
    animation: wake 0.6s ease-out;
  }
  @keyframes wake {
    from {
      box-shadow: 0 -6px 30px #ffc48a70;
    }
  }
  button {
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  svg {
    display: block;
  }
  .emblem {
    flex: none;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    transition: transform 0.15s;
  }
  .emblem:active {
    transform: scale(0.92);
  }
  .token {
    flex: none;
    display: grid;
    justify-items: center;
    gap: 2px;
    min-width: 58px;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: grab;
  }
  .disc {
    position: relative;
    display: block;
    width: 44px;
    height: 44px;
  }
  .disc svg {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    transition:
      transform 0.18s cubic-bezier(0.3, 1.6, 0.5, 1),
      filter 0.2s,
      opacity 0.2s;
  }
  .token:hover .disc svg {
    transform: scale(1.07);
  }
  .token:active .disc svg {
    transform: scale(0.92);
  }
  .token.armed .disc svg {
    transform: translateY(-4px) scale(1.1);
    box-shadow:
      0 0 0 3px var(--night),
      0 0 0 5px var(--sun),
      0 6px 14px #ffc48a66;
  }
  .token.empty .disc svg {
    filter: saturate(0.15) brightness(0.6);
  }
  .token.waiting .disc svg {
    opacity: 0.55;
  }
  .badge {
    position: absolute;
    right: -6px;
    top: -4px;
    display: grid;
    place-items: center;
    min-width: 22px;
    height: 22px;
    padding: 0 4px;
    box-sizing: border-box;
    border-radius: 11px;
    background: var(--sun);
    color: #3a1f3a;
    font-size: 0.95rem;
    font-weight: 400;
    line-height: 1;
    box-shadow: 0 0 0 2px var(--night);
    animation: bump 0.4s cubic-bezier(0.3, 1.8, 0.5, 1);
  }
  .badge.used {
    background: #8a93b8;
    animation: none;
  }
  .empty .badge {
    background: #5a6188;
    color: var(--foam);
  }
  .label {
    max-width: 76px;
    overflow: hidden;
    font-size: 0.82rem;
    line-height: 1.1;
    white-space: nowrap;
    text-overflow: ellipsis;
    opacity: 0.85;
  }
  .purse {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: 4px;
    font-size: 1.5rem;
  }
  .purse .disc {
    width: 34px;
    height: 34px;
  }
  .coins.lore {
    color: #d9b8f0;
  }
  .lore-button {
    padding: 2px 8px 2px 4px;
    border: 1px solid transparent;
    border-radius: 20px;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .lore-button:hover,
  .lore-button:focus-visible {
    border-color: #d9b8f0;
    outline: none;
  }
  .lore-button.ready {
    border-color: #d9b8f0;
    animation: beckon 1.6s ease-in-out infinite;
  }
  @keyframes beckon {
    50% {
      box-shadow: 0 0 14px #c79be0aa;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lore-button.ready {
      animation: none;
    }
  }
  .coins {
    color: #ffd77a;
    animation: bump 0.6s cubic-bezier(0.3, 1.8, 0.5, 1);
  }
  @keyframes bump {
    from {
      transform: scale(1.7);
    }
  }
  .pass {
    flex: none;
    display: grid;
    justify-items: center;
    min-width: 86px;
    margin-left: auto;
    padding: 6px 14px 8px;
    border: 1px solid #ffc48a66;
    border-radius: 14px;
    background: #26305c;
    line-height: 1.05;
    transition:
      background 0.2s,
      border-color 0.2s,
      transform 0.12s;
  }
  .pass:active:enabled {
    transform: scale(0.95);
  }
  .pass .small {
    font-size: 0.85rem;
    opacity: 0.85;
  }
  .pass .big {
    font-size: 1.3rem;
  }
  .pass:hover:enabled {
    border-color: var(--sun);
  }
  .pass:disabled {
    color: #f7e6d380;
    border-color: #ffc48a26;
    background: #1a2044;
    cursor: default;
  }
  .pass.confirming {
    border-color: #ff6b5e;
    background: #5a2440;
  }
  /* Nothing left to do: the button asks to be pressed. */
  .pass.nudge {
    border-color: var(--sun);
    background: var(--sun);
    color: #3a1f3a;
    animation: nudge 1.6s ease-in-out infinite;
  }
  @keyframes nudge {
    50% {
      box-shadow: 0 0 0 6px #ffc48a33;
    }
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 3px;
    border-radius: 14px;
  }

  /* Big screens: the same tray, its contents gathered in the middle. */
  @media (min-width: 900px) and (min-height: 600px) {
    .dock {
      justify-content: center;
      gap: 18px;
      padding: 10px 24px;
    }
    .disc {
      width: 50px;
      height: 50px;
    }
    .emblem {
      width: 52px;
      height: 52px;
    }
    .pass {
      margin-left: 28px;
      min-width: 104px;
    }
  }

  /* Phones on their side: a column down the left edge, where the map has room to spare. */
  @media (max-height: 500px) and (orientation: landscape) {
    .dock {
      flex-direction: column;
      gap: 6px;
      width: auto;
      height: 100%;
      padding: 8px 6px;
      padding-left: max(6px, env(safe-area-inset-left));
      border-top: 0;
      border-right: 1px solid #ffc48a40;
      box-shadow: 6px 0 18px #0d122680;
    }
    .emblem {
      width: 40px;
      height: 40px;
    }
    .disc {
      width: 40px;
      height: 40px;
    }
    .purse {
      margin: 0;
      font-size: 1.3rem;
    }
    .purse .disc {
      width: 28px;
      height: 28px;
    }
    .label {
      font-size: 0.75rem;
    }
    .pass {
      margin: auto 0 0;
      min-width: 0;
      width: 64px;
      padding: 6px 4px 7px;
    }
    .pass .big {
      font-size: 1.15rem;
    }
  }
  /* Very narrow phones drop the ability's name, which the faction sheet also gives. */
  @media (max-width: 359px) {
    .label {
      max-width: 56px;
    }
    .pass {
      min-width: 70px;
      padding: 6px 8px 8px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dock.ready,
    .badge,
    .coins,
    .pass.nudge {
      animation: none;
    }
  }
</style>
