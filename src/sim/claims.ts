// Other empires' empty claims. Most of the region emptied in the Sundering, and every empire claims far more than it has
// settled. A colony ship may settle an unsettled claim within reach of your worlds; the claimant takes it badly.
import { dist, note } from './core';
import { grudge } from './neighbours';
import { EMPIRES, midName, type EmpId } from './region';
import type { GameState as G, Sys } from './types';

/** How far from one of your worlds (the capital, a colony or an outpost) a claim may be settled. */
export const REACH = 400;
/** Relations lost with the claimant when your colonists, or colonists from your realm, settle its claim. */
export const CLAIM_ANGER = 15;
/** How productive a claim's people would be, from its id: varied, and fixed for every game. */
export const claimProd = (id: number) => (85 + ((id * 3) % 7) * 5) / 100;

const held = (S: G) => S.sys.filter((s) => s.owner === S.player && (s.k === 'cap' || s.k === 'col' || s.k === 'site'));
/** Your nearest world to a system, and how far it is. */
export function nearestHeld(S: G, s: Sys) {
  let best: Sys | undefined, d = Infinity;
  for (const h of held(S)) { const x = dist(h, s); if (x < d) { d = x; best = h; } }
  return { s: best, d };
}
/** Another empire's unsettled claim. */
export const isClaim = (s: Sys) => s.k === 'foreign' && !!s.owner && s.owner !== 'hearth' && !s.pop;
/** Claims still empty today, excluding those since settled by another realm. */
export const emptyClaims = (S: G, owner: EmpId) => S.sys.filter(s => s.owner === owner && isClaim(s));
/** Why a claim can't be settled from your realm now, or undefined if it can. */
export function claimBlock(S: G, s: Sys): string | undefined {
  if (!isClaim(s)) return 'There is no unsettled world there.';
  if (s.found >= 0) return 'An expedition is already on its way.';
  const n = nearestHeld(S, s);
  if (n.d > REACH) return `It is ${Math.round(n.d)} away from your nearest world${n.s ? `, ${n.s.name}` : ''}: too far. Colonists settle claims within ${REACH} of a world you hold.`;
  if (S.war?.enemy === s.owner) return `You are at war with ${midName(s.owner as EmpId)}.`;
}
/** Can colonists from your realm head for this world: an unsettled world of your own, or a claim within reach? */
export const openWorld = (S: G, s: Sys) => (s.k === 'wild' ? s.found < 0 : !claimBlock(S, s));

/** Your colonists landed on another empire's claim: it becomes your world, and the claimant resents it. */
export function takeClaim(S: G, s: Sys) {
  const e = s.owner as Exclude<EmpId, 'hearth'>, g = S.neighbours[e];
  s.claim = e;
  if (!s.prod) s.prod = claimProd(s.id);
  if (g) { g.relations = Math.max(0, g.relations - CLAIM_ANGER); grudge(S, g, `Your colonists settled ${s.name}, its claim`, -CLAIM_ANGER); }
  note(S, `${EMPIRES[e].short} protests: ${s.name} was its claim (relations −${CLAIM_ANGER}).`, 'bad');
}
