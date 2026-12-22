<script lang="ts">
  import { HIT_ABOVE, type Battle, type Roll } from '../engine/battle';
  import { CARDS } from '../engine/cards';
  import { FACTIONS, type FactionId } from '../engine/factions';
  import { DROWNED, HORRORS } from '../engine/deep';
  import { DEEP, type Player, type PlayerId } from '../engine/game';
  import { DEEP_EMBLEM, drawHorror } from '../render/deep';
  import { drawDie } from '../render/dice';
  import { FACTION_ART } from '../render/factions';
  import { drawCaptain, drawPort, drawShip, drawTroop } from '../render/ship';
  import { buzz } from './fx';

  interface Props {
    battle: Battle;
    players: readonly Player[];
    me: PlayerId;
    ondone: () => void;
    /** Whether the fight is on the risen city of Atlantis, whose defenders are the Sunken Court. */
    court?: boolean;
  }
  let { battle, players, me, ondone, court = false }: Props = $props();
  const shoreName = $derived(court ? 'The Sunken Court' : DROWNED.name);

  const THROW_TIME = 1300;
  /** The deciding throw plays out slowly, so its dice can be watched as they land. */
  const LAST_THROW_TIME = 2100;

  let shown = $state(0);
  const current = $derived(battle.throws[shown]!);
  const last = $derived(shown === battle.throws.length - 1);
  /** The outcome waits for the final dice to land. */
  let settled = $state(false);

  // Each throw waits its turn. `shown` is read here so that every new throw starts its own wait: `last` alone stays
  // false from the first throw to the one before last, and would leave the battle stuck on the second.
  $effect(() => {
    const throwNow = shown;
    const timer = last
      ? setTimeout(() => (settled = true), skipped ? 0 : LAST_THROW_TIME / 2)
      : setTimeout(() => (shown = throwNow + 1), THROW_TIME);
    return () => clearTimeout(timer);
  });

  /** Units sitting out the first throw, stunned by a card. */
  const dazed = $derived(new Set(shown === 0 ? (battle.stunned ?? []) : []));
  /** Ships sunk by this throw and the ones before it. */
  const sunkSoFar = $derived(new Set(battle.throws.slice(0, shown + 1).flatMap((t) => t.sunk)));
  const ownerOf = $derived(new Map(battle.combatants.map((u) => [u.id, u.owner])));
  /** A side that takes a hit in this throw shudders as the dice land. */
  const struck = (player: PlayerId) =>
    current.rolls.some((r) => r.hit && !r.blocked && r.target !== undefined && ownerOf.get(r.target) === player);
  /** Units that shrugged off a hit in this throw: the shield goes on their own die, not on the die that hit them. */
  const shielded = $derived(new Set(current.rolls.filter((r) => r.blocked && r.target !== undefined).map((r) => r.target!)));
  /** Whether a roll is the first die of its unit in this throw: a unit with several dice shows its shield once. */
  const firstDie = (roll: Roll) => current.rolls.find((r) => r.shipId === roll.shipId) === roll;

  // A buzz for each throw that lands a hit on the player.
  $effect(() => {
    if (!struck(me)) return;
    const timer = setTimeout(() => buzz([30, 40, 60]), last ? 900 : 500);
    return () => clearTimeout(timer);
  });
  let skipped = $state(false);

  /** A side of the fight: one of the players, or the Deep. */
  interface Side {
    readonly id: PlayerId;
    readonly name: string;
    readonly emblem: string;
    readonly dice: FactionId | 'deep';
  }
  /** What the Deep is called in this fight: the horrors in it, or the Drowned on their beach. */
  const deepName = $derived.by(() => {
    if (battle.kind !== 'sea') return shoreName;
    const kinds = [...new Set(battle.combatants.filter((u) => u.owner === DEEP).map((u) => u.horror ?? 'cultist'))];
    if (kinds.length === 1) {
      const n = battle.combatants.filter((u) => u.owner === DEEP).length;
      return n === 1 || kinds[0] === 'sleeper' || kinds[0] === 'galleon' ? HORRORS[kinds[0]!].name : HORRORS[kinds[0]!].plural;
    }
    return 'The Deep';
  });
  const sides = $derived.by((): Side[] => {
    const list: Side[] = players
      .filter((p) => battle.combatants.some((s) => s.owner === p.id))
      .sort((a, b) => Number(b.id === me) - Number(a.id === me))
      .map((p) => ({ id: p.id, name: FACTIONS[p.faction].name, emblem: FACTION_ART[p.faction].emblem, dice: p.faction }));
    if (battle.combatants.some((u) => u.owner === DEEP)) list.push({ id: DEEP, name: deepName, emblem: DEEP_EMBLEM, dice: 'deep' });
    return list;
  });
  const factionOf = (id: PlayerId) => players.find((p) => p.id === id)?.faction ?? 'lantern';
  const sunk = $derived(new Set(battle.throws.flatMap((t) => t.sunk)));
  const left = (player: PlayerId) => battle.combatants.filter((s) => s.owner === player && !sunk.has(s.id)).length;

  const ashore = $derived(battle.kind === 'land');
  /** Ships firing on the Drowned ashore, who cannot answer. */
  const bombard = $derived(battle.kind === 'bombard');
  /** Whether a unit is drawn as a troop: everyone in a battle ashore, and the Drowned under bombardment. */
  const onFoot = (owner: PlayerId) => ashore || (bombard && owner === DEEP);
  const outcome = $derived.by(() => {
    const mine = sides.some((p) => p.id === me);
    const standing = sides.filter((p) => left(p.id) > 0);
    const slain = battle.combatants.filter((u) => u.owner === DEEP && sunk.has(u.id));
    const bounty = slain.reduce((n, u) => n + (u.horror ? HORRORS[u.horror].bounty : 0), 0);
    const paid = bounty > 0 ? ` You earn ${bounty} ${bounty === 1 ? 'coin' : 'coins'} of bounty.` : '';
    if (bombard) {
      const n = slain.length;
      if (left(DEEP) === 0) return `The guns clear the beach: ${n === 1 ? 'the last of them falls' : `all ${n} fall`}.`;
      if (n === 0) return 'The shot falls wide. The Drowned stand their ground.';
      return `${n === 1 ? 'One of the Drowned falls' : `${n} of the Drowned fall`}, and ${left(DEEP)} still ${left(DEEP) === 1 ? 'stands' : 'stand'}.`;
    }
    if (slain.some((u) => u.horror === 'sleeper')) return 'Ommoth goes down into the dark, and the sun goes up out of it!';
    if (slain.some((u) => u.horror === 'galleon')) return `The Widow’s Wake goes down! Every time she sinks she comes back weaker.${paid}`;
    if (mine && left(me) > 0) {
      if (ashore) return 'You win! The Drowned go back into the sea, and the island is yours.';
      return `You win! The ${deepName.replace(/^The /, '').toLowerCase()} ${slain.length > 1 ? 'are' : 'is'} sent to the bottom.${paid}`;
    }
    if (standing.length === 1 && standing[0]!.id === DEEP) {
      const hurt = battle.combatants.filter((u) => u.owner === DEEP && battle.hurt[u.id]).length > 0;
      if (ashore) return 'The Drowned hold their beach.';
      return hurt ? `The Deep wins, but carries its wounds away.${paid}` : `The Deep drags your ships under.${paid}`;
    }
    return ashore ? 'Nobody is left standing on the beach.' : `Both sides go down together.${paid}`;
  });

  function skip() {
    skipped = true;
    shown = battle.throws.length - 1;
    settled = true;
  }
