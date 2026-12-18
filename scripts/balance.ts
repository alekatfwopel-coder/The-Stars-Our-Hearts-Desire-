// Balance check: every bot plays several full games with fixed seeds.
// Run with `npm run balance`. Exits with an error if a rule below is broken,
// so CI fails on a change that makes one strategy dominant.
import { BOTS, playGame } from './bots';

const SEEDS = [11, 22, 33, 44, 55, 66];
const rows: { bot: string; mean: number; min: number; max: number; survived: number; results: string[] }[] = [];

for (const [name, bot] of Object.entries(BOTS)) {
  const games = SEEDS.map((s) => playGame(bot, s));
  const scores = games.map((g) => g.score);
  rows.push({
    bot: name,
    mean: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    min: Math.min(...scores),
    max: Math.max(...scores),
    survived: games.filter((g) => !/breaks apart|Company/.test(g.result)).length,
    results: games.map((g) => `${g.result} (yr ${g.years})`),
  });
}

console.log('\nBalance report (mean score over', SEEDS.length, 'seeds)\n');
console.log('bot'.padEnd(12), 'mean'.padStart(6), 'min'.padStart(6), 'max'.padStart(6), ' survived');
for (const r of rows) console.log(r.bot.padEnd(12), String(r.mean).padStart(6), String(r.min).padStart(6), String(r.max).padStart(6), `  ${r.survived}/${SEEDS.length}`);

const by = Object.fromEntries(rows.map((r) => [r.bot, r]));
const VIABLE = ['charterer', 'statist', 'liberal', 'broker', 'settler'];
const viable = VIABLE.map((b) => by[b].mean).sort((a, b) => b - a);
const problems: string[] = [];
if (viable[0] > viable[1] * 1.35) problems.push(`One viable strategy dominates: best ${viable[0]} vs next ${viable[1]} (limit 1.35x).`);
for (const b of VIABLE) if (by[b].survived < 4) problems.push(`The ${b} strategy should be viable, but it survived only ${by[b].survived} of ${SEEDS.length} games.`);
if (by.passive.survived > 1) problems.push('Doing nothing should lose, but the passive bot survived.');
if (by.greedy.mean > viable[viable.length - 1]) problems.push('Squeezing everyone should not beat a viable strategy.');

if (problems.length) {
  console.error('\nBALANCE PROBLEMS:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log('\nBalance rules hold.');
