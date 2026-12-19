// Limited border wars over access to a member port. One active front, first side to two victories.
// Each force at the front answers to its own commander: the navy goes where you send it, levied crews fight
// hardest at home, company fleets will not fight the company's customers, and mercenaries follow the money.
import { BRANCHES } from './abroad';
import { avail, coll, dist, emit, fleetAt, hullStr, led, live, mercStr, militia, note, sys, present } from './core';
import { CO, YEAR } from './data';
import { relPress } from './diplomacy';
import { annex, assaultTarget, defenders, GARRISON_COST, recallNavy } from './conquest';
import { addPetition } from './petitions';
import { GRUDGE_YEARS, grudge, napNotice, RIVALS, tariffOnYou, type Government, type Rival } from './neighbours';
import { EMPIRES, worldsOf } from './region';
import { rand } from './rng';
import type { CoId, GameState as G, Sys } from './types';

/**
 * hired: companies whose fleets are under contract for this war. report: the last battle, force by force.
 * cause: the grievances the war was declared over. demand: what the enemy will exact if you lose.
 * held: its worlds your navy has taken, which it may cede at the peace.
 */
export interface War { enemy: Rival; front: number; battle: number; wins: number; losses: number; hired: CoId[]; report: string[]; cause: string[]; demand: Demand; held: number[]; since: number }
/** What a victorious enemy exacts: indemnities, or (if your tariff was its grievance) a cap on your tariff. */
export type Demand = 'indemnity' | 'tariff';
/** Indemnities: 40 cr a year for three years. A tariff cap: your tariff no higher than 10% for five years. */
export const INDEMNITY = 40, INDEMNITY_YEARS = 3, PEACE_TARIFF = 10, PEACE_TARIFF_YEARS = 5;
/** A victor's terms: reparations up to 150 cr, or its tariff on your goods waived for ten years, or a generous peace. */
export const REPARATIONS = 150, WAIVER_YEARS = 10, GENEROUS_RELATIONS = 50;
export const TRUCE_YEARS = 5;
export const WAR_AT = 15, WAR_WARN = 25, WAR_SHIPS = 4, WAR_CASH = 60;
export type ForceKind = 'navy' | 'levy' | 'company' | 'mercs' | 'militia';
/** One force at the front: who commands it, its strength, and why it fights (or doesn't). */
export interface Force { k: ForceKind; t: string; v: number; why: string }

/** Levied crews fight hardest for their own world, readily near home, and grudgingly far from it. */
export const LEVY_HOME = 1.5, LEVY_FAR = 0.5, LEVY_NEAR = 400;
/** Company fleets: a contract fee, the opinion they need to sign, and the opinion below which they sail home. */
export const ESCORT_COST = 60, ESCORT_OP = 40, ESCORT_QUIT = 25;

export const levyOf = (S: G, c: Sys) => (c.imp.levy ? c.pop * 0.05 * coll(S, c, 'levy') : 0);
/** A company fleet is sized by the company's wealth: 2, plus 1 per 200 cr in its coffers, up to 5. */
export const escortStr = (S: G, co: CoId) => Math.min(5, 2 + Math.max(0, S.co[co].cash) / 200) * CO[co].fleet;
/** Mercenaries stay loyal while you can pay: with your treasury in arrears, they sell their swords to the enemy. */
export const unpaid = (S: G) => avail(S) < 0;
export const truceDays = (S: G, id: Rival) => Math.max(0, (S.flags['peace_' + id] ?? 0) - S.day);
/** Your tariff may go no higher than this while a lost war's terms last. */
export const tariffCap = (S: G) => (S.day < (S.flags.tariffCapUntil ?? 0) ? PEACE_TARIFF : 30);
/** Its tariff on your goods is waived while a won war's terms last. */
export const waived = (S: G, id: Rival) => S.day < (S.flags['waive_' + id] ?? 0);

const minus = (v: number) => String(v).replace('-', '−');
/**
 * What a government holds against you, worst first: the standing causes that lower its relations every year
 * (weighed as five years of them) and the wrongs it remembers from the last ten years. These are its reasons for war.
 */
