<script lang="ts">
  import { FACTIONS } from '../engine/factions';
  import type { Player, PlayerId, YearEnd } from '../engine/game';
  import { OBJECTIVES } from '../engine/objectives';
  import { FACTION_ART } from '../render/factions';
  import { COIN_ICON, CROWN } from '../render/icons';

  interface Props {
    report: YearEnd;
    players: readonly Player[];
    me: PlayerId;
    /** True when a player reached the winning score this year. */
    final: boolean;
    /** The stained-glass picture of the tile where the year's tale took place. */
    tileArt: string | null;
    ondone: () => void;
  }
  let { report, players, me, final, tileArt, ondone }: Props = $props();

  const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
  const ordered = $derived([...players].sort((a, b) => Number(b.id === me) - Number(a.id === me)));
</script>

<h2>The end of year <span class="num">{report.year}</span></h2>
<p>Islands pay their dues, and each side scores one objective it has met.</p>

<ul>
  {#each ordered as player (player.id)}
    {@const income = report.income[player.id]!}
    {@const scored = report.scored[player.id]}
    <li>
      <svg class="emblem" viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[player.faction].emblem}</svg>
      <div>
        <h3>{player.id === me ? 'You' : FACTIONS[player.faction].name}</h3>
        <p class="line">
          <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
          {#if income > 0}
            <span><span class="num">+{income}</span> {income === 1 ? 'coin' : 'coins'} from islands</span>
          {:else}
            <span class="dim">No islands held</span>
          {/if}
        </p>
        <p class="line">
          <svg viewBox="0 0 48 48" aria-hidden="true">{@html CROWN}</svg>
          {#if scored}
            <span class="gold">Scored {OBJECTIVES[scored].name}</span>
          {:else}
            <span class="dim">No objective scored</span>
          {/if}
        </p>
        <p class="sr-only">{coins(player.coins)} in the chest.</p>
      </div>
    </li>
  {/each}
</ul>

{#if report.event}
  {@const event = report.event}
  <section class="tale" class:curse={!event.blessed}>
    {#if tileArt}
      <svg viewBox="-100 -90 200 180" aria-hidden="true">{@html tileArt}</svg>
    {/if}
    <div>
      <p class="kind">{event.blessed ? 'A blessing' : 'A curse'}</p>
      <h3>{event.title}</h3>
      <p>{event.text}</p>
      <p class="outcome">{event.outcome}</p>
    </div>
  </section>
{/if}

{#if report.revealed}
  <section>
    <h3>A new objective</h3>
    <p><b>{OBJECTIVES[report.revealed].name}.</b> {OBJECTIVES[report.revealed].text}</p>
  </section>
{/if}
{#if !final}
  <p>Unplayed cards are discarded. Next comes the market, then five fresh cards and full action tokens.</p>
{/if}

<button class="go" onclick={ondone}>
  {#if final}See how it ends{:else}On to year <span class="num">{report.year + 1}</span>{/if}
</button>

<style>
  h2,
  h3,
  p {
    margin: 0;
    font-weight: 400;
  }
  h2 {
    padding-right: 34px;
    font-size: 1.7rem;
  }
  p {
    margin-top: 8px;
    font-size: 1.1rem;
    line-height: 1.4;
  }
  ul {
    display: grid;
    gap: 10px;
    margin: 18px 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
  }
  .emblem {
    flex: none;
    width: 46px;
  }
  h3 {
    font-size: 1.25rem;
    color: var(--sun);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
  }
  .line svg {
    flex: none;
    width: 22px;
  }
  .gold {
    color: var(--sun);
  }
  .dim {
    opacity: 0.7;
  }
  b {
    font-weight: 400;
    color: var(--sun);
  }
  .tale {
    display: flex;
    gap: 14px;
    align-items: flex-start;
    margin-bottom: 14px;
    background: #8fb8ff1f;
    border: 1px solid #8fb8ff55;
  }
  .tale.curse {
    background: #97284e33;
    border-color: #ff6b5e55;
  }
  .tale svg {
    flex: none;
    width: 92px;
  }
  .tale p {
    margin-top: 4px;
  }
  .kind {
    font-size: 0.95rem;
    opacity: 0.8;
  }
  .outcome {
    color: var(--sun);
  }
  @media (max-width: 420px) {
    .tale {
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
  }
  section {
    padding: 12px 14px;
    border-radius: 12px;
    background: #ffc48a1a;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .go {
    width: 100%;
    margin-top: 18px;
    padding: 12px;
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.25rem;
    cursor: pointer;
  }
  .go:hover {
    border-color: var(--sun);
  }
  .go:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
</style>
