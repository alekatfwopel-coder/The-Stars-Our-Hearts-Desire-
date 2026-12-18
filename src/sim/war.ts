// Limited border wars over access to a member port. One active front, first side to two victories.
// Each force at the front answers to its own commander: the navy goes where you send it, levied crews fight
// hardest at home, company fleets will not fight the company's customers, and mercenaries follow the money.
import { BRANCHES } from './abroad';
import { avail, coll, dist, emit, fleetAt, hullStr, led, live, mercStr, militia, note, sys } from './core';
import { CO, YEAR } from './data';
import { napNotice, RIVALS, type Rival } from './neighbours';
import { EMPIRES, worldsOf } from './region';
import { rand } from './rng';
import type { CoId, GameState as G, Sys } from './types';

/** hired: companies whose fleets are under contract for this war. report: the last battle, force by force. */
export interface War { enemy: Rival; front: number; battle: number; wins: number; losses: number; hired: CoId[]; report: string[] }
export type ForceKind = 'navy' | 'levy' | 'company' | 'mercs' | 'militia';
/** One force at the front: who commands it, its strength, and why it fights (or doesn't). */
export interface Force { k: ForceKind; t: string; v: number; why: string }

/** Levied crews fight hardest for their own world, readily near home, and grudgingly far from it. */
export const LEVY_HOME = 1.5, LEVY_FAR = 0.5, LEVY_NEAR = 400;
/** Company fleets: a contract fee, the opinion they need to sign, and the opinion below which they sail home. */
export const ESCORT_COST = 60, ESCORT_OP = 40, ESCORT_QUIT = 25;

export const levyOf = (S: G, c: Sys) => (c.imp.levy ? c.pop * 0.05 * coll(S, c, 'levy') : 0);
/** A company fleet is sized by the company's wealth: 2, plus 1 per 200 cr in its coffers, up to 5. */
export const escortStr = (S: G, co: CoId) => Math.min(5, 2 + Math.max(0, S.co[co].cash) / 200);
/** Mercenaries stay loyal while you can pay: with your treasury in arrears, they sell their swords to the enemy. */
export const unpaid = (S: G) => avail(S) < 0;
export const truceDays = (S: G, id: Rival) => Math.max(0, (S.flags['peace_' + id] ?? 0) - S.day);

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
  g.relations = 0;
  S.war = { enemy: id, front: c.id, battle: S.day + YEAR, wins: 0, losses: 0, hired: [], report: [] };
  S.pets = S.pets.filter(p => p.p.realm !== id);
  const msg = `${incoming ? EMPIRES[id].short + ' challenged your tariffs' : 'You challenged ' + EMPIRES[id].short} at ${c.name}. First battle in 360 days.`;
  note(S, msg, 'bad'); emit(S, 'unrest', msg, c.id);
}

export function escortBlock(S: G, co: CoId) {
  const w = S.war, name = CO[co].short;
  if (!w) return 'Company fleets are hired only in wartime.';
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
  return { parts, ours, enemy, turncoats, navy: navyHere, odds: theirs ? ours / (ours + theirs) : 1 };
}

function settle(S: G, w: War, victory: boolean) {
  const g = S.neighbours[w.enemy], name = EMPIRES[w.enemy].short;
  if (victory) {
    const paid = Math.max(0, Math.min(g.cash, 150));
    g.cash -= paid; S.budget += paid;
    note(S, `${name} paid ${Math.round(paid)} cr in reparations. Five years of peace.`, 'good');
  } else {
    S.flags.indemnityUntil = Math.max(S.day, S.flags.indemnityUntil ?? 0) + 3 * YEAR;
    note(S, `Peace with ${name}. Three more years of indemnities at 40 cr a year. Five-year truce.`, 'bad');
  }
  g.relations = 25;
  S.flags['peace_' + w.enemy] = S.day + 5 * YEAR;
  S.war = null;
}

export function concede(S: G) {
  if (!S.war) return 'No active conflict.';
  settle(S, S.war, false);
}

export function battleStep(S: G) {
  const w = S.war;
  if (!w) return;
  const c = sys(S, w.front), g = S.neighbours[w.enemy];
  if (c.sec) { settle(S, w, false); return; }
  if (S.day < w.battle) return;
  const { parts, ours, navy, enemy, turncoats, odds } = forces(S, w);
  const won = rand(S) < odds;
  const lost = navy ? Math.min(S.fleet.ships.length, won ? 1 : 2) : 0;
  if (lost) S.fleet.ships.splice(0, lost);
  if (navy) S.foughtUntil = S.day + 60;
  g.ships = Math.max(0, enemy - (won ? 2 : navy ? 1 : 0));
  if (won) {
    w.wins++;
    if (navy) S.flags.navyWon = S.day + YEAR;
    led(S, c, 'Our port held against the invaders', 4);
  } else {
    w.losses++;
    if (navy) S.flags.navyLost = S.day + YEAR;
    c.raided = Math.max(c.raided, 0.35);
    led(S, c, 'Foreign forces sacked the port', -8);
  }
  // Worlds whose crews were sent to fight far from home resent it.
  if (navy) for (const s of live(S)) if (s.id !== c.id && levyOf(S, s) && dist(s, c) > LEVY_NEAR) led(S, s, `Our crews were sent to fight at ${c.name}, far from home`, -2);
  if (turncoats) { S.mercs.until = S.day; }
  for (const co of w.hired) if (S.co[co].op < ESCORT_QUIT) w.hired = w.hired.filter(x => x !== co);
  const fought = parts.filter(p => p.v > 0).map(p => `${p.t} ${p.v.toFixed(1)}`);
  w.report = [`${c.name} ${won ? 'held' : 'fell'} (day ${S.day}). Odds were ${Math.round(odds * 100)}%.`,
    ...parts.map(p => `${p.t}: ${p.v.toFixed(1)}. ${p.why}`),
    `${EMPIRES[w.enemy].short}: ${enemy} warships${turncoats ? ` and ${turncoats} turncoat mercenaries` : ''}.`,
    `Ships lost: ${lost} ours, ${enemy - g.ships} theirs.`];
  const msg = `${c.name} ${won ? 'held' : 'fell'}. ${fought.length ? fought.join(', ') : 'No forces'} (${ours.toFixed(1)}) against ${enemy}${turncoats ? ` and ${turncoats} turncoat mercenaries` : ''}. Ships lost: ${lost} ours, ${enemy - g.ships} theirs.`;
  note(S, msg, won ? 'good' : 'bad'); emit(S, 'unrest', msg, c.id);
  if (!g.ships || w.wins >= 2 || w.losses >= 2) settle(S, w, !g.ships || w.wins >= 2);
  else w.battle = S.day + 180;
}

export function borderThreat(S: G) {
  const rival = RIVALS.map(id => S.neighbours[id]).find(g => g.id !== 'choirs' &&
    g.relations <= 15 && g.ships >= 4 && g.cash >= 60 && !declarationBlock(S, g.id));
  if (rival && !declare(S, rival.id, true)) rival.cash -= 60;
}
