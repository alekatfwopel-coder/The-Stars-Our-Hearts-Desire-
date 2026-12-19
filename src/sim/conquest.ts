// Occupation and conquered worlds. In wartime the navy can carry the war onto the enemy's settled worlds: a battle
// fought where the navy stands, against its fleet and the world's own defenders. A world you hold at a victorious
// peace can be ceded to you. It joins with a hostile compact, needs a garrison, and its former owner never forgets.
import { emit, fleetAt, fleetRoute, led, live, note } from './core';
import { office, YEAR } from './data';
import { nearestHeld, REACH } from './claims';
import { grudge } from './neighbours';
import { EMPIRES, type EmpId } from './region';
import type { GameState as G, Obl, Pressure, Sys } from './types';

/** A world's people defend it at a tenth of their millions. */
export const DEFENDERS = 0.1;
/** A garrison costs 10 cr a year a world, and counts as 5 strength against rebels breaking away. */
export const GARRISON_COST = 10, GARRISON_STR = 5;
/** A ceded world starts at 20 goodwill and 15 consent. */
export const CONQUERED_GW = 20, CONQUERED_CONSENT = 15;
/** Its people resent foreign rule: −3 goodwill a year, fading to nothing over 30 years. */
export const RULE_GRIEF = 3, RULE_FADE = 30;
/** Its former owner: −20 relations once, and −1 a year for as long as you hold it. */
export const TAKEN_GRUDGE = 20, HELD_GRUDGE = 1;

/**
 * A conquered world pays tribute: the taxes it paid its old rulers, 2 cr a year per million people. Collected at 90%
 * under a garrison, at half without one.
 */
export const TRIBUTE = 2, TRIBUTE_GARRISON = 0.9, TRIBUTE_BARE = 0.5;
export const tribute = (c: Sys) => (c.k === 'col' && c.taken >= 0 && !c.sec ? c.pop * TRIBUTE * (c.garrison ? TRIBUTE_GARRISON : TRIBUTE_BARE) : 0);

/** The worlds you took in war that are still yours. */
export const conquered = (S: G) => live(S).filter((c) => c.taken >= 0);
export const garrisonCost = (S: G) => conquered(S).filter((c) => c.garrison).length * GARRISON_COST;
export const defenders = (s: Sys) => s.pop * DEFENDERS;

/** The enemy world the navy stands at, which the next battle will be fought over, if any. */
export function assaultTarget(S: G) {
  const w = S.war, at = fleetAt(S);
  if (!w || at < 0) return;
  const s = S.sys[at];
  return s.k === 'foreign' && s.owner === w.enemy && !w.held.includes(s.id) ? s : undefined;
}

/** Why the navy can't carry the war to this world, if it can't. */
export function invadeBlock(S: G, id: number) {
  const w = S.war, s = S.sys[id];
  if (!w) return 'The navy enters another realm only in wartime.';
  if (!s || s.k !== 'foreign' || s.owner !== w.enemy || !s.pop) return `Only a settled world of ${EMPIRES[w.enemy].short}, the enemy.`;
  if (s.seat) return `${s.name} is its capital, too strongly held to take.`;
  if (w.held.includes(id)) return `You already hold ${s.name}.`;
  const n = nearestHeld(S, s);
  if (n.d > REACH) return `${s.name} is ${Math.round(n.d)} from your nearest world: too far. The navy carries a war ${REACH} at most beyond your worlds.`;
}

/** After the peace, a navy left in a foreign realm sails home. */
export function recallNavy(S: G) {
  const F = S.fleet, dest = F.path.length ? F.path[F.path.length - 1] : F.at;
  if (S.sys[dest].k !== 'foreign') return;
  const from = F.path.length ? F.path[0] : F.at;
  F.path = F.path.length ? [from, ...fleetRoute(S, from, 0).path] : fleetRoute(S, F.at, 0).path;
  if (F.path[0] === F.path[1]) F.path.shift();
}

/** A world ceded to you at the peace: its people stay, under a compact that accepts nothing but your governor. */
export function annex(S: G, id: number) {
  const s = S.sys[id], from = s.owner as Exclude<EmpId, 'hearth'>, g = S.neighbours[from];
  const compact = Object.fromEntries(Object.keys(s.compact).map((o) => [o, o === 'appoint'])) as Record<Obl, boolean>;
  Object.assign(s, {
    k: 'col', owner: S.player, claim: from, taken: S.day, garrison: true, rung: 'chartered', unaligned: false,
    gw: CONQUERED_GW, consent: CONQUERED_CONSENT, compact, imp: { head: false, levy: false, creed: false, courts: false },
    gov: { ...office(S.day + 3 * YEAR, S.day + 6 * YEAR), name: `Commander of ${s.name}`, trait: 'loyalist', known: true },
  });
  s.base = s.prod;
  led(S, s, `Ceded to you by ${EMPIRES[from].short} at the peace`, 0);
  grudge(S, g, `You took ${s.name} from it in war`, -TAKEN_GRUDGE);
  g.relations = Math.max(0, g.relations - TAKEN_GRUDGE);
  note(S, `${s.name} is yours, ceded by ${EMPIRES[from].short}. Its people did not choose you: a garrison holds it.`, 'good');
  emit(S, 'info', `${s.name} joins the realm by conquest.`, s.id);
}

/** Why a conquered world's goodwill moves: resentment of foreign rule, fading over the years. */
export function rulePress(S: G, c: Sys): Pressure[] {
  if (c.taken < 0) return [];
  const yrs = (S.day - c.taken) / YEAR, v = -RULE_GRIEF * Math.max(0, 1 - yrs / RULE_FADE);
  const from = c.claim ? EMPIRES[c.claim].short : 'its old rulers';
  return Math.abs(v) >= 0.05 ? [{ t: `Taken from ${from} by force ${Math.floor(yrs)} years ago`, v: Math.round(v * 10) / 10 }] : [];
}

/** Toggle the garrison on a conquered world. */
export function setGarrison(S: G, id: number) {
  const c = S.sys[id];
  if (!c || c.taken < 0 || c.sec) return 'Only a world you took in war has a garrison.';
  c.garrison = !c.garrison;
  return c.garrison ? `A garrison returns to ${c.name}.` : `The garrison leaves ${c.name}.`;
}

/** Strength guarding a world against its rebels: the navy if it is there, and the garrison. */
export const garrisonAt = (c: Sys) => (c.taken >= 0 && c.garrison ? GARRISON_STR : 0);
