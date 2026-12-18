import { describe, it } from 'vitest';
import { chooseAction } from './ai';
import { DEEP, OLD_ONE_IDS, type OldOneId } from './deep';
import { FACTION_IDS, type FactionId } from './factions';
import { applyAction, newGame, type Game, type Result } from './game';

declare const process: { env: Record<string, string | undefined>; stdout: { write(text: string): void } };

/**
 * The balance harness: many games with the AI captain in the player's chair against the Deep, and a report of how they
 * ended, for each Great Old One. Skipped in the normal test run; `npm run sim` runs it, SIM_GAMES sets how many games
 * against each, and SIM_FOES (comma-separated) which Old Ones.
 */

interface Tally {
  games: number;
  wins: Record<FactionId, number>;
  seats: Record<FactionId, number>;
  by: Record<Result['by'], number>;
  years: number;
  sealed: number;
  broken: number;
  doom: number[];
  awoke: number;
  horrorsSunk: number;
  shrinesBurned: number;
  shipsLost: number;
  actions: Record<string, number>;
  /** Doom by cause, summed over every year of every game. */
  causes: Record<string, number>;
  mythoi: number;
}

function simulate(games: number, foe: OldOneId): Tally {
  const zero = () => Object.fromEntries(FACTION_IDS.map((f) => [f, 0])) as Record<FactionId, number>;
  const t: Tally = {
    games, wins: zero(), seats: zero(), by: { wards: 0, banished: 0, awakened: 0, sinking: 0 }, years: 0, sealed: 0,
    broken: 0, doom: [], awoke: 0, horrorsSunk: 0, shrinesBurned: 0, shipsLost: 0, actions: {}, causes: {}, mythoi: 0,
  };
  for (let seed = 0; seed < games; seed++) {
    const faction = FACTION_IDS[seed % FACTION_IDS.length]!;
    let game: Game = newGame(seed, faction, foe);
    game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
    for (let i = 0; i < 8000 && !game.result; i++) {
      const action = chooseAction(game);
      t.actions[action.type] = (t.actions[action.type] ?? 0) + 1;
      const before = game;
      game = applyAction(game, action);
      const shrines = (g: Game) => g.ports.filter((p) => p.owner === DEEP).length;
      if (shrines(game) < shrines(before)) t.shrinesBurned += shrines(before) - shrines(game);
      if (game.battle) {
        const sunk = new Set(game.battle.throws.flatMap((th) => th.sunk));
        for (const u of game.battle.combatants) {
          if (!sunk.has(u.id) || game.battle.kind !== 'sea') continue;
          if (u.owner === DEEP) t.horrorsSunk++;
          else t.shipsLost++;
        }
      }
      const mythos = game.yearEnd?.mythos;
      if (mythos) {
        t.mythoi++;
        for (const c of mythos.causes) {
          const key = /ward/.test(c.label) ? 'broken wards' : c === mythos.causes[0] ? 'stir' : /Dream/.test(c.label) ? 'dreams' : 'rites';
          t.causes[key] = (t.causes[key] ?? 0) + c.amount;
        }
        if (mythos.awoke) t.awoke++;
      }
    }
    t.seats[faction]++;
    if (game.result?.winner === 0) t.wins[faction]++;
    if (game.result) t.by[game.result.by]++;
    t.years += game.year;
    t.sealed += game.players[0]!.scored.length;
    t.broken += game.broken.length;
    t.doom.push(game.deep.doom);
  }
  return t;
}

describe.skipIf(!process.env.SIM)('balance', () => {
  it('reports', () => {
    const foes = (process.env.SIM_FOES?.split(',') as OldOneId[] | undefined) ?? OLD_ONE_IDS;
    for (const foe of foes) report(foe, simulate(Number(process.env.SIM_GAMES ?? 200), foe));
  }, 1_800_000);
});

function report(foe: OldOneId, t: Tally): void {
  {
    const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;
    const avg = (n: number) => (n / t.games).toFixed(1);
    const won = FACTION_IDS.reduce((n, f) => n + t.wins[f], 0);
    const lines = [
      `— ${foe}: ${t.games} games, ${avg(t.years)} years on average; the captain won ${pct(won, t.games)}`,
      `  endings: ${Object.entries(t.by).map(([k, v]) => `${k} ${pct(v, t.games)}`).join(', ')}`,
      ...FACTION_IDS.map((f) => `  ${f.padEnd(10)} won ${pct(t.wins[f], t.seats[f])} of the ${t.seats[f]} games it played`),
      `${avg(t.sealed)} wards sealed and ${avg(t.broken)} broken a game; the Sleeper woke in ${pct(t.awoke, t.games)}; doom at the end ${avg(t.doom.reduce((a, b) => a + b, 0))}`,
      `${avg(t.horrorsSunk)} horrors sunk, ${avg(t.shipsLost)} ships lost, ${avg(t.shrinesBurned)} shrines burned a game`,
      `doom a year: ${Object.entries(t.causes).map(([k, v]) => `${k} ${(v / Math.max(1, t.mythoi)).toFixed(2)}`).join(', ')}`,
      `actions: ${Object.entries(t.actions).map(([k, v]) => `${k} ${(v / t.games).toFixed(1)}`).join(', ')}`,
    ];
    process.stdout.write(`\n${lines.join('\n')}\n`);
  }
}
