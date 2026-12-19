// Balance check: every bot plays several full games with fixed seeds.
// Run with `npm run balance`. Exits with an error if a rule below is broken,
// so CI fails on a change that makes one strategy dominant.
import { BOTS, playCentury, playConquest, playGame, playWar, warStart, WAR_CHEST, WAYS, type Way } from './bots';
import { EMPIRES, PROGS, type Rival } from '../src/sim';

const SEEDS = [11, 22, 33, 44, 55, 66];
const rows: { bot: string; mean: number; min: number; max: number; survived: number; worlds: number; most: number; modes: string[]; assembly: number; down: number; up: number; results: string[]; wars: ReturnType<typeof playGame>['wars'][]; fin: ReturnType<typeof playGame>['fin'][] }[] = [];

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
    wars: games.map((g) => g.wars),
    fin: games.map((g) => g.fin),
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

// Phase 6: war. Wars start for stated reasons and end in peace deals; no one way of raising forces dominates;
// a conquered world is a burden as well as a prize.
const W = VIABLE.flatMap((b) => by[b].wars), sum = (k: 'started' | 'caused' | 'ended' | 'peace') => W.reduce((a, w) => a + w[k], 0);
const causes: Record<string, number> = {};
for (const c of W.flatMap((w) => w.causes)) { const k = c.replace(/\(.*?\)/g, '').replace(/\d+(\.\d+)?%?/g, 'N').replace(/\s+/g, ' ').trim(); causes[k] = (causes[k] ?? 0) + 1; }
console.log(`\nWars in the viable bots' games: ${sum('started')} started, ${sum('caused')} with a stated cause, ${sum('ended')} ended, ${sum('peace')} of them in a peace.`);
console.log('Most common causes: ' + Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${n})`).join('; '));
if (!sum('started')) problems.push('No war broke out in any viable game.');
if (sum('caused') < sum('started')) problems.push(`${sum('started') - sum('caused')} wars started without a stated cause.`);
if (sum('peace') < sum('ended')) problems.push(`${sum('ended') - sum('peace')} wars ended without a peace.`);

// Finance and programs: companies put their cash to work instead of hoarding it; a profits tax raises real money
// without swallowing the budget; every way of running a program is used; programs are a real choice, not a fixed few.
const HOARD = 1500, TAX_LOW = 0.02, TAX_HIGH = 0.15, runKind = (r: string) => (r === 'bureau' || r === 'grants' ? r : 'contract');
console.log('\nFinance and programs (viable bots; most cash a company held at a year\'s end after year 5; profits tax as a share of all revenue)\n');
console.log('bot'.padEnd(12), 'company cash'.padEnd(14), 'profits tax'.padEnd(13), 'programs (who runs them)');
const used = new Set<string>(), kinds = new Set<string>();
for (const b of VIABLE) {
  const F = by[b].fin, hoard = Math.max(...F.map((f) => f.hoard)), cot = F.reduce((a, f) => a + f.cotax, 0), rev = F.reduce((a, f) => a + f.rev, 0), share = rev ? cot / rev : 0;
  const P = [...new Set(F.flatMap((f) => f.progs.map((p) => `${p.k} (${p.run})`)))];
  for (const f of F) for (const p of f.progs) { used.add(p.k); kinds.add(runKind(p.run)); }
  console.log(b.padEnd(12), String(Math.round(hoard)).padEnd(14), (cot ? `${(share * 100).toFixed(1)}%` : '—').padEnd(13), P.join(', ') || '—');
  if (hoard > HOARD) problems.push(`A company held ${Math.round(hoard)} cr in a ${b} game: companies should put cash above their reserve to work (limit ${HOARD}).`);
  if (cot && (share < TAX_LOW || share > TAX_HIGH)) problems.push(`The profits tax raised ${(share * 100).toFixed(1)}% of the ${b} strategy's revenue: it should matter without swallowing the budget (${TAX_LOW * 100}–${TAX_HIGH * 100}%).`);
}
for (const k of ['bureau', 'contract', 'grants']) if (!kinds.has(k)) problems.push(`No viable strategy has a program run by ${k === 'contract' ? 'a company under contract' : k === 'grants' ? 'the colonies on grants' : 'a state bureau'}.`);
if (used.size < PROGS.length / 2) problems.push(`Viable strategies use only ${used.size} of the ${PROGS.length} programs: programs should be a real choice.`);

