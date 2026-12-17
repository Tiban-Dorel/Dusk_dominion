<script lang="ts">
  import { HIT_ABOVE, type Battle } from '../engine/battle';
  import { CARDS } from '../engine/cards';
  import { FACTIONS } from '../engine/factions';
  import type { Player, PlayerId } from '../engine/game';
  import { drawDie } from '../render/dice';
  import { FACTION_ART } from '../render/factions';

  interface Props {
    battle: Battle;
    players: readonly Player[];
    me: PlayerId;
    ondone: () => void;
  }
  let { battle, players, me, ondone }: Props = $props();

  const THROW_TIME = 1300;

  let shown = $state(0);
  const current = $derived(battle.throws[shown]!);
  const last = $derived(shown === battle.throws.length - 1);
  /** The outcome waits for the final dice to land. */
  let settled = $state(false);

  $effect(() => {
    const timer = last
      ? setTimeout(() => (settled = true), THROW_TIME / 2)
      : setTimeout(() => shown++, THROW_TIME);
    return () => clearTimeout(timer);
  });

  const sides = $derived(
    players
      .filter((p) => battle.combatants.some((s) => s.owner === p.id))
      .sort((a, b) => Number(b.id === me) - Number(a.id === me)),
  );
  const sunk = $derived(new Set(battle.throws.flatMap((t) => t.sunk)));
  const left = (player: PlayerId) => battle.combatants.filter((s) => s.owner === player && !sunk.has(s.id)).length;

  const outcome = $derived.by(() => {
    const rival = sides.find((p) => p.id !== me)!;
    const name = FACTIONS[rival.faction].name;
    if (left(me) > 0) return `You win! ${name} is sunk here.`;
    if (left(rival.id) > 0) return `${name} wins the battle.`;
    return 'Both sides go down together.';
  });

  function skip() {
    shown = battle.throws.length - 1;
    settled = true;
  }
</script>

<h2>Battle!</h2>
<p>Each ship rolls a die. <span class="num">{HIT_ABOVE + 1}</span> or more sinks an enemy.</p>

<div class="sides">
  {#each sides as player (player.id)}
    <section>
      <svg class="emblem" viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[player.faction].emblem}</svg>
      <h3>{FACTIONS[player.faction].name}</h3>
      {#if battle.cards[player.id]}
        {@const card = CARDS[battle.cards[player.id]!]}
        <p class="card" title={card.text}>{card.name}</p>
      {/if}
      {#key shown}
        <div class="dice">
          {#each current.rolls.filter((r) => r.owner === player.id) as roll, i (i)}
            <div class="die" class:hit={roll.hit && !roll.blocked} class:extra={roll.shipId === null}>
              <svg viewBox="0 0 48 48" role="img" aria-label="{roll.value}{roll.blocked ? ', a hit, blocked by a Safe Conduct' : roll.hit ? ', a hit' : ''}{roll.shipId === null ? ', the extra die' : ''}">
                {@html drawDie(player.faction, roll.value, roll.hit && !roll.blocked)}
              </svg>
              {#if roll.blocked}
                <svg class="shield" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.5 2 7 2.6 9.5 2.2C21.5 14 18 19.5 12 22 6 19.5 2.5 14 2.5 4.2 5 4.6 8.5 4 12 2Z" /></svg>
              {/if}
            </div>
          {/each}
        </div>
      {/key}
    </section>
  {/each}
</div>

<p class="outcome" aria-live="polite">
  {#if settled}{outcome}{:else}Throw <span class="num">{shown + 1}</span>{/if}
</p>

<button onclick={settled ? ondone : skip}>{settled ? 'Continue' : 'Skip'}</button>

<style>
  h2,
  h3,
  p {
    margin: 0;
    font-weight: 400;
    text-align: center;
    text-wrap: balance;
  }
  h2 {
    font-size: 2rem;
  }
  p {
    margin-top: 6px;
    font-size: 1.1rem;
  }
  .sides {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 20px;
  }
  section {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 8px;
  }
  h3 {
    font-size: 1.15rem;
  }
  .emblem {
    width: 52px;
  }
  .dice {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    min-height: 76px;
    margin-top: 6px;
  }
  .card {
    margin: 0;
    padding: 2px 10px 3px;
    border-radius: 10px;
    background: #ffc48a26;
    color: var(--sun);
    font-size: 0.95rem;
  }
  .die {
    position: relative;
    width: 74px;
    animation: tumble 0.55s cubic-bezier(0.2, 0.7, 0.3, 1.2) backwards;
  }
  .die:nth-child(2) {
    animation-delay: 0.06s;
  }
  .die:nth-child(3) {
    animation-delay: 0.12s;
  }
  .die svg {
    display: block;
    width: 100%;
  }
  .die.hit {
    filter: drop-shadow(0 0 9px #ffd27aa0);
  }
  .die.extra {
    width: 60px;
    align-self: center;
  }
  .shield {
    position: absolute;
    right: -4px;
    bottom: -4px;
    width: 36px;
    fill: #8fb8ff;
    stroke: var(--night);
    stroke-width: 1.6;
    stroke-linejoin: round;
  }
  @keyframes tumble {
    from {
      transform: translateY(-46px) rotate(-300deg) scale(0.6);
      opacity: 0;
    }
  }
  .outcome {
    min-height: 1.4em;
    margin: 16px 0;
    font-size: 1.3rem;
    color: var(--sun);
  }
  button {
    width: 100%;
    padding: 12px;
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.25rem;
    cursor: pointer;
  }
  button:hover {
    border-color: var(--sun);
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .die {
      animation: none;
    }
  }
</style>
