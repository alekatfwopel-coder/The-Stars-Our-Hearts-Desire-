// Politics at home: your government, its power blocs and its leader. You are the state, not the ruler. Each bloc
// supports or opposes you for reasons the game shows (blocPress), and their support is where your authority comes
// from (authPress). Leaders come and go; a new one favours a bloc of their own. There are two kinds of government:
// a monarchy (leaders reign for life; blocs pushed too far stage coups) and an assembly (a first minister chosen at
// elections every few years; blocs pushed too far bring the ministry down). Reform changes one into the other by
// consent; a revolution does it without.
import { clamp, isCo, live, note, progE, reviewed, runBy, sumP, totalDebt } from './core';
import { AUTH_MAX, REVIEW_MEMORY, YEAR } from './data';
import { CREED_AUTH, CREED_AUTH_MAX, creedCount } from './obligations';
import { annualTariffEffect, tariffLabel } from './tariffs';
import { COMMS } from './comms';
import { rand, pickIndex } from './rng';
import type { GameState as G, IndKey, Mode, Pressure, ProgKey } from './types';

export type GovType = 'monarchy' | 'assembly';
export type BlocId = 'chancery' | 'navy' | 'families' | 'merchants' | 'colonials';
export interface Leader { name: string; born: number; lean: BlocId; since: number }
/** The player's government. blocs: each bloc's support for you, 0..100 (blocs outside this type keep their last value).
 *  election: under an assembly, the day of the next election. */
export interface Regime { type: GovType; blocs: Record<BlocId, number>; leader: Leader; election?: number }

export const GOV_TYPES: Record<GovType, { name: string; leader: string; desc: string; blocs: BlocId[] }> = {
  monarchy: {
    name: 'Bureaucratic monarchy', leader: 'Monarch',
    desc: 'A crowned head reigns; the Chancery governs in the crown\'s name. Monarchs reign for life, and each new one favours a bloc of their own.',
    blocs: ['chancery', 'navy', 'families'],
  },
  assembly: {
    name: 'Constitutional assembly', leader: 'First minister',
    desc: 'The crown is a figurehead; an elected assembly holds the purse, and the first minister comes from the bloc that wins each election. Colonies send deputies, which pleases them. The Chancery serves the ministry rather than sitting in it. A bloc pushed too far brings the ministry down and forces an early election instead of a coup.',
    blocs: ['merchants', 'colonials', 'families'],
  },
};
export const BLOCS: Record<BlocId, { name: string; short: string; desc: string; many?: true }> = {
  chancery: { name: 'The Chancery', short: 'Chancery', desc: 'The bureaucracy that runs the state. It wants work: programs and state monopolies. Charters and open markets take work from it, and unrest it must police wears it down.' },
  navy: { name: 'The navy', short: 'Navy', desc: 'The admirals and their crews. They want a strong fleet, pirates kept down and victories, and resent mercenaries doing their work.' },
  merchants: { name: 'The merchant interest', short: 'Merchants', desc: 'Shipowners, traders and the investors behind the companies. They want open markets and charters rather than state monopolies, low tariffs and a treasury that pays its debts.' },
  colonials: { name: 'The colonial deputies', short: 'Colonials', many: true, desc: 'The members the colonies send to the assembly. They speak for every colony\'s goodwill, and against head taxes and levies laid on them.' },
  families: { name: 'The old families', short: 'Old families', many: true, desc: 'The landed families of Hearth and the first colonies. They want the old colonies content, no favours for the Antar, and no debts they will be taxed to pay.' },
};