</script>

<h2>{bombard ? 'Bombardment!' : ashore ? 'Battle ashore!' : 'Battle!'}</h2>
<p>
  {#if bombard}
    Your ships fire on the beach, once, and the Drowned cannot answer. <span class="num">{HIT_ABOVE + 1}</span> or more is a hit.
  {:else}
  Each {ashore ? 'troop' : 'ship'} rolls a die. <span class="num">{HIT_ABOVE + 1}</span> or more
  {ashore ? 'cuts down an enemy; troops holding their island hit one lower' : 'is a hit'}.{#if !ashore && battle.combatants.some((u) => (u.hp ?? 1) > 1)}
    Krakens and worse roll more dice, and take more hits to kill.{/if}
  {/if}
</p>

<div class="sides" style:grid-template-columns="repeat({sides.length}, minmax(0, 1fr))">
  {#each sides as player (player.id)}
    <section>
      <svg class="emblem" viewBox="0 0 64 64" aria-hidden="true">{@html player.emblem}</svg>
      <h3 class:deep={player.id === DEEP}>{player.name}</h3>
      {#if battle.cards[player.id]}
        {@const card = CARDS[battle.cards[player.id]!]}
        <p class="card" title={card.text}>{card.name}</p>
      {/if}
      <div class="fleet" aria-label="{left(player.id)} of {battle.combatants.filter((s) => s.owner === player.id).length} {onFoot(player.id) ? 'troops standing' : 'ships afloat'} at the end">
        {#each battle.combatants.filter((s) => s.owner === player.id) as ship (ship.id)}
          {#if onFoot(player.id)}
            <svg class="boat troop" class:dazed={dazed.has(ship.id)} class:sunk={sunkSoFar.has(ship.id)} class:slow={last && !skipped} viewBox="-34 -122 68 126" aria-hidden="true">
              {@html ship.captain && player.id !== DEEP ? drawCaptain(factionOf(player.id)) : drawTroop(player.id === DEEP ? 'deep' : factionOf(player.id))}
            </svg>
          {:else}
            <svg class="boat" class:dazed={dazed.has(ship.id)} class:sunk={sunkSoFar.has(ship.id)} class:slow={last && !skipped} viewBox="-50 -42 100 84" aria-hidden="true">
              {@html ship.horror ? drawHorror(ship.horror) : ship.battery ? drawPort(factionOf(player.id)) : drawShip(factionOf(player.id))}
            </svg>
          {/if}
        {/each}
      </div>
      {#key shown}
        <div class="dice" class:slow={last && !skipped && battle.throws.length > 1} class:struck={struck(player.id) && !skipped}>
          {#each current.rolls.filter((r) => r.owner === player.id) as roll, i (i)}
            <div class="die" class:hit={roll.hit && !roll.blocked} class:extra={roll.shipId === null}>
              <svg viewBox="0 0 48 48" role="img" aria-label="{roll.value}{roll.blocked ? ', a hit, blocked' : roll.hit ? ', a hit' : ''}{roll.shipId === null ? ', the extra die' : ''}{roll.shipId !== null && shielded.has(roll.shipId) && firstDie(roll) ? ', shrugged off a hit' : ''}">
                {@html drawDie(player.dice, roll.value, roll.hit && !roll.blocked)}
              </svg>
              {#if roll.shipId !== null && shielded.has(roll.shipId) && firstDie(roll)}
                <svg class="shield" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.5 2 7 2.6 9.5 2.2C21.5 14 18 19.5 12 22 6 19.5 2.5 14 2.5 4.2 5 4.6 8.5 4 12 2Z" /></svg>
              {/if}
            </div>
          {/each}
        </div>
      {/key}
    </section>
  {/each}
</div>

<p class="outcome" class:settled aria-live="polite">
  {#if settled}{outcome}{:else}Throw <span class="num">{shown + 1}</span>{#if last && battle.throws.length > 1}, the last{/if}{#if dazed.size > 0}:
      {dazed.size === 1 ? 'one is stunned and sits it out' : `${dazed.size} are stunned and sit it out`}{/if}{/if}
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
  h3.deep {
    color: #7be0a0;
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
  /* The last throw in slow motion: the dice hang in the air before they land. */
  .slow .die {
    animation-duration: 1.2s;
    animation-timing-function: cubic-bezier(0.1, 0.5, 0.2, 1.1);
  }
  .slow .die:nth-child(2) {
    animation-delay: 0.18s;
  }
  .slow .die:nth-child(3) {
    animation-delay: 0.36s;
  }
  .die.hit::after {
    content: '';
    position: absolute;
    inset: -10px;
    border-radius: 50%;
    background: radial-gradient(#ffe7a8, #ffd27a00 65%);
    animation: flash 0.6s ease-out 0.45s backwards;
    opacity: 0;
    pointer-events: none;
  }
  .slow .die.hit::after {
    animation-delay: 1.1s;
  }
  @keyframes flash {
    from {
      opacity: 1;
      transform: scale(0.4);
    }
    to {
      opacity: 0;
      transform: scale(1.4);
    }
  }
  /* A side hit this throw shudders just as the dice land. */
  .struck {
    animation: shudder 0.4s ease-in-out 0.5s;
  }
  .slow.struck {
    animation-delay: 1.15s;
  }
  @keyframes shudder {
    20%,
    60% {
      transform: translateX(-6px);
    }
    40%,
    80% {
      transform: translateX(6px);
    }
  }
  .fleet {
    display: flex;
    justify-content: center;
    gap: 2px;
    min-height: 30px;
  }
  .boat {
    width: 40px;
    transition:
      transform 0.9s cubic-bezier(0.5, 0, 0.8, 0.4) 0.7s,
      opacity 0.9s ease-in 0.7s,
      filter 0.9s 0.7s;
  }
  .boat.slow {
    transition-delay: 1.4s;
  }
  .boat.sunk {
    transform: translateY(12px) rotate(24deg) scale(0.8);
    opacity: 0.25;
    filter: grayscale(1);
  }
  /* Stunned: greyed and swaying while it sits out the first throw. */
  .boat.dazed {
    filter: saturate(0.3) brightness(0.8);
    animation: sway 0.8s ease-in-out infinite alternate;
  }
  @keyframes sway {
    from {
      transform: rotate(-6deg);
    }
    to {
      transform: rotate(6deg);
    }
  }
  /* A carved figure topples off its feet rather than sinking. */
  .boat.troop {
    width: 34px;
    transform-origin: 50% 96%;
  }
  .boat.troop.sunk {
    transform: rotate(-78deg) translateY(4px);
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
  .outcome.settled {
    font-size: 1.5rem;
    animation: verdict 0.5s cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  @keyframes verdict {
    from {
      transform: scale(1.3);
      opacity: 0;
    }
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
    .die,
    .die.hit::after,
    .struck,
    .outcome.settled {
      animation: none;
    }
    .boat {
      transition: none;
    }
  }
</style>
