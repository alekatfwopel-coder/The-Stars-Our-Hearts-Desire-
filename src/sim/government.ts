// Politics at home: your government, its power blocs and its leader. You are the state, not the ruler. Each bloc
// supports or opposes you for reasons the game shows (blocPress), and their support is where your authority comes
// from (authPress). Leaders come and go; a new one favours a bloc of their own.
import { clamp, live, note, progE, sumP, totalDebt } from './core';
import { YEAR } from './data';
import { rand, pickIndex } from './rng';
import type { GameState as G, IndKey, Mode, Pressure } from './types';

export type GovType = 'monarchy';
export type BlocId = 'chancery' | 'navy' | 'families';
export interface Leader { name: string; born: number; lean: BlocId; since: number }
/** The player's government. blocs: each bloc's support for you, 0..100. */
export interface Regime { type: GovType; blocs: Record<BlocId, number>; leader: Leader }

export const GOV_TYPES: Record<GovType, { name: string; leader: string; desc: string; blocs: BlocId[] }> = {
  monarchy: {
    name: 'Bureaucratic monarchy', leader: 'Monarch',
    desc: 'A crowned head reigns; the Chancery governs in the crown\'s name. Monarchs reign for life, and each new one favours a bloc of their own.',
    blocs: ['chancery', 'navy', 'families'],
  },
};
export const BLOCS: Record<BlocId, { name: string; short: string; desc: string; many?: true }> = {
  chancery: { name: 'The Chancery', short: 'Chancery', desc: 'The bureaucracy that runs the state. It wants work: programs and state monopolies. Charters and open markets take work from it, and unrest it must police wears it down.' },
  navy: { name: 'The navy', short: 'Navy', desc: 'The admirals and their crews. They want a strong fleet, pirates kept down and victories, and resent mercenaries doing their work.' },
  families: { name: 'The old families', short: 'Old families', many: true, desc: 'The landed families of Hearth and the first colonies. They want the old colonies content, no favours for the Antar, and no debts they will be taxed to pay.' },
};

/** How far a bloc's support drifts back toward 50 each year. */
const DRIFT = 0.2;
/** Authority a year per 5 points of a bloc's support above or below 50. */
export const blocAuth = (s: number) => (s - 50) / 5;

const per = (m: Mode) => (m === 'state' ? 1 : m === 'charter' ? -0.5 : -1);
const ORIGINAL = [1, 2, 3];

/** Why a bloc's support for you is moving, per year. */
export function blocPress(S: G, b: BlocId): Pressure[] {
  const L: Pressure[] = [], s = S.regime.blocs[b], push = (t: string, v: number) => { if (Math.abs(v) >= 0.05) L.push({ t, v }); };
  push(s > 50 ? 'Settling back toward neutral' : 'Recovering toward neutral', (50 - s) * DRIFT);
  if (b === 'chancery') {
    const ks = Object.keys(S.ind) as IndKey[];
    push(`Industries it runs (${ks.filter((k) => S.ind[k] === 'state').length} state monopolies; charters and open markets take its work)`, ks.reduce((a, k) => a + per(S.ind[k]), 0));
    const n = Object.keys(S.progs).length;
    if (n) push(`${n} program${n > 1 ? 's' : ''} for it to run`, n);
    const unrest = live(S).filter((c) => c.gw < 25).length;
    if (unrest) push(`Unrest it must police (${unrest} colon${unrest > 1 ? 'ies' : 'y'})`, -Math.min(6, 2 * unrest));
    if (S.flags.council) push("Meridian's seat on your council", -5);
  }
  if (b === 'navy') {
    const n = S.fleet.ships.length;
    push(`A fleet of ${n} warship${n === 1 ? '' : 's'}`, clamp((n - 4) / 2, -3, 3));
    if (S.pir.str > 6) push('Pirates run free', -2);
    else if (S.pir.str < 3) push('Pirates kept down', 1);
    if (S.day < (S.flags.navyWon ?? -1)) push('A recent victory', 5);
    if (S.day < (S.flags.navyLost ?? -1)) push('A recent defeat', -5);
    if (S.mercs.str && S.day < S.mercs.until) push('Mercenaries doing its work', -2);
  }
  if (b === 'families') {
    const O = ORIGINAL.map((id) => S.sys[id]).filter((c) => c && c.k === 'col' && !c.sec);
    const avg = O.length ? O.reduce((a, c) => a + c.gw, 0) / O.length : 0;
    push(O.length ? `The old colonies' goodwill (${Math.round(avg)} on average)` : 'The old colonies are lost', O.length ? (avg - 55) / 4 : -8);
    if (S.flags.precedence) push('Precedence for House Ostrevan', -3);
    if (S.flags.tongue) push('The Antari tongue in the courts', -3);
    if (totalDebt(S) > 2 * Math.max(100, S.lastRev)) push('Debts they will be taxed to pay', -2);
  }
  return L;
}