const WAR_SEEDS = SEEDS, ENEMIES: Rival[] = ['marches', 'throne'];
const way = Object.fromEntries(WAYS.map((w) => [w, { odds: 0, won: 0, cost: 0, gw: 0, n: 0 }])) as Record<Way, { odds: number; won: number; cost: number; gw: number; n: number }>;
for (const seed of WAR_SEEDS) {
  const start = warStart(seed);
  for (const e of ENEMIES) for (const w of WAYS) {
    const r = playWar(start, w, e);
    if (!r) continue;
    const x = way[w]; x.n++; x.odds += r.odds; x.won += r.won ? 1 : 0; x.cost += r.cost; x.gw += r.gw;
  }
}
console.log(`\nWays of raising forces (a war with the Marches or the Throne in year 7, seeds ${WAR_SEEDS.join(', ')}; up to ${WAR_CHEST} cr each; the navy goes to the front in every case)\n`);
console.log('way'.padEnd(10), 'odds at first battle'.padEnd(22), 'wars won'.padEnd(10), 'cr spent'.padEnd(10), 'goodwill');
const base = way.none.odds / way.none.n, gain: Partial<Record<Way, number>> = {}, value: Partial<Record<Way, number>> = {};
for (const w of WAYS) {
  const x = way[w], o = x.odds / x.n;
  if (w !== 'none') { gain[w] = o - base; if (x.cost > 0) value[w] = (o - base) / (x.cost / x.n) * 100; }
  console.log(w.padEnd(10), `${Math.round(o * 100)}%${w === 'none' ? '' : ` (${o - base >= 0 ? '+' : ''}${Math.round((o - base) * 100)})`}`.padEnd(22), `${x.won}/${x.n}`.padEnd(10), String(Math.round(x.cost / x.n)).padEnd(10), (x.gw / x.n).toFixed(1));
}
const top = (m: Partial<Record<Way, number>>) => Object.entries(m).sort((a, b) => b[1] - a[1]) as [Way, number][];
const [g1, g2] = top(gain), [v1, v2] = top(value);
if (g1[1] > 1.35 * g2[1]) problems.push(`Raising forces by ${g1[0]} dominates: it adds ${Math.round(g1[1] * 100)} points of odds, against ${Math.round(g2[1] * 100)} for ${g2[0]} (limit 1.35x).`);
if (v1[1] > 1.35 * v2[1]) problems.push(`Raising forces by ${v1[0]} is by far the best value: ${v1[1].toFixed(1)} points of odds per 100 cr, against ${v2[1].toFixed(1)} for ${v2[0]} (limit 1.35x).`);
for (const w of ['navy', 'company', 'mercs'] as Way[]) if ((gain[w] ?? 0) <= 0) problems.push(`Raising forces by ${w} did not improve the odds.`);

console.log('\nConquest: a world taken in year 7, ceded at the peace, then held for twenty years with its garrison\n');
console.log('seed'.padEnd(6), 'world'.padEnd(12), 'people'.padEnd(8), 'paid you'.padEnd(10), 'garrison'.padEnd(10), 'goodwill'.padEnd(10), 'grudge'.padEnd(10), 'outcome');
let conquests = 0;
for (const seed of WAR_SEEDS) {
  const r = playConquest(seed);
  if (!r) continue;
  conquests++;
  console.log(String(seed).padEnd(6), r.world.padEnd(12), `${r.pop}m`.padEnd(8), `${r.paid} cr`.padEnd(10), `${r.garrison} cr`.padEnd(10), String(r.gw).padEnd(10), `${r.grudgeYears} yrs`.padEnd(10), r.lost ? 'broke away' : r.revenge ? 'held, after a war to take it back' : 'held');
  if (r.paid <= 0) problems.push(`The world conquered with seed ${seed} paid nothing: conquest should be a prize.`);
  if (r.garrison < 0.25 * r.paid || r.grudgeYears < 1) problems.push(`The world conquered with seed ${seed} cost little to hold (garrison ${r.garrison} cr against ${r.paid} cr paid, ${r.grudgeYears} years of grudge): conquest should be a burden too.`);
}
if (!conquests) problems.push('No conquest scenario could be played.');

if (problems.length) {
  console.error('\nBALANCE PROBLEMS:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log('\nBalance rules hold.');