export function grievances(S: G, g: Government) {
  const L = [
    ...relPress(S, g).filter(p => p.v < 0 && !p.t.startsWith('Drifts')).map(p => ({ t: `${p.t} (${minus(p.v)} a year)`, w: p.v * 5, tariff: p.t.includes('tariff') })),
    ...g.grudges.filter(x => S.day - x.day < GRUDGE_YEARS * YEAR).map(x => ({ t: `${x.t} (${minus(x.v)}, year ${Math.floor(x.day / YEAR) + 1})`, w: x.v, tariff: false })),
  ];
  return L.sort((a, b) => a.w - b.w).slice(0, 3);
}
const causeOf = (S: G, g: Government) => { const L = grievances(S, g); return L.length ? L.map(x => x.t) : [`Its old distrust of you (relations ${Math.round(g.relations)})`]; };

/** A warning while a government is near war with you: how close, what it needs, and what it would fight over. */
export function warRisk(S: G, g: Government) {
  if (g.id === 'choirs' || S.war?.enemy === g.id || g.relations > WAR_WARN || declarationBlock(S, g.id)) return;
  const ready = g.ships >= WAR_SHIPS && g.cash >= WAR_CASH;
  return `${g.relations <= WAR_AT ? 'Ready to go to war' : `Goes to war at ${WAR_AT} relations`}${ready ? '' : ` once it has ${WAR_SHIPS} warships and ${WAR_CASH} cr`}, over: ${causeOf(S, g).join('; ')}.`;
}
/** What the enemy will exact if you lose or concede. */
export const demandText = (w: War) => w.demand === 'tariff'
  ? `your tariff capped at ${PEACE_TARIFF}% for ${PEACE_TARIFF_YEARS} years`
  : `${INDEMNITY} cr a year for ${INDEMNITY_YEARS} years`;

export function frontier(S: G, id: Rival) {
  const capital = worldsOf(id).find(w => w.cap)!;
  return live(S).sort((a,b) => dist(a, capital) - dist(b, capital))[0];
}

export function declarationBlock(S: G, id: Rival) {
  if (!RIVALS.includes(id)) return 'Unknown empire.';
  if (S.war) return 'A campaign is already under way.';
  if (S.neighbours[id].treaty) return 'Leave the trade treaty first.';
  if (S.neighbours[id].nap) return 'Give notice on the non-aggression pact first.';
  if (napNotice(S, id)) return `The non-aggression pact runs ${napNotice(S, id)} more days.`;
  if (truceDays(S, id)) return `Truce for ${truceDays(S, id)} days.`;
  if (!frontier(S, id)) return 'No member port remains.';
}

export function declare(S: G, id: Rival, incoming = false) {
  const why = declarationBlock(S, id);
  if (why) return why;
  if (!incoming) {
    if (S.auth < 20 || avail(S) < 60) return 'Mobilisation needs 20 authority and 60 cr.';
    S.auth -= 20; S.spent += 60;
  }
  const g = S.neighbours[id], c = frontier(S, id);
  const cause = incoming ? causeOf(S, g) : [`You challenged ${EMPIRES[id].short}`];
  const demand: Demand = incoming && S.tariff > PEACE_TARIFF && grievances(S, g).some(x => x.tariff) ? 'tariff' : 'indemnity';
  g.relations = 0;
  S.war = { enemy: id, front: c.id, battle: S.day + YEAR, wins: 0, losses: 0, hired: [], report: [], cause, demand, held: [], since: S.day };
  S.pets = S.pets.filter(p => p.p.realm !== id);
  const msg = incoming ? `${EMPIRES[id].short} goes to war at ${c.name}. Its grievance: ${cause[0]}. First battle in 360 days.` : `You challenged ${EMPIRES[id].short} at ${c.name}. First battle in 360 days.`;
  note(S, msg, 'bad'); emit(S, 'unrest', msg, c.id);
}

export function escortBlock(S: G, co: CoId) {
  const w = S.war, name = CO[co].short;
  if (!w) return 'Company fleets are hired only in wartime.';
  if (!present(S, co)) return `${name} has no office in your realm.`;
  if (w.hired.includes(co)) return `${name} ships are already under contract.`;
  if (BRANCHES[co].where.includes(w.enemy)) return `${name} trades in ${EMPIRES[w.enemy].short} and will not fight its customers.`;
  if (S.co[co].op < ESCORT_OP) return `${name} will not risk its ships for you below ${ESCORT_OP} opinion.`;
  if (avail(S) < ESCORT_COST) return `A contract costs ${ESCORT_COST} cr.`;
}

