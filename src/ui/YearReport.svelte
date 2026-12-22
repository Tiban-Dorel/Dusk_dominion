<script lang="ts">
  import { DOOM_MAX, HORRORS, OLD_ONES, OMENS, dreadsOf, type OldOneId } from '../engine/deep';
  import type { YearEnd } from '../engine/game';
  import { OBJECTIVES } from '../engine/objectives';
  import { BROKEN_WARD_ICON, doomEye, WARD_ICON } from '../render/deep';
  import { COIN_ICON, MANA_ICON } from '../render/icons';

  interface Props {
    report: YearEnd;
    /** True when the game ended this year. */
    final: boolean;
    /** The stained-glass picture of the tile where the year's tale took place. */
    tileArt: string | null;
    ondone: () => void;
    foe?: OldOneId;
  }
  let { report, final, tileArt, ondone, foe = 'ommoth' }: Props = $props();
  const old = $derived(OLD_ONES[foe]);
  const servant = $derived(HORRORS[old.servant]);

  const mythos = $derived(report.mythos);
</script>

<h2>The end of year <span class="num">{report.year}</span></h2>
<p>
  Every ward you meet is sealed, and coins left over are traded for mana, two for one. Islands spent this year are ready
  again once the market closes.
</p>

<!-- In a year the Old One took its turn, the wards sealed were shown during the storm. -->
{#if !mythos || report.broken.length > 0}
  <ul>
    {#if !mythos}
      {#each report.sealed as id (id)}
        <li class="sealed">
          <svg viewBox="0 0 48 48" aria-hidden="true">{@html WARD_ICON}</svg>
          <span>Sealed <b>{OBJECTIVES[id].name}</b></span>
        </li>
      {:else}
        <li>
          <svg viewBox="0 0 48 48" aria-hidden="true">{@html WARD_ICON}</svg>
          <span class="dim">No ward sealed</span>
        </li>
      {/each}
    {/if}
    {#each report.broken as id (id)}
      <li class="broken">
        <svg viewBox="0 0 48 48" aria-hidden="true">{@html BROKEN_WARD_ICON}</svg>
        <span><b>{OBJECTIVES[id].name}</b> ran out of time and broke</span>
      </li>
    {/each}
  </ul>
{/if}

{#if mythos}
  {@const omen = OMENS[mythos.omen]}
  <section class="mythos" class:awoke={mythos.awoke}>
    <div class="head">
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html doomEye(mythos.doom / DOOM_MAX)}</svg>
      <div>
        <p class="kind">{old.name.split(',')[0]} stirs</p>
        <h3>Doom <span class="num">{mythos.doomBefore}</span> → <span class="num">{mythos.doom}</span> <small>of {DOOM_MAX}</small></h3>
      </div>
    </div>
    <ul class="causes">
      {#each mythos.causes as cause (cause.label)}
        <li><span>{cause.label}</span><span class="num">{cause.amount > 0 ? '+' : ''}{cause.amount}</span></li>
      {/each}
    </ul>
    <p class="omen-title">{omen.title}</p>
    <p class="omen">{omen.text}</p>
    <p class="outcome">{mythos.outcome}</p>
    {#each mythos.floods ?? [] as flood (flood)}
      <p class="outcome">{flood}</p>
    {/each}
    {#if mythos.launched > 0}
      <p class="outcome">
        {mythos.launched === 1 ? `A ${servant.name.toLowerCase()} puts out` : `${mythos.launched} ${servant.plural.toLowerCase()} put out`}
        from the {old.shrine.plural.toLowerCase()}.
      </p>
    {/if}
    {#each mythos.tolls as toll (toll)}
      <p class="outcome">{toll}</p>
    {/each}
    {#each mythos.dreads as come (come.id)}
      {@const dread = dreadsOf(foe).find((d) => d.id === come.id)!}
      <div class="dread">
        <p class="kind">Doom reaches <span class="num">{dread.at}</span>: despair</p>
        <p class="omen-title">{dread.title}</p>
        <p class="omen">{dread.text}</p>
        <p class="outcome">{come.outcome}</p>
        <p class="outcome ever">{dread.ever}</p>
      </div>
    {/each}
    {#if mythos.awoke}
      <p class="wake"><b>{old.waking.title}.</b> {old.waking.text}</p>
    {/if}
  </section>
{/if}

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

{#if report.exchange}
  {@const { coins, mana } = report.exchange}
  <p class="exchange">
    <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
    <span>
      <span class="num">{coins}</span> coins left over are traded for <span class="num">{mana}</span> mana, kept for the
      market.
    </span>
    <svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg>
  </p>
{/if}

{#if report.revealed}
  <section>
    <h3>A ward is found</h3>
    <p><b>{OBJECTIVES[report.revealed].name}.</b> {OBJECTIVES[report.revealed].text}</p>
    <p class="dim">Seal it within three years, or it breaks.</p>
  </section>
{/if}
{#if !final}
  <p>Unplayed cards are discarded. Next comes the market, then five fresh cards and full action tokens.</p>
{/if}

<button class="go" onclick={ondone}>
  {#if final}See how it ends{:else}On to year <span class="num">{report.year + 1}</span>{/if}
</button>

<style>
  .exchange {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
  }
  .exchange svg {
    flex: none;
    width: 30px;
  }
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
    gap: 8px;
    margin: 16px 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
    font-size: 1.1rem;
  }
  li svg {
    flex: none;
    width: 28px;
  }
  li.sealed {
    background: #ffc48a26;
  }
  li.broken {
    border-color: #ff6b5e77;
    background: #97284e33;
  }
  h3 {
    font-size: 1.25rem;
    color: var(--sun);
  }
  small {
    font-size: 0.9rem;
    opacity: 0.7;
  }
  .dim {
    opacity: 0.7;
  }
  b {
    font-weight: 400;
    color: var(--sun);
  }
  section {
    margin-bottom: 14px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #ffc48a1a;
  }
  .mythos {
    margin-top: 16px;
    background: #12261d;
    border: 1px solid #7be0a055;
  }
  .mythos.awoke {
    border-color: #7be0a0;
    box-shadow: 0 0 24px #7be0a044;
  }
  .mythos h3 {
    color: #7be0a0;
  }
  .head {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .head svg {
    flex: none;
    width: 48px;
  }
  .head p {
    margin: 0;
  }
  .causes {
    margin: 10px 0 4px;
    gap: 4px;
  }
  .causes li {
    justify-content: space-between;
    padding: 4px 10px;
    border: none;
    background: #7be0a014;
    font-size: 1rem;
  }
  .causes .num {
    color: #7be0a0;
  }
  .omen-title {
    color: #b6ffcf;
    font-size: 1.2rem;
  }
  .omen {
    margin-top: 2px;
    font-style: italic;
    opacity: 0.85;
  }
  .dread {
    margin-top: 12px;
    padding: 10px 12px;
    border-left: 3px solid #7be0a0;
    border-radius: 6px;
    background: #0d1f1a;
  }
  .dread .kind {
    margin-top: 0;
  }
  .ever {
    color: #7be0a0;
  }
  .wake {
    color: #b6ffcf;
  }
  .tale {
    display: flex;
    gap: 14px;
    align-items: flex-start;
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
