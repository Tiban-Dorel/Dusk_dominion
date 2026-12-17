<script lang="ts">
  import { BRANCHES, TECHS, TECH_IDS, type Branch, type TechId } from '../engine/tech';
  import { LORE_ICON } from '../render/icons';

  interface Props {
    known: readonly TechId[];
    lore: number;
    /** Technologies the player may still study this year; 0 outside the market. */
    studiesLeft: number;
    /** Why a technology cannot be studied, or null if it can; absent when only looking. */
    problem?: (id: TechId) => string | null;
    onstudy?: (id: TechId) => void;
  }
  let { known, lore, studiesLeft, problem, onstudy }: Props = $props();

  const branches = Object.keys(BRANCHES) as Branch[];
  const inBranch = (branch: Branch) => TECH_IDS.filter((id) => TECHS[id].branch === branch).sort((a, b) => TECHS[a].tier - TECHS[b].tier);
  const state = (id: TechId): 'known' | 'open' | 'locked' => {
    if (known.includes(id)) return 'known';
    const needs = TECHS[id].needs;
    return !needs || known.includes(needs) ? 'open' : 'locked';
  };
</script>

<div class="head">
  <span class="lore"><svg viewBox="0 0 48 48" aria-hidden="true">{@html LORE_ICON}</svg><span class="num">{lore}</span> lore</span>
  {#if onstudy}
    <span class="left">
      {studiesLeft > 0 ? `You may study ${studiesLeft === 1 ? 'one more' : studiesLeft} this year` : 'No more studies this year'}
    </span>
  {/if}
</div>

<div class="tree">
  {#each branches as branch (branch)}
    <section aria-label="{BRANCHES[branch].name}: {BRANCHES[branch].text}">
      <h4>{BRANCHES[branch].name}<small>{BRANCHES[branch].text}</small></h4>
      {#each inBranch(branch) as id (id)}
        {@const tech = TECHS[id]}
        {@const s = state(id)}
        {@const why = problem?.(id) ?? 'Only in the market.'}
        <div class="node {s}">
          <div class="title">
            <span class="name">{tech.name}</span>
            <span class="cost num" title="{tech.cost} lore">{tech.cost}</span>
          </div>
          <p>{tech.text}</p>
          {#if s === 'known'}
            <span class="tag">Known</span>
          {:else if onstudy && problem}
            <button disabled={why !== null} title={why ?? `Study ${tech.name}`} onclick={() => onstudy(id)}>Study</button>
          {/if}
        </div>
      {/each}
    </section>
  {/each}
</div>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
    margin: 0 0 8px;
  }
  .lore {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 1.15rem;
    color: #d9b8f0;
  }
  .lore svg {
    width: 26px;
    height: 26px;
  }
  .left {
    opacity: 0.8;
    font-size: 0.95rem;
  }
  .tree {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 520px) {
    .tree {
      grid-template-columns: 1fr;
    }
  }
  section {
    display: grid;
    gap: 6px;
    align-content: start;
  }
  h4 {
    margin: 0;
    font-weight: 400;
    font-size: 1.15rem;
    color: #ffc48a;
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  h4 small {
    font-size: 0.8rem;
    opacity: 0.7;
    color: #f7e6d3;
  }
  .node {
    position: relative;
    border: 1.5px solid #f7e6d340;
    border-radius: 8px;
    padding: 6px 8px 8px;
    background: #0d122680;
  }
  .node.known {
    border-color: #ffc48a;
    background: #4b336680;
    box-shadow: 0 0 12px #ffc48a40;
  }
  .node.locked {
    opacity: 0.5;
  }
  .title {
    display: flex;
    justify-content: space-between;
    gap: 6px;
  }
  .name {
    font-size: 1.02rem;
  }
  .cost {
    color: #d9b8f0;
  }
  .cost::after {
    content: ' lore';
    font-size: 0.75rem;
    opacity: 0.8;
  }
  p {
    margin: 2px 0 6px;
    font-size: 0.88rem;
    line-height: 1.25;
    opacity: 0.85;
  }
  .tag {
    font-size: 0.8rem;
    color: #ffc48a;
  }
  button {
    font: inherit;
    padding: 3px 12px;
    border-radius: 999px;
    border: 1.5px solid #c79be0;
    background: #4b3366;
    color: #f7e6d3;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
