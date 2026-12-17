import { describe, it } from 'vitest';
import { chooseAction } from './ai';
import { FACTION_IDS, type FactionId } from './factions';
import { applyAction, factionsFor, newGame, type Game } from './game';

declare const process: { env: Record<string, string | undefined>; stdout: { write(text: string): void } };

/**
 * The balance harness: many three-player games with an AI in every seat, and a report of who won and how. Skipped in
 * the normal test run; `npm run sim` runs it, and SIM_GAMES sets how many games.
 */

interface Tally {
  games: number;
  wins: Record<FactionId, number>;
  seats: Record<FactionId, number>;
  draws: number;
  byPoints: number;
  bySinking: number;
  years: number;
  knockedOut: number;
  techs: number;
  firstTechYear: number[];
  actions: Record<string, number>;
}

function simulate(games: number): Tally {
  const zero = () => Object.fromEntries(FACTION_IDS.map((f) => [f, 0])) as Record<FactionId, number>;
  const t: Tally = { games, wins: zero(), seats: zero(), draws: 0, byPoints: 0, bySinking: 0, years: 0, knockedOut: 0, techs: 0, firstTechYear: [], actions: {} };
  for (let seed = 0; seed < games; seed++) {
    let game: Game = newGame(seed, factionsFor(seed, FACTION_IDS[seed % FACTION_IDS.length]!));
    game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
    let firstTech: number | null = null;
    for (let i = 0; i < 6000 && !game.result; i++) {
      const action = chooseAction(game);
      t.actions[action.type] = (t.actions[action.type] ?? 0) + 1;
      if (action.type === 'study' && firstTech === null) firstTech = game.year;
      game = applyAction(game, action);
    }
    for (const p of game.players) t.seats[p.faction]++;
    const winner = game.result?.winner;
    if (winner === null || winner === undefined) t.draws++;
    else t.wins[game.players[winner]!.faction]++;
    if (game.result?.by === 'points') t.byPoints++;
    else t.bySinking++;
    t.years += game.year;
    t.knockedOut += game.players.filter((p) => p.out).length;
    t.techs += game.players.reduce((n, p) => n + p.techs.length, 0);
    if (firstTech !== null) t.firstTechYear.push(firstTech);
  }
  return t;
}

describe.skipIf(!process.env.SIM)('balance', () => {
  it('reports', () => {
    const t = simulate(Number(process.env.SIM_GAMES ?? 200));
    const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;
    const lines = [
      `${t.games} games, ${(t.years / t.games).toFixed(1)} years on average; ${pct(t.byPoints, t.games)} won on points, ${pct(t.bySinking, t.games)} by knock-out, ${t.draws} draws`,
      ...FACTION_IDS.map((f) => `  ${f.padEnd(10)} won ${pct(t.wins[f], t.seats[f])} of the ${t.seats[f]} games it played`),
      `${(t.knockedOut / t.games).toFixed(2)} players knocked out a game; ${(t.techs / t.games / 3).toFixed(2)} techs a player; first tech in year ${(t.firstTechYear.reduce((a, b) => a + b, 0) / Math.max(1, t.firstTechYear.length)).toFixed(1)} (${pct(t.firstTechYear.length, t.games)} of games)`,
      `actions: ${Object.entries(t.actions).map(([k, v]) => `${k} ${(v / t.games).toFixed(1)}`).join(', ')}`,
    ];
    process.stdout.write(`\n${lines.join('\n')}\n`);
  });
});