/** Where your authority comes from, per year: the ordinary business of government, and each bloc's support. */
export function authPress(S: G): Pressure[] {
  const R = S.regime, L: Pressure[] = [{ t: 'The ordinary business of government', v: 10 }];
  for (const b of GOV_TYPES[R.type].blocs) {
    const fav = R.leader.lean === b, v = blocAuth(R.blocs[b]) * (fav ? 1.5 : 1), s = Math.round(R.blocs[b]);
    if (Math.abs(v) >= 0.5) L.push({ t: `${BLOCS[b].name} ${v >= 0 ? 'support' : 'oppose'}${BLOCS[b].many ? '' : 's'} you (support ${s})${fav ? `, and the ${GOV_TYPES[R.type].leader.toLowerCase()} listens to it` : ''}`, v: Math.round(v) });
  }
  if (S.day < S.flags.observerUntil) L.push({ t: 'Meridian council observer', v: -5 });
  const pr = Math.round(10 * progE(S, 'propaganda'));
  if (pr) L.push({ t: 'The Public information office', v: pr });
  return L;
}

const NAMES = ['Aurel', 'Ysolde', 'Cassian', 'Maren', 'Theodric', 'Isaura', 'Lucan', 'Severine', 'Odo', 'Liesl', 'Corvin', 'Annick'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
/** A new leader, from the seeded RNG. */
function newLeader(S: G, lean?: BlocId): Leader {
  const n = NAMES[pickIndex(S, NAMES.length)], ord = ROMAN[1 + pickIndex(S, 4)];
  const blocs = GOV_TYPES[S.regime.type].blocs;
  return { name: `${n} ${ord}`, born: S.day - (28 + Math.floor(rand(S) * 18)) * YEAR, lean: lean ?? blocs[pickIndex(S, blocs.length)], since: S.day };
}
export const age = (S: G, L: Leader) => Math.floor((S.day - L.born) / YEAR);
/** Whole years the current leader has reigned. */
export const reignYears = (S: G) => Math.floor((S.day - S.regime.leader.since) / YEAR);
/** The chance the leader dies at the end of this year. */
export const deathChance = (S: G) => { const a = age(S, S.regime.leader); return a >= 60 ? (a - 55) / 100 : 0; };
/** The chance an angry bloc stages a coup at the end of a year. */
export const COUP_CHANCE = 0.4;

/** The government you start with. */
export function startRegime(): Regime {
  return { type: 'monarchy', blocs: { chancery: 55, navy: 50, families: 55 }, leader: { name: 'Ysolde II', born: -58 * YEAR, lean: 'chancery', since: -11 * YEAR } };
}

/** Below this, a bloc may move against the leader. */
export const COUP_BELOW = 15;

/** At the year's close: blocs move, the old may die, and a bloc pushed too far may move against the leader. */
export function politicsYear(S: G) {
  const R = S.regime;
  for (const b of GOV_TYPES[R.type].blocs) R.blocs[b] = clamp(R.blocs[b] + sumP(blocPress(S, b)), 0, 100);
  const L = R.leader, dc = deathChance(S), reign = reignYears(S);
  if (dc && rand(S) < dc) {
    const heir = newLeader(S);
    R.leader = heir;
    for (const b of GOV_TYPES[R.type].blocs) R.blocs[b] += (50 - R.blocs[b]) / 3; // a new reign: everyone waits to see
    S.auth = Math.round(S.auth * 0.75);
    note(S, `${L.name} has died after ${reign} years on the throne. ${heir.name} succeeds, and favours ${BLOCS[heir.lean].name.replace(/^The /, 'the ')}. Authority falls by a quarter while the court settles.`, 'info');
    return;
  }
  const angry = GOV_TYPES[R.type].blocs.filter((b) => R.blocs[b] < COUP_BELOW && b !== L.lean).sort((x, y) => R.blocs[x] - R.blocs[y])[0];
  if (angry && rand(S) < COUP_CHANCE) {
    const usurper = newLeader(S, angry);
    R.leader = usurper;
    R.blocs[angry] = 60;
    S.auth = Math.max(0, S.auth - 20);
    note(S, `A palace coup: ${BLOCS[angry].name.replace(/^The /, 'the ')} deposed ${L.name} and crowned ${usurper.name}, who owes them everything. Authority −20.`, 'bad');
  }
}
