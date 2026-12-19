// Local assemblies can finance small projects. A richer governor can invite a patron instead.
// Governors serve terms: when one ends you reappoint the governor or choose among three candidates, and a colony that
// chooses its own governor holds an election.
import { CO, GOV_NAMES, office, TRAIT, YEAR } from './data';
import { clamp, coOp, isCo, led, live, note } from './core';
import { pickIndex, rand } from './rng';
import { appointsGov } from './autonomy';
import { GOV_TYPES } from './government';
import { addPetition } from './petitions';
import type { CoId, GameState, Governor, Sys, Trait } from './types';

/** A governor serves GOV_TERM_MIN to GOV_TERM_MAX years. */
export const GOV_TERM_MIN = 6, GOV_TERM_MAX = 8;
/** What choosing each kind of candidate does, once: the assembly's choice pleases the colony (goodwill and consent),
 *  the companies' choice pleases its patron, a crown servant pleases the Chancery, and a pragmatic one pays for the office. */
export const PICK_GW = 3, PICK_CONSENT = 5, PICK_OP = 3, PICK_CHANCERY = 3, PICK_GIFT = 20;
export interface Candidate { name: string; trait: Trait }
/** How long a new term runs, in days. */
export const termLength = (S: GameState) => Math.round((GOV_TERM_MIN + rand(S) * (GOV_TERM_MAX - GOV_TERM_MIN)) * YEAR);
/** The trait a candidate shows: a corrupt one passes for pragmatic. */
export const shownTrait = (t: Trait) => TRAIT[t === 'corrupt' ? 'hidden' : t][0];
/** The company that backs a colony's merchant candidate: its founder, or else Ostrevan for an Antari colony and Meridian elsewhere. */
export const backer = (c: Sys): CoId => (isCo(c.by) ? c.by : c.min ? 'ost' : 'mer');
const freeNames = (S: GameState) => GOV_NAMES.filter((x) => !S.sys.some((s) => s.gov.name === x) && !S.pets.some((P) => P.p.cands?.some((k) => k.name === x)));

/** Three candidates of different kinds, drawn when a term ends. */
export function candidates(S: GameState): Candidate[] {
  const T: Trait[] = ['loyalist', 'mercantile', 'autonomist', 'corrupt'], names = freeNames(S), out: Candidate[] = [];
  while (out.length < 3 && T.length && names.length) out.push({ trait: T.splice(pickIndex(S, T.length), 1)[0], name: names.splice(pickIndex(S, names.length), 1)[0] });
  return out;
}
/** What choosing a candidate does, in words for the petition. */
export function pickEffect(c: Sys, t: Trait): string {
  if (t === 'autonomist') return `The assembly's choice · goodwill +${PICK_GW} · consent +${PICK_CONSENT}`;
  if (t === 'mercantile') return `${CO[backer(c)].short}'s choice · its opinion +${PICK_OP}`;
  if (t === 'loyalist') return `A crown servant · Chancery support +${PICK_CHANCERY}`;
  return `Offers ${PICK_GIFT} cr toward the costs of office`;
}
/** Put a new governor in office for a full term. */
function install(S: GameState, c: Sys, x: Candidate) {
  const old = c.gov;
  if (old.patron) coOp(S, old.patron, -2);
  c.gov = { ...office(S.day + 3 * YEAR, S.day + termLength(S)), skimming: x.trait === 'corrupt', name: x.name, trait: x.trait, known: x.trait !== 'corrupt' };
  if (old.support) led(S, c, `Governor ${old.name}, who had local backing, left office`, -old.support);
}
/** You choose a candidate when a governor's term ends. */
export function appoint(S: GameState, c: Sys, x: Candidate) {
  const was = c.gov.name;
  install(S, c, x);
  if (x.trait === 'autonomist') { led(S, c, `${x.name}, the assembly's choice, was made governor`, PICK_GW); c.consent = Math.min(100, c.consent + PICK_CONSENT); }
  else if (x.trait === 'mercantile') coOp(S, backer(c), PICK_OP);
  else if (x.trait === 'loyalist') { if (GOV_TYPES[S.regime.type].blocs.includes('chancery')) S.regime.blocs.chancery = clamp(S.regime.blocs.chancery + PICK_CHANCERY, 0, 100); }
  else S.budget += PICK_GIFT;
  note(S, `${x.name} succeeds ${was} as governor of ${c.name}.`);
}
/** You keep the governor for another term; their local backing grows. */
export function reappoint(S: GameState, c: Sys) {
  const g = c.gov;
  g.term = S.day + termLength(S);
  g.support = Math.min(3, g.support + 1);
  note(S, `${g.name} serves another term as governor of ${c.name}.`);
}
/**
 * A colony that chooses its own governor holds an election when the term ends. A governor of a contented colony
 * (goodwill 50 or more) is re-elected half the time; otherwise the assembly leans autonomist the less it consents to
 * you, merchant where a company founded it, loyalist the more content it is, and now and then elects a crook.
 */