/** The merchant interest tolerates a profits tax up to this rate; the Chancery likes collecting one at least this high. */
export const COTAX_FREE = 10;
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
    const n = runBy(S, 'bureau').length, out = Object.keys(S.progs).length - n;
    if (n) push(`${n} program${n > 1 ? 's' : ''} for it to run`, n);
    if (out) push(`${out} program${out > 1 ? 's' : ''} handed to companies or the colonies`, -0.5 * out);
    const rv = reviewed(S).length;
    if (rv) push(`Reviews that cut its offices (${rv} in the last ${REVIEW_MEMORY} years)`, -2 * rv);
    const unrest = live(S).filter((c) => c.gw < 25).length;
    if (unrest) push(`Unrest it must police (${unrest} colon${unrest > 1 ? 'ies' : 'y'})`, -Math.min(6, 2 * unrest));
    if (S.flags.council) push("Meridian's seat on your council", -5);
    if (S.comms === 'censor') push('The state relays it runs', 1);
    if (S.mint === 'state') push('The state mint it runs', 1);
    if (S.cotax >= COTAX_FREE) push('A profits tax for it to collect', 1);
  }
  if (b === 'navy') {
    const n = S.fleet.ships.length;
    push(`A fleet of ${n} warship${n === 1 ? '' : 's'}`, clamp((n - 4) / 2, -3, 3));
    if (S.pir.str > 6) push('Pirates run free', -2);
    else if (S.pir.str < 3) push('Pirates kept down', 1);
    if (S.day < (S.flags.navyWon ?? -1)) push('A recent victory', 5);
    if (S.day < (S.flags.navyLost ?? -1)) push('A recent defeat', -5);
    if (S.mercs.str && S.day < S.mercs.until) push('Mercenaries doing its work', -2);
    if (S.fuel === 'state') push('The fuel depots it runs', 1);
  }
  if (b === 'families') {
    const O = ORIGINAL.map((id) => S.sys[id]).filter((c) => c && c.k === 'col' && !c.sec);
    const avg = O.length ? O.reduce((a, c) => a + c.gw, 0) / O.length : 0;
    push(O.length ? `The old colonies' goodwill (${Math.round(avg)} on average)` : 'The old colonies are lost', O.length ? (avg - 55) / 4 : -8);
    if (S.flags.precedence) push('Precedence for House Ostrevan', -3);
    if (S.flags.tongue) push('The Antari tongue in the courts', -3);
    if (totalDebt(S) > 2 * Math.max(100, S.lastRev)) push('Debts they will be taxed to pay', -2);
  }
  if (b === 'merchants') {
    const ks = Object.keys(S.ind) as IndKey[];
    push(`Who runs the industries (${ks.filter((k) => S.ind[k] !== 'state').length} open or chartered)`, ks.reduce((a, k) => a - per(S.ind[k]), 0));
    push(tariffLabel(S), annualTariffEffect(S, rate => -Math.max(0, rate - 15)) / 5);
    if (S.defaulted >= 0 && S.day - S.defaulted < 5 * YEAR) push('A default on the treasury\'s debts', -5);
    if (S.comms !== 'company') push(S.comms === 'free' ? 'News flows freely' : 'Censored relays', S.comms === 'free' ? 1 : -2);
    if (S.mint === 'open') push('Private banks', 1);
    if (S.fuel !== 'company') push(S.fuel === 'open' ? 'An open fuel market' : 'Fuel rationed at state depots', S.fuel === 'open' ? 1 : -1);
    if (S.infl >= 0.5) push(`Inflation ${Math.round(S.infl * 10) / 10}%`, -S.infl / 5);
    const ct = (Object.keys(S.progs) as ProgKey[]).filter((k) => isCo(S.progs[k]!.run)).length;
    if (ct) push(`Program contracts for the companies (${ct})`, Math.min(1.5, 0.5 * ct));
    if (S.cotax > COTAX_FREE) push(`Profits tax at ${S.cotax}%`, -(S.cotax - COTAX_FREE) / 5);
  }
  if (b === 'colonials') {
    const lv = live(S), avg = lv.length ? lv.reduce((a, c) => a + c.gw, 0) / lv.length : 0;
    push(`The colonies' goodwill (${Math.round(avg)} on average)`, (avg - 55) / 4);
    const n = lv.reduce((a, c) => a + (c.imp.head ? 1 : 0) + (c.imp.levy ? 1 : 0), 0);
    if (n) push(`Head taxes and levies laid on colonies (${n})`, -Math.min(5, n));
    const gr = runBy(S, 'grants').length;
    if (gr) push(`Programs the colonies run on grants (${gr})`, Math.min(1.5, 0.5 * gr));
  }
  return L;
}

