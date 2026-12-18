<script lang="ts">
  import { FACTION_IDS, FACTIONS, type FactionId } from '../engine/factions';
  import { LEVEL_NAMES, TECH_IDS, TECHS, type TechId } from '../engine/tech';
  import { FACTION_ART } from '../render/factions';
  import { MANA_ICON } from '../render/icons';

  interface Props {
    known: readonly TechId[];
    /** Mana kept from cards. */
    mana: number;
    /** How firm a footing the player has in each faction: its technologies known, and its relics held. */
    footing: (faction: FactionId) => number;
    /** Why a technology is not open to the player whatever they pay, or null if it is. */
    lock: (id: TechId) => string | null;
    /** What a technology costs the player, in mana. */
    cost: (id: TechId) => number;
  }
  let { known, mana, footing, lock, cost }: Props = $props();

  const ofFaction = (f: FactionId) => TECH_IDS.filter((id) => TECHS[id].faction === f);
  const state = (id: TechId): 'known' | 'open' | 'locked' => (known.includes(id) ? 'known' : lock(id) === null ? 'open' : 'locked');
</script>

<div class="head">
  <span class="mana"><svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg><span class="num">{mana}</span> mana kept</span>
  <span class="left">Bought in the market, with mana</span>
</div>

<div class="tree">
  {#each FACTION_IDS as faction (faction)}
    {@const sure = footing(faction)}
    <section aria-label="Technologies of {FACTIONS[faction].name}">
      <h4>
        <svg class="emblem" viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[faction].emblem}</svg>
        <span>{FACTIONS[faction].name}<small>{sure > 0 ? `Footing: ${sure}` : 'No footing yet'}</small></span>
      </h4>
      {#each ofFaction(faction) as id (id)}
        {@const tech = TECHS[id]}
        {@const s = state(id)}
        <div class="node {s}" title={s === 'locked' ? (lock(id) ?? '') : ''}>
          <div class="title">
            <span class="name">{tech.name} <span class="level">{LEVEL_NAMES[tech.level]}</span></span>
            {#if s !== 'known'}<span class="cost num" title="{cost(id)} mana">{cost(id)}</span>{/if}
          </div>
          <p>{tech.text}</p>
          {#if s === 'known'}
            <span class="tag">Known</span>
          {:else if s === 'locked'}
            <span class="tag dim">Needs a footing</span>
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
  .mana {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 1.15rem;
    color: #9fe6ee;
  }
  .mana svg {
    width: 26px;
    height: 26px;
  }
  .left {
    opacity: 0.8;
    font-size: 0.95rem;
  }
  /* As many faction columns as the dialog has room for. */
  .tree {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 14px 8px;
  }
  section {
    display: grid;
    gap: 6px;
    align-content: start;
  }
  h4 {
    margin: 0;
    font-weight: 400;
    font-size: 1.05rem;
    color: #ffc48a;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  h4 span {
    display: grid;
  }
  h4 small {
    font-size: 0.8rem;
    opacity: 0.7;
    color: #f7e6d3;
  }
  .emblem {
    flex: none;
    width: 30px;
    height: 30px;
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
  .level {
    font-size: 0.8rem;
    opacity: 0.7;
  }
  .cost {
    color: #9fe6ee;
  }
  .cost::after {
    content: ' mana';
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
  .tag.dim {
    color: #f7e6d3;
    opacity: 0.8;
  }
</style>