export function hireEscort(S: G, co: CoId) {
  const why = escortBlock(S, co);
  if (why) return why;
  S.spent += ESCORT_COST; S.co[co].cash += ESCORT_COST;
  S.war!.hired.push(co);
  return `${CO[co].short} ships sail for ${sys(S, S.war!.front).name} under contract until the peace.`;
}

/** Every force that would fight the next battle, with its commander's reasons. */
export function forces(S: G, w: War) {
  const at = assaultTarget(S);
  if (at) return assaultForces(S, w, at);
  const c = sys(S, w.front), parts: Force[] = [];
  const navyHere = fleetAt(S) === c.id && S.day >= S.foughtUntil;
  const moved = fleetAt(S) === c.id ? 'still repairing after its last fight' : 'not at the front';
  parts.push({ k: 'navy', t: `Navy (${S.fleet.ships.length} warships)`, v: navyHere ? hullStr(S) : 0, why: navyHere ? 'Under your admirals.' : `Fights only where you send it: ${moved}.` });
  const home = levyOf(S, c) * LEVY_HOME;
  if (home) parts.push({ k: 'levy', t: `${c.name} levy`, v: home, why: 'Defending their own homes, half as fierce again.' });
  let near = 0, far = 0;
  for (const s of live(S)) if (s.id !== c.id) { const l = levyOf(S, s); if (dist(s, c) <= LEVY_NEAR) near += l; else far += l; }
  if (near + far) parts.push({ k: 'levy', t: 'Levied crews from other worlds', v: navyHere ? near + far * LEVY_FAR : 0,
    why: navyHere ? `They serve aboard the navy. Crews from worlds farther than ${LEVY_NEAR} away fight at half heart.` : 'They serve aboard the navy, which is not here.' });
  for (const co of w.hired) {
    const quit = S.co[co].op < ESCORT_QUIT;
    parts.push({ k: 'company', t: `${CO[co].short} fleet`, v: quit ? 0 : escortStr(S, co), why: quit ? `Its captains will not fight for a government it trusts this little (opinion below ${ESCORT_QUIT}).` : 'Under contract until the peace, sized by its wealth.' });
  }
  const m = mercStr(S), turn = m && unpaid(S);
  if (m) parts.push({ k: 'mercs', t: 'Mercenaries', v: turn ? 0 : m, why: turn ? 'Your treasury is in arrears: they will fight for the enemy.' : 'Loyal while you can pay.' });
  const mil = militia(S, c);
  if (mil) parts.push({ k: 'militia', t: `${c.name} militia`, v: mil, why: 'Armed colonists, defending their own port.' });
  const sum = (ks: ForceKind[]) => parts.filter(p => ks.includes(p.k)).reduce((a, p) => a + p.v, 0);
  const ours = sum(['navy', 'levy', 'company', 'mercs', 'militia']), turncoats = turn ? m : 0;
  const enemy = S.neighbours[w.enemy].ships, theirs = enemy + turncoats;
  return { parts, ours, enemy, turncoats, navy: navyHere, odds: theirs ? ours / (ours + theirs) : 1, at: null as Sys | null, defence: 0 };
}

/** Forces when the navy stands at an enemy world: an assault, where only the navy, its crews and mercenaries fight. */
function assaultForces(S: G, w: War, s: Sys) {
  const parts: Force[] = [], ready = S.day >= S.foughtUntil;
  parts.push({ k: 'navy', t: `Navy (${S.fleet.ships.length} warships)`, v: ready ? hullStr(S) : 0, why: ready ? `Carrying the war to ${s.name}.` : 'Still repairing after its last fight.' });
  let near = 0, far = 0;
  for (const x of live(S)) { const l = levyOf(S, x); if (dist(x, s) <= LEVY_NEAR) near += l; else far += l; }
  if (near + far) parts.push({ k: 'levy', t: 'Levied crews', v: ready ? near + far * LEVY_FAR : 0, why: `Aboard the navy, far from their own homes: crews from worlds farther than ${LEVY_NEAR} away fight at half heart.` });
  for (const co of w.hired) parts.push({ k: 'company', t: `${CO[co].short} fleet`, v: 0, why: 'Contracted to guard your port, not to invade.' });
  const m = mercStr(S), turn = m && unpaid(S);
  if (m) parts.push({ k: 'mercs', t: 'Mercenaries', v: turn ? 0 : m, why: turn ? 'Your treasury is in arrears: they will fight for the enemy.' : 'They go where they are paid to go.' });
  const ours = parts.reduce((a, p) => a + p.v, 0), turncoats = turn ? m : 0, defence = defenders(s);
  const enemy = S.neighbours[w.enemy].ships, theirs = enemy + defence + turncoats;
  return { parts, ours, enemy, turncoats, navy: ready, odds: ours / Math.max(0.01, ours + theirs), at: s as Sys | null, defence };
}