/** Where your authority comes from, per year: the ordinary business of government, and each bloc's support. */
export function authPress(S: G): Pressure[] {
  const R = S.regime, L: Pressure[] = [{ t: 'The ordinary business of government', v: 10 }];
  for (const b of GOV_TYPES[R.type].blocs) {
    const fav = R.leader.lean === b, v = blocAuth(R.blocs[b]) * (fav ? 1.5 : 1), s = Math.round(R.blocs[b]);
    if (Math.abs(v) >= 0.5) L.push({ t: `${BLOCS[b].name} ${v >= 0 ? 'support' : 'oppose'}${BLOCS[b].many ? '' : 's'} you (support ${s})${fav ? (R.type === 'assembly' ? ', and the ministry is its own' : `, and the ${GOV_TYPES[R.type].leader.toLowerCase()} listens to it`) : ''}`, v: Math.round(v) });
  }
  const cr = creedCount(S);
  if (cr) L.push({ t: `The official creed taught in ${cr} colon${cr > 1 ? 'ies' : 'y'}`, v: Math.min(CREED_AUTH_MAX, cr * CREED_AUTH) });
  if (COMMS[S.comms].auth) L.push({ t: 'Control of the news (state relays)', v: COMMS[S.comms].auth });
  if (S.mint === 'state') L.push({ t: 'You coin the money (state mint)', v: 1 });
  if (S.day < S.flags.observerUntil) L.push({ t: 'Meridian council observer', v: -5 });
  const pr = Math.round(10 * progE(S, 'propaganda'));
  if (pr) L.push({ t: 'The Public information office', v: pr });
  return L;
}