export function elect(S: GameState, c: Sys) {
  if (c.gw >= 50 && rand(S) < 0.5) { reappoint(S, c); return; }
  const W: [Trait, number][] = [['autonomist', 1 + Math.max(0, 60 - c.consent) / 20], ['mercantile', isCo(c.by) ? 2 : 1], ['loyalist', Math.max(0.2, (c.gw - 40) / 20)], ['corrupt', 0.4]];
  let r = rand(S) * W.reduce((a, w) => a + w[1], 0), i = 0;
  while (i < W.length - 1 && r > W[i][1]) { r -= W[i][1]; i++; }
  const names = freeNames(S), was = c.gov.name, x = { trait: W[i][0], name: names[pickIndex(S, names.length)] };
  install(S, c, x);
  note(S, `${c.name}'s assembly elected ${x.name} (${shownTrait(x.trait).toLowerCase()}) governor, succeeding ${was}.`);
}
/** Monthly: governors whose terms have ended. You get a petition to reappoint or replace yours; colonies that choose their own governors elect one. */
export function governorTerms(S: GameState) {
  for (const c of live(S)) {
    if (S.day < c.gov.term) continue;
    if (!appointsGov(c)) elect(S, c);
    else if (!S.pets.some((P) => P.type === 'term' && P.p.c === c.id)) addPetition(S, 'term', { c: c.id, cands: candidates(S) });
  }
}

export const ambition = (g: Governor) => {
  if (g.trait === 'autonomist') return 'Win more powers for the assembly';
  if (g.trait === 'loyalist') return 'Earn promotion at Hearth';
  return 'Build a merchant dynasty';
};
export const constituency = (g: Governor) => g.trait === 'autonomist' ? 'Local elders' :
  g.trait === 'loyalist' ? 'Crown service' : 'Trading houses';

function partner(c: Sys): CoId | null {
  if (isCo(c.by)) return c.by;
  if (c.gov.trait === 'loyalist') return null;
  return c.min ? 'ost' : 'mer';
}

export function localProjects(S: GameState) {
  for (const c of live(S)) {
    const g = c.gov;
    if (S.day < g.next || c.gw < 30) continue;
    const co = partner(c);
    const backed = co && S.co[co].cash >= 120 && (S.co[co].op >= 25 || c.by === co || S.day < S.flags.oppositionUntil);
    g.patron = backed ? co : null;
    g.next = S.day + 6 * YEAR;
    g.support = Math.min(3, g.support + 1);
    const local = g.trait === 'autonomist', crown = g.trait === 'loyalist';
    const project = local ? 'assembly schools' : crown ? 'a civil service college' : 'a bonded warehouse';
    const gain = backed ? 0.06 : 0.025;
    if (g.patron) S.co[g.patron].cash -= 60;
    c.prod += gain;
    if (local) led(S, c, 'The assembly opened schools in our language', 4);
    // Both honest and dishonest accounts need an audit after a new contract.
    if (!g.skimming && rand(S) < (backed ? 0.3 : 0.12)) g.skimming = true;
    g.known = false;
    const sponsor = g.patron ? `${CO[g.patron].short} paid 60 cr and gained a local ally` : 'Local subscriptions paid for it';
    note(S, `${c.name}: ${g.name} opened ${project} to ${ambition(g).toLowerCase()}. ${sponsor}. Output per million +${gain}. New accounts await audit.`);
  }
}