/** The war ends: 'won' sends the enemy's plea for peace to your desk, 'lost' imposes its demand, 'white' ends it without terms. */
function settle(S: G, w: War, end: 'won' | 'lost' | 'white') {
  const g = S.neighbours[w.enemy], name = EMPIRES[w.enemy].short;
  g.relations = 25;
  S.flags['peace_' + w.enemy] = S.day + TRUCE_YEARS * YEAR;
  S.war = null;
  recallNavy(S);
  if (end === 'won') {
    addPetition(S, 'peace', { realm: w.enemy, ids: [...w.held] });
    note(S, `${name} sues for peace. Choose your terms. Five-year truce.`, 'good');
  } else if (end === 'white') {
    note(S, `Peace with ${name} without terms. Five-year truce.`);
  } else if (w.demand === 'tariff') {
    S.flags.tariffCapUntil = S.day + PEACE_TARIFF_YEARS * YEAR;
    S.tariff = Math.min(S.tariff, PEACE_TARIFF);
    note(S, `Peace with ${name} on its terms: your tariff may not exceed ${PEACE_TARIFF}% for ${PEACE_TARIFF_YEARS} years. Five-year truce.`, 'bad');
  } else {
    S.flags.indemnityUntil = Math.max(S.day, S.flags.indemnityUntil ?? 0) + INDEMNITY_YEARS * YEAR;
    note(S, `Peace with ${name} on its terms: ${INDEMNITY} cr a year in indemnities for ${INDEMNITY_YEARS} more years. Five-year truce.`, 'bad');
  }
}

/** The terms a beaten enemy offers: you choose one. */
export function peaceTerms(S: G, id: Rival, held: number[] = []) {
  const g = S.neighbours[id], paid = Math.max(0, Math.min(g.cash, REPARATIONS)), t = tariffOnYou(S, g);
  const cede = held.filter(i => S.sys[i].k === 'foreign' && S.sys[i].owner === id), names = cede.map(i => S.sys[i].name).join(' and ');
  return [
    { l: 'Reparations', h: `${Math.round(paid)} cr now. It will remember paying.`, f: () => {
      g.cash -= paid; S.budget += paid; grudge(S, g, 'Paid you reparations', -10);
      note(S, `${EMPIRES[id].short} paid ${Math.round(paid)} cr in reparations.`, 'good'); } },
    { l: 'Free trade', h: `Its ${t}% tariff on your goods waived for ${WAIVER_YEARS} years. It will remember giving it up.`, f: () => {
      S.flags['waive_' + id] = S.day + WAIVER_YEARS * YEAR; grudge(S, g, 'Gave up its tariff on your goods', -10);
      note(S, `${EMPIRES[id].short} waives its tariff on your goods for ${WAIVER_YEARS} years.`, 'good'); } },
    { l: 'A generous peace', h: `No payment. Relations ${GENEROUS_RELATIONS} and a non-aggression pact.`, f: () => {
      g.relations = GENEROUS_RELATIONS; g.nap = true; delete S.flags['napEnd_' + id];
      note(S, `A generous peace with ${EMPIRES[id].short}: a non-aggression pact, and relations ${GENEROUS_RELATIONS}.`, 'good'); } },
    ...(cede.length ? [{ l: `Cede ${names}`, h: `${cede.length > 1 ? 'They join' : 'It joins'} your realm with ${Math.round(cede.reduce((a, i) => a + S.sys[i].pop, 0))} million people who did not choose you: a garrison (${GARRISON_COST} cr a year each), a hostile compact, and a grudge for as long as you hold ${cede.length > 1 ? 'them' : 'it'}.`,
      f: () => { for (const i of cede) annex(S, i); } }] : []),
  ];
}

