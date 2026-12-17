<script lang="ts">
  import type { Faction, Tokens } from '../engine/factions';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, COIN_ICON, FACTION_TOKEN, FLEET_ICON, STRATEGY_ICON } from '../render/icons';

  interface Props {
    faction: Faction;
    tokens: Tokens;
    coins: number;
    /** The token picked up, if any. */
    armed: 'move' | 'faction' | null;
    factionActionUsed: boolean;
    /** False while a rival is playing. */
    ready: boolean;
    onfaction: () => void;
    ontokendown: (token: 'move' | 'faction', e: PointerEvent) => void;
    ontokenclick: (token: 'move' | 'faction', e: MouseEvent) => void;
  }
  let { faction, tokens, coins, armed, factionActionUsed, ready, onfaction, ontokendown, ontokenclick }: Props = $props();

  let tokenButton: HTMLButtonElement;
  export const focusToken = () => tokenButton.focus();
</script>

<aside class="rail">
  <button class="faction" onclick={onfaction} aria-label="Faction sheet: {faction.name}">
    <svg viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[faction.id].emblem}</svg>
  </button>

  <button
    class="pool action"
    class:armed={armed === 'move'}
    class:empty={tokens.action === 0}
    class:waiting={!ready}
    bind:this={tokenButton}
    aria-pressed={armed === 'move'}
    aria-label="Action tokens: {tokens.action}"
    onpointerdown={(e) => ontokendown('move', e)}
    onclick={(e) => ontokenclick('move', e)}
  >
    <svg viewBox="0 0 48 48" aria-hidden="true">{@html ACTION_TOKEN}</svg>
    <span class="count num">{tokens.action}</span>
    <span class="label">Action</span>
  </button>

  {#if faction.action}
    <button
      class="pool action"
      class:armed={armed === 'faction'}
      class:empty={tokens.action === 0 || factionActionUsed}
      class:waiting={!ready}
      aria-pressed={armed === 'faction'}
      aria-label="{faction.action.name}: {factionActionUsed ? 'used this year' : faction.action.text}"
      title={faction.action.text}
      onpointerdown={(e) => ontokendown('faction', e)}
      onclick={(e) => ontokenclick('faction', e)}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html FACTION_TOKEN}</svg>
      <span class="label name">{factionActionUsed ? 'Used' : faction.action.name}</span>
    </button>
  {/if}

  <div class="stats">
    <div class="pool coins" aria-label="Coins: {coins}">
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
      {#key coins}<span class="count num">{coins}</span>{/key}
      <span class="label">Coins</span>
    </div>

    <div class="pool">
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html FLEET_ICON}</svg>
      <span class="count num">{tokens.fleet}</span>
      <span class="label">Fleet</span>
    </div>

    <div class="pool">
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html STRATEGY_ICON}</svg>
      <span class="count num">{tokens.strategy}</span>
      <span class="label">Strategy</span>
    </div>
  </div>
</aside>

<style>
  .rail {
    position: absolute;
    left: max(8px, env(safe-area-inset-left));
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    justify-items: center;
    gap: 12px;
    width: 66px;
    padding: 8px 0 10px;
    border-radius: 32px;
    background: var(--panel);
    color: var(--foam);
  }
  button {
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .faction {
    width: 48px;
    height: 48px;
    border-radius: 50%;
  }
  .faction:hover {
    filter: brightness(1.2);
  }
  .pool {
    position: relative;
    display: grid;
    justify-items: center;
    width: 62px;
    line-height: 1;
  }
  .pool svg {
    width: 32px;
    height: 32px;
  }
  .stats {
    display: grid;
    gap: 12px;
  }
  .coins .count {
    color: #ffd77a;
    animation: chink 0.7s ease-out;
  }
  @keyframes chink {
    30% {
      transform: scale(1.6);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .coins .count {
      animation: none;
    }
  }
  .label.name {
    margin-top: 6px;
  }
  .count {
    margin-top: 6px;
    font-size: 1.35rem;
  }
  .label {
    font-size: 0.875rem;
    opacity: 0.85;
  }
  .action {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: grab;
  }
  .action svg {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    transition: transform 0.15s;
  }
  .action:hover svg {
    transform: scale(1.06);
  }
  .action.armed svg {
    box-shadow: 0 0 0 3px var(--night), 0 0 0 5px var(--foam);
  }
  .action.empty svg {
    filter: saturate(0.15) brightness(0.6);
  }
  .action.waiting svg {
    opacity: 0.55;
  }
  button:focus-visible {
    outline: 2px solid var(--foam);
    outline-offset: 3px;
    border-radius: 24px;
  }
  svg {
    display: block;
  }
  @media (max-height: 420px) {
    .rail {
      gap: 7px;
      padding: 6px 0 8px;
    }
    .stats {
      grid-template-columns: 1fr 1fr;
      gap: 0;
    }
    .stats .pool {
      width: 31px;
    }
    .stats svg {
      width: 24px;
      height: 24px;
    }
    .stats .label {
      position: absolute;
      opacity: 0;
    }
  }
</style>
