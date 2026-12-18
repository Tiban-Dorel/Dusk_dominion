<script lang="ts">
  import { CARDS, FACTION_CARD } from '../engine/cards';
  import { FACTION_IDS, FACTIONS, type FactionId } from '../engine/factions';
  import { DOOM_MAX, SLEEPER_STORY } from '../engine/deep';
  import { WIN_POINTS } from '../engine/game';
  import { FACTION_ART } from '../render/factions';

  interface Props {
    onstart: (faction: FactionId) => void;
  }
  let { onstart }: Props = $props();

  let chosen = $state<FactionId>('lantern');
  const faction = $derived(FACTIONS[chosen]);
  const starter = $derived(CARDS[FACTION_CARD[chosen]]);
</script>

<main>
  <h1>Dusk Dominion</h1>
  <p class="lead">{SLEEPER_STORY.text}</p>
  <p class="lead">
    Seal <span class="num">{WIN_POINTS}</span> wards before doom reaches <span class="num">{DOOM_MAX}</span>. Hunt the
    Choir's ships, burn their shrines, and keep them from singing at the temples. If Ommoth wakes, you have one year to
    sink it. Choose who answers the call.
  </p>

  <div class="choices" role="radiogroup" aria-label="Choose your faction">
    {#each FACTION_IDS as id (id)}
      <button
        class="choice"
        class:on={chosen === id}
        role="radio"
        aria-checked={chosen === id}
        onclick={() => (chosen = id)}
        ondblclick={() => onstart(id)}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[id].emblem}</svg>
        <span>{FACTIONS[id].name}</span>
      </button>
    {/each}
  </div>

  <section aria-live="polite">
    <h2>{faction.name}</h2>
    <p class="motto">{faction.motto}</p>
    <p>{faction.story}</p>
    <p><b>{faction.action.name}.</b> {faction.action.text}</p>
    <p><b>{starter.name}.</b> {starter.text}</p>
  </section>

  <button class="start" onclick={() => onstart(chosen)}>Set sail</button>
</main>

<style>
  main {
    position: fixed;
    inset: 0;
    z-index: 5;
    overflow: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: max(24px, env(safe-area-inset-top)) 16px 32px;
    background: radial-gradient(ellipse at 50% 120%, #a84f72 0%, #4b3366 40%, #13224a 75%, #0d1226 100%);
    color: #f7e6d3;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-weight: 400;
    font-size: clamp(2.2rem, 8vw, 3.4rem);
    color: #ffc48a;
    text-shadow: 0 0 24px #ffc48a60;
  }
  .lead {
    max-width: 36rem;
    margin: 0;
    opacity: 0.9;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    width: min(100%, 40rem);
  }
  @media (max-width: 520px) {
    .choices {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .choice {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 10px 6px;
    border-radius: 12px;
    border: 2px solid #f7e6d330;
    background: #0d122680;
    color: inherit;
    font: inherit;
    cursor: pointer;
    transition:
      border-color 0.2s,
      transform 0.2s;
  }
  .choice svg {
    width: 64px;
    height: 64px;
  }
  .choice span {
    font-size: 0.95rem;
    line-height: 1.15;
  }
  .choice.on {
    border-color: #ffc48a;
    background: #4b336699;
    transform: translateY(-3px);
    box-shadow: 0 0 18px #ffc48a50;
  }
  section {
    max-width: 36rem;
    text-align: left;
  }
  section p {
    margin: 0 0 8px;
    line-height: 1.35;
  }
  h2 {
    margin: 0;
    font-weight: 400;
    font-size: 1.6rem;
  }
  .motto {
    font-style: italic;
    color: #ffc48a;
  }
  .start {
    font: inherit;
    font-size: 1.4rem;
    padding: 10px 36px;
    border-radius: 999px;
    border: 2px solid #ffc48a;
    background: #97284e;
    color: #f7e6d3;
    cursor: pointer;
    box-shadow: 0 0 22px #ffc48a50;
  }
  @media (prefers-reduced-motion: reduce) {
    .choice {
      transition: none;
    }
  }
</style>
