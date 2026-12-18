// Balance check: every bot plays several full games with fixed seeds.
// Run with `npm run balance`. Exits with an error if a rule below is broken,
// so CI fails on a change that makes one strategy dominant.
import { BOTS, playCentury, playGame } from './bots';
import { EMPIRES, type Rival } from '../src/sim';

const SEEDS = [11, 22, 33, 44, 55, 66];
const rows: { bot: string; mean: number; min: number; max: number; survived: number; worlds: number; most: number; modes: string[]; assembly: number; down: number; up: number; results: string[] }[] = [];

for (const [name, bot] of Object.entries(BOTS)) {
  const games = SEEDS.map((s) => playGame(bot, s));
  const scores = games.map((g) => g.score);
  rows.push({
    bot: name,
    mean: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    min: Math.min(...scores),
    max: Math.max(...scores),
    survived: games.filter((g) => !/breaks apart|Company/.test(g.result)).length,
    worlds: Math.round(games.reduce((a, g) => a + g.worlds, 0) / games.length),
    most: Math.max(...games.map((g) => g.worlds)),
    modes: [...new Set(games.map((g) => g.colonies))],
    assembly: games.filter((g) => g.gov === 'assembly').length,
    down: games.reduce((a, g) => a + g.ladder.down, 0),
    up: games.reduce((a, g) => a + g.ladder.up, 0),
    results: games.map((g) => `${g.result} (yr ${g.years})`),
  });
}

console.log('\nBalance report (mean score over', SEEDS.length, 'seeds)\n');
// worlds: the worlds your realm holds at the end (capital, colonies, outposts), on average and at most. colonization: how it ended up run.
// government: in how many games it ended as a monarchy (m) and as an assembly (a). ladder: moves of its colonies on the
// ladder of autonomy over all its games, toward home rule (↓) and toward the core (↑).
console.log('bot'.padEnd(12), 'mean'.padStart(6), 'min'.padStart(6), 'max'.padStart(6), ' survived', ' worlds', ' government', ' ladder ', ' colonization');
for (const r of rows) console.log(r.bot.padEnd(12), String(r.mean).padStart(6), String(r.min).padStart(6), String(r.max).padStart(6), `  ${r.survived}/${SEEDS.length}    `, `${r.worlds}–${r.most}`.padEnd(6), ` ${SEEDS.length - r.assembly}m ${r.assembly}a`.padEnd(11), ` ↓${r.down} ↑${r.up}`.padEnd(8), r.modes.join(', '));

const by = Object.fromEntries(rows.map((r) => [r.bot, r]));
const VIABLE = ['charterer', 'statist', 'liberal', 'broker', 'settler', 'expander'];
const viable = VIABLE.map((b) => by[b].mean).sort((a, b) => b - a);
const problems: string[] = [];
if (viable[0] > viable[1] * 1.35) problems.push(`One viable strategy dominates: best ${viable[0]} vs next ${viable[1]} (limit 1.35x).`);
for (const b of VIABLE) if (by[b].survived < 4) problems.push(`The ${b} strategy should be viable, but it survived only ${by[b].survived} of ${SEEDS.length} games.`);
if (by.passive.survived > 1) problems.push('Doing nothing should lose, but the passive bot survived.');
if (by.greedy.mean > viable[viable.length - 1]) problems.push('Squeezing everyone should not beat a viable strategy.');
// Phase 3: state, charter and open colonization must each be viable, and a realm must be able to grow past twenty worlds.
for (const m of ['state', 'charter', 'open']) if (!VIABLE.some((b) => by[b].survived >= 4 && by[b].modes.every((x) => x === m))) problems.push(`No viable strategy runs colonization as ${m}.`);
if (by.expander.most < 20) problems.push(`The expander should grow a realm of twenty worlds, but reached only ${by.expander.most}.`);
// Phase 4: both kinds of government must be played by a viable strategy, and colonies must move both ways on the ladder.
if (!VIABLE.some((b) => by[b].survived >= 4 && by[b].assembly >= SEEDS.length / 2)) problems.push('No viable strategy governs through an assembly in at least half its games.');
if (!VIABLE.some((b) => by[b].survived >= 4 && by[b].assembly === 0)) problems.push('No viable strategy keeps the crown.');
if (!VIABLE.some((b) => by[b].down > 0)) problems.push('No viable strategy\'s colonies moved toward home rule.');
if (!VIABLE.some((b) => by[b].up > 0)) problems.push('No viable strategy\'s colonies moved toward the core.');

// Phase 5: the other empires play a century, and each of them, whatever its monopolies, stays viable: it grows its
// people by half and settles at least one new world, keeps the patrol it wants, and changes policy at least once.
const CENTURY_SEEDS = [11, 22];
console.log('\nA century of the other empires (seeds', CENTURY_SEEDS.join(', ') + '; the settler governs your realm)\n');
console.log('empire'.padEnd(10), 'yards'.padEnd(8), 'mint'.padEnd(8), 'worlds'.padEnd(9), 'people (millions)'.padEnd(18), 'fleet'.padEnd(7), 'lowest cash'.padEnd(12), 'policies');
const viableEmp = new Set<string>();
for (const seed of CENTURY_SEEDS) {
  const C = playCentury(seed);
  if (C.years < 100) problems.push(`The century game with seed ${seed} ended after ${C.years} years.`);
  for (const e of C.empires) {
    const ok = e.end.pop >= 1.5 * e.start.pop && e.end.worlds > e.start.worlds && e.fleet >= e.patrol && e.policies.length >= 2;
    if (!ok) problems.push(`${e.id} was not viable over a century (seed ${seed}): worlds ${e.start.worlds}→${e.end.worlds}, people ${Math.round(e.start.pop)}→${Math.round(e.end.pop)}, fleet ${e.fleet} of ${e.patrol}, policies ${e.policies.join('/')}.`);
    else if (seed === CENTURY_SEEDS[0]) viableEmp.add(e.id);
    if (seed === CENTURY_SEEDS[0]) console.log(e.id.padEnd(10), e.ships.padEnd(8), e.mint.padEnd(8), `${e.start.worlds}→${e.end.worlds}`.padEnd(9), `${Math.round(e.start.pop)}→${Math.round(e.end.pop)}`.padEnd(18), `${e.fleet}/${e.patrol}`.padEnd(7), String(Math.round(e.low)).padEnd(12), e.policies.join('/'));
  }
}
for (const k of ['ships', 'mint'] as const) for (const m of ['state', 'charter', 'open'])
  if (![...viableEmp].some((id) => EMPIRES[id as Rival].ind[k] === m)) problems.push(`No viable empire runs its ${k === 'ships' ? 'shipyards' : 'mint'} as ${m}.`);

if (problems.length) {
  console.error('\nBALANCE PROBLEMS:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log('\nBalance rules hold.');