/** Why the enemy won't make peace without terms, if it won't: it must not be winning, nor favoured in the next battle. */
export function peaceBlock(S: G) {
  const w = S.war;
  if (!w) return 'No active conflict.';
  if (w.losses > w.wins) return `${EMPIRES[w.enemy].short} is winning, and wants its terms: ${demandText(w)}.`;
  if (w.losses === w.wins && forces(S, w).odds < 0.5) return `${EMPIRES[w.enemy].short} expects to win the next battle, and wants its terms: ${demandText(w)}.`;
}
export function offerPeace(S: G) {
  const why = peaceBlock(S);
  if (why) return why;
  settle(S, S.war!, 'white');
}

export function concede(S: G) {
  if (!S.war) return 'No active conflict.';
  settle(S, S.war, 'lost');
}

export function battleStep(S: G) {
  const w = S.war;
  if (!w) return;
  const c = sys(S, w.front), g = S.neighbours[w.enemy];
  if (c.sec) { settle(S, w, 'lost'); return; }
  if (S.day < w.battle) return;
  const { parts, ours, navy, enemy, turncoats, odds, at, defence } = forces(S, w);
  const won = rand(S) < odds, place = at ?? c;
  const lost = navy ? Math.min(S.fleet.ships.length, won ? 1 : 2) : 0;
  if (lost) S.fleet.ships.splice(0, lost);
  if (navy) S.foughtUntil = S.day + 60;
  g.ships = Math.max(0, enemy - (won ? 2 : navy ? 1 : 0));
  if (won) {
    w.wins++;
    if (navy) S.flags.navyWon = S.day + YEAR;
    if (at) w.held.push(at.id);
    else led(S, c, 'Our port held against the invaders', 4);
  } else {
    w.losses++;
    if (navy) S.flags.navyLost = S.day + YEAR;
    if (!at) { c.raided = Math.max(c.raided, 0.35); led(S, c, 'Foreign forces sacked the port', -8); }
  }
  // Worlds whose crews were sent to fight far from home resent it.
  if (navy) for (const s of live(S)) if (s.id !== place.id && levyOf(S, s) && dist(s, place) > LEVY_NEAR) led(S, s, `Our crews were sent to fight at ${place.name}, far from home`, -2);
  if (turncoats) { S.mercs.until = S.day; }
  for (const co of w.hired) if (S.co[co].op < ESCORT_QUIT) w.hired = w.hired.filter(x => x !== co);
  const fought = parts.filter(p => p.v > 0).map(p => `${p.t} ${p.v.toFixed(1)}`);
  const outcome = at ? (won ? `${at.name} taken` : `The assault on ${at.name} failed`) : `${c.name} ${won ? 'held' : 'fell'}`;
  const them = `${enemy} warships${at ? ` and ${defence.toFixed(1)} of ${at.name}'s defenders` : ''}${turncoats ? ` and ${turncoats} turncoat mercenaries` : ''}`;
  w.report = [`${outcome} (day ${S.day}). Odds were ${Math.round(odds * 100)}%.`,
    ...parts.map(p => `${p.t}: ${p.v.toFixed(1)}. ${p.why}`),
    `${EMPIRES[w.enemy].short}: ${them}.`,
    `Ships lost: ${lost} ours, ${enemy - g.ships} theirs.`];
  const msg = `${outcome}. ${fought.length ? fought.join(', ') : 'No forces'} (${ours.toFixed(1)}) against ${them}. Ships lost: ${lost} ours, ${enemy - g.ships} theirs.`;
  note(S, msg, won ? 'good' : 'bad'); emit(S, 'unrest', msg, place.id);
  if (!g.ships || w.wins >= 2 || w.losses >= 2) settle(S, w, !g.ships || w.wins >= 2 ? 'won' : 'lost');
  else w.battle = S.day + 180;
}

export function borderThreat(S: G) {
  const rival = RIVALS.map(id => S.neighbours[id]).find(g => g.id !== 'choirs' &&
    g.relations <= WAR_AT && g.ships >= WAR_SHIPS && g.cash >= WAR_CASH && !declarationBlock(S, g.id));
  if (rival && !declare(S, rival.id, true)) rival.cash -= WAR_CASH;
}
