<script lang="ts">
  import { BROKEN_WARD_DOOM, DOOM_MAX, OLD_ONES, dreadsOf, type OldOneId } from '../engine/deep';
  import { WIN_POINTS } from '../engine/game';
  import { OBJECTIVES, type ObjectiveId } from '../engine/objectives';
  import { BROKEN_WARD_ICON, WARD_ICON } from '../render/deep';

  interface Props {
    revealed: readonly ObjectiveId[];
    hidden: number;
    sealed: readonly ObjectiveId[];
    broken: readonly ObjectiveId[];
    /** The last year each face-up ward can be sealed in. */
    deadlines: Readonly<Partial<Record<ObjectiveId, number>>>;
    year: number;
    doom: number;
    /** Marks of the doom track whose despair has come. */
    dread: number;
    awake: boolean;
    /** Whether the player meets a ward right now. */
    meets: (id: ObjectiveId) => boolean;
    /** The Old One the wards are against. */
    foe?: OldOneId;
  }
  let { revealed, hidden, sealed, broken, deadlines, year, doom, dread, awake, meets, foe = 'ommoth' }: Props = $props();
  const old = $derived(OLD_ONES[foe]);

  /** Open wards first, the most urgent on top; then sealed, then broken. */
  const order = (id: ObjectiveId) => (sealed.includes(id) ? 1000 : broken.includes(id) ? 2000 : (deadlines[id] ?? 999));
  const wards = $derived([...revealed].sort((a, b) => order(a) - order(b)));

  function due(id: ObjectiveId): string {
    const last = deadlines[id];
    if (last === undefined) return '';
    if (last === year) return 'Breaks when this year ends';
    return `Breaks after year ${last}`;
  }
</script>

<h2>The Wards</h2>
<p class="rule">
  {old.story}
</p>
<p class="rule">{old.howTo}</p>
<p class="rule">
  A ward is sealed at the end of any year in which you meet it. Each ward must be sealed within three years of being
  found, or it breaks and doom rises by <span class="num">{BROKEN_WARD_DOOM}</span>. Seal
  <span class="num">{WIN_POINTS}</span> to win. Doom stands at <span class="num">{doom}</span> of
  <span class="num">{DOOM_MAX}</span>{#if awake}: <b class="woke">{old.name.split(',')[0]} is awake</b>{/if}.
</p>
<!-- What despair brings stays a secret until it comes. -->
{#each dreadsOf(foe).slice(0, dread) as mark (mark.id)}
  <p class="rule"><b>{mark.title}.</b> {mark.ever}</p>
{/each}

<ul>
  {#each wards as id (id)}
    {@const ward = OBJECTIVES[id]}
    {@const done = sealed.includes(id)}
    {@const lost = broken.includes(id)}
    {@const now = !done && !lost && meets(id)}
    {@const urgent = !done && !lost && deadlines[id] === year}
    <li class:done class:lost class:urgent>
      <svg class="seal" viewBox="0 0 48 48" aria-hidden="true">{@html lost ? BROKEN_WARD_ICON : WARD_ICON}</svg>
      <div>
        <h3>{ward.name}</h3>
        <p>{ward.text}</p>
        <p class="state">
          {#if done}Sealed{:else if lost}Broken{:else}{now ? 'Met for now' : 'Not met'} · {due(id)}{/if}
        </p>
      </div>
    </li>
  {/each}
</ul>

{#if hidden > 0}
  <p class="hidden">
    <span class="num">{hidden}</span> more {hidden === 1 ? 'ward lies' : 'wards lie'} hidden. One is found each year.
  </p>
{/if}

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
    margin-top: 6px;
    font-size: 1.1rem;
    line-height: 1.4;
  }
  .rule {
    margin-top: 10px;
  }
  b {
    font-weight: 400;
  }
  .woke {
    color: #7be0a0;
  }
  ul {
    display: grid;
    gap: 10px;
    margin: 18px 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 10px 12px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
  }
  li.urgent {
    border-color: #ff6b5e;
  }
  li.done {
    background: #ffc48a1f;
  }
  li.lost {
    opacity: 0.65;
  }
  .seal {
    flex: none;
    width: 40px;
  }
  h3 {
    font-size: 1.3rem;
    color: var(--sun);
  }
  .lost h3 {
    color: #ff9b8e;
    text-decoration: line-through;
  }
  .state {
    font-size: 1rem;
    opacity: 0.85;
  }
  .urgent .state {
    color: #ff9b8e;
    opacity: 1;
  }
  .done .state {
    color: var(--sun);
  }
  .hidden {
    margin-top: 18px;
    opacity: 0.75;
  }
</style>