const SURNAMES = ['Vey', 'Halloran', 'Ashdown', 'Marchetti', 'Okafor', 'Strand', 'Ilyin', 'Barrow', 'Teague', 'Moreau'];
const NAMES = ['Aurel', 'Ysolde', 'Cassian', 'Maren', 'Theodric', 'Isaura', 'Lucan', 'Severine', 'Odo', 'Liesl', 'Corvin', 'Annick'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
/** A new leader, from the seeded RNG. */
function newLeader(S: G, lean?: BlocId): Leader {
  const blocs = GOV_TYPES[S.regime.type].blocs;
  const name = S.regime.type === 'assembly' ? SURNAMES[pickIndex(S, SURNAMES.length)] : `${NAMES[pickIndex(S, NAMES.length)]} ${ROMAN[1 + pickIndex(S, 4)]}`;
  return { name, born: S.day - (28 + Math.floor(rand(S) * 18)) * YEAR, lean: lean ?? blocs[pickIndex(S, blocs.length)], since: S.day };
}
export const age = (S: G, L: Leader) => Math.floor((S.day - L.born) / YEAR);
/** Whole years the current leader has reigned. */
export const reignYears = (S: G) => Math.floor((S.day - S.regime.leader.since) / YEAR);
/** The chance the leader dies at the end of this year. First ministers leave office at elections, not by dying. */
export const deathChance = (S: G) => { const a = age(S, S.regime.leader); return S.regime.type === 'monarchy' && a >= 60 ? (a - 55) / 100 : 0; };
/** Years between elections under an assembly. */
export const TERM = 5;
/** Authority a reform costs. */
export const REFORM_COST = 60;
/** Below this average support across its blocs, a government may fall to revolution. */
export const REVOLT_BELOW = 25;
/** The chance an angry bloc stages a coup at the end of a year. */
export const COUP_CHANCE = 0.4;

/** The government you start with. */
export function startRegime(): Regime {
  return { type: 'monarchy', blocs: { chancery: 55, navy: 50, families: 55, merchants: 50, colonials: 50 }, leader: { name: 'Ysolde II', born: -58 * YEAR, lean: 'chancery', since: -11 * YEAR } };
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
  const T = GOV_TYPES[R.type], avg = T.blocs.reduce((a, b) => a + R.blocs[b], 0) / T.blocs.length;
  if (avg < REVOLT_BELOW && rand(S) < 0.5) { revolution(S); return; }
  if (R.type === 'assembly') {
    const angry = T.blocs.find((b) => R.blocs[b] < COUP_BELOW);
    if (angry && S.day - L.since >= 2 * YEAR && S.day < R.election! - YEAR) {
      S.auth = Math.max(0, S.auth - 10);
      note(S, `${BLOCS[angry].name} voted down ${L.name}'s ministry. An early election follows. Authority −10.`, 'bad');
      election(S);
    } else if (S.day >= R.election!) election(S);
    return;
  }
  const angry = T.blocs.filter((b) => R.blocs[b] < COUP_BELOW && b !== L.lean).sort((x, y) => R.blocs[x] - R.blocs[y])[0];
  if (angry && rand(S) < COUP_CHANCE) {
    const usurper = newLeader(S, angry);
    R.leader = usurper;
    R.blocs[angry] = 60;
    S.auth = Math.max(0, S.auth - 20);
    note(S, `A palace coup: ${BLOCS[angry].name.replace(/^The /, 'the ')} deposed ${L.name} and crowned ${usurper.name}, who owes them everything. Authority −20.`, 'bad');
  }
}

/** An election under an assembly: the bloc with the most support, give or take the campaign, forms the ministry. A
 *  strong winner brings a mandate: authority. */
export function election(S: G) {
  const R = S.regime, T = GOV_TYPES[R.type], old = R.leader;
  const score = T.blocs.map((b) => [b, R.blocs[b] + rand(S) * 20] as const).sort((x, y) => y[1] - x[1]);
  const win = score[0][0];
  R.leader = newLeader(S, win);
  R.election = S.day + TERM * YEAR;
  const mandate = Math.round(clamp((R.blocs[win] - 40) / 2, 0, 15));
  S.auth = clamp(S.auth + mandate, 0, AUTH_MAX);
  note(S, `Election: ${BLOCS[win].name.replace(/^The /, 'the ')} won, and ${R.leader.name} forms a ministry${old.name === R.leader.name ? ' again' : `, succeeding ${old.name}`}.${mandate ? ` Their mandate brings ${mandate} authority.` : ''}`, 'info');
}

/** Switch the government to another type. Blocs that are new to it start at 50; the new leader is chosen as that type
 *  chooses (an election, or a crowning). */
function become(S: G, type: GovType) {
  const R = S.regime, was = GOV_TYPES[R.type].blocs;
  R.type = type;
  for (const b of GOV_TYPES[type].blocs) if (!was.includes(b)) R.blocs[b] = 50;
  if (type === 'assembly') election(S);
  else { delete R.election; R.leader = newLeader(S, 'chancery'); }
}

/** Why you can't reform the government now, or undefined if you can. */
export function reformBlock(S: G): string | undefined {
  if (S.auth < REFORM_COST) return `Reform takes ${REFORM_COST} authority.`;
  if (S.war) return 'Not while at war.';
  if (S.regime.type === 'assembly' && S.regime.blocs.families < 60) return 'Restoring the crown needs the old families behind you (support 60 or more).';
  return undefined;
}
/** Constitutional reform, by consent: a monarch grants a constitution, or an assembly votes the crown its powers back. */
export function reform(S: G): string | undefined {
  const no = reformBlock(S);
  if (no) return no;
  S.auth -= REFORM_COST;
  const from = S.regime.type, to: GovType = from === 'monarchy' ? 'assembly' : 'monarchy', L = S.regime.leader;
  if (to === 'assembly') S.regime.blocs.chancery = Math.max(0, S.regime.blocs.chancery - 15); // it loses its hold on the state
  become(S, to);
  note(S, to === 'assembly' ? `${L.name} granted a constitution. An assembly now holds the purse, with ${S.regime.leader.name} as first minister. The crown remains, as a figurehead.` : `The assembly voted the crown its old powers back and dissolved itself. ${S.regime.leader.name} reigns.`, 'info');
  return undefined;
}

/** A government that has lost the backing of its blocs falls, and the other kind takes its place. */
function revolution(S: G) {
  const from = S.regime.type, L = S.regime.leader;
  become(S, from === 'monarchy' ? 'assembly' : 'monarchy');
  for (const b of GOV_TYPES[S.regime.type].blocs) S.regime.blocs[b] = 50;
  S.auth = Math.min(S.auth, 20);
  note(S, from === 'monarchy' ? `Revolution: with no bloc left behind the crown, ${L.name} was forced to accept a constitution. ${S.regime.leader.name} leads the first ministry. Authority falls to 20 at most.`
    : `Revolution: with no bloc left behind the assembly, the navy and the Chancery dissolved it and crowned ${S.regime.leader.name}. Authority falls to 20 at most.`, 'bad');
}
