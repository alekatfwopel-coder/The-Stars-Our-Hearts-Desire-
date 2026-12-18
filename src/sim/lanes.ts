// Lane upkeep and decay. Every lane needs upkeep from its owner. A lane nobody pays for loses condition every year and
// goes dark, the way the Hegemony's did; a dark lane between two lit gateways can be relit for less than a new gateway.
//   The state pays for its lanes from the budget (network upkeep, econ().cost.lanes), unless you stop maintaining one,
//   or the treasury could not pay its suppliers at the year's close.
//   A company pays LANE_UPKEEP a year for each of its lanes from its cash, and lets a lane go when its tolls don't cover that.
//   Independent haulers keep up a lane only while it carries enough trade.
import { addLane, avail, econ, laneOf, led, local, note, sys } from './core';
import { CO, YEAR } from './data';
import { mayLight } from './gateways';
import { addPetition } from './petitions';
import { beaconLit } from './antar';
import type { CoId, Econ, GameState as G, Lane, Owner } from './types';

/** What a company pays a year to keep one lane lit. */
export const LANE_UPKEEP = 6;
/** Condition an unpaid lane loses a year (dark in three years), and a maintained lane regains. */
export const DECAY = 34;
export const REPAIR = 50;
/** Trade a year a lane must carry for independent haulers to keep it up. */
export const HAUL_TRADE = 15;
/** Relighting a dark lane between two lit gateways. */
export const RELIGHT_COST = 60;

export const laneKey = (l: { a: number; b: number }) => Math.min(l.a, l.b) + '-' + Math.max(l.a, l.b);
/** What a lane earned its owner in tolls, per year. */
export const laneTolls = (E: Econ, l: Lane) => E.lt[laneKey(l)] || 0;
/** Is anyone keeping this lane up? With the reason, in plain words. */
export function upkeep(S: G, E: Econ, l: Lane): { paid: boolean; why: string } {
  if (l.o === 'state') {
    if (l.keep === false) return { paid: false, why: 'You stopped maintaining it.' };
    if (S.flags.unpaid === Math.floor(S.day / YEAR)) return { paid: false, why: 'Its crews went unpaid when the treasury could not pay its suppliers.' };
    return { paid: true, why: 'Maintained by the state, as part of network upkeep.' };
  }
  if (l.o === 'ind') {
    const t = E.use[laneKey(l)] || 0;
    return t >= HAUL_TRADE ? { paid: true, why: `Independent haulers keep it up: it carries ${Math.round(t)} trade a year.` }
      : { paid: false, why: `Independent haulers are letting it go: it carries ${Math.round(t)} trade a year, under the ${HAUL_TRADE} that keeps it busy.` };
  }
  const co = l.o as CoId, t = laneTolls(E, l);
  if (t < LANE_UPKEEP) return { paid: false, why: `${CO[co].short} is letting it go: its tolls (${t.toFixed(1)} cr a year) don't cover its upkeep (${LANE_UPKEEP} cr).` };
  if (S.co[co].cash < LANE_UPKEEP) return { paid: false, why: `${CO[co].short} cannot pay its upkeep.` };
  return { paid: true, why: `${CO[co].short} keeps it up: ${t.toFixed(1)} cr a year in tolls against ${LANE_UPKEEP} cr upkeep.` };
}
/** Years until a decaying lane goes dark. */
export const yearsLeft = (l: Lane) => Math.ceil(l.cond / DECAY);

/** At the year's close: owners pay upkeep; unpaid lanes decay, and those at nothing go dark. */
export function laneYear(S: G) {
  const E = econ(S);
  for (const l of [...S.lanes]) {
    const u = upkeep(S, E, l), a = sys(S, l.a), b = sys(S, l.b);
    if (u.paid) {
      if (l.o === 'mer' || l.o === 'ost') S.co[l.o].cash -= LANE_UPKEEP;
      l.cond = Math.min(100, l.cond + REPAIR);
      continue;
    }
    if (l.cond === 100) {
      note(S, `The lane between ${a.name} and ${b.name} is decaying. ${u.why}`, 'bad');
      const c = [a, b].find((x) => x.k === 'col' && !x.sec && !x.unaligned);
      if (c && l.o !== 'state') addPetition(S, 'lane', { c: c.id, b: c === a ? b.id : a.id });
    }
    l.cond -= DECAY;
    if (l.cond <= 0) {
      S.lanes = S.lanes.filter((x) => x !== l);
      S.dark.push({ a: l.a, b: l.b });
      note(S, `The lane between ${a.name} and ${b.name} has gone dark.`, 'bad');
    }
  }
}

/** Stop or resume maintaining one of your lanes. A lane you stop maintaining no longer counts toward network upkeep. */
export function maintain(S: G, a: number, b: number, keep: boolean) {
  const l = laneOf(S, a, b);
  if (!l || l.o !== 'state') return 'You can only maintain your own lanes.';
  if (keep) delete l.keep; else l.keep = false;
  return undefined;
}

/** Why a dark lane can't be relit by this owner now, or undefined if it can. */
export function relightBlock(S: G, a: number, b: number, by: Owner = 'state') {
  if (!local(S, a) || !local(S, b) || !S.dark.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a))) return 'There is no dark lane there.';
  if (!sys(S, a).gate || !sys(S, b).gate) return 'Both ends need a lit gateway.';
  if (!mayLight(S, by)) return S.ind.lanes === 'charter' ? 'Only the hyperlane charter holder may relight lanes.' : 'Under a state monopoly only the state may relight lanes.';
}
export function relight(S: G, a: number, b: number) {
  const why = relightBlock(S, a, b);
  if (why) return why;
  if (avail(S) < RELIGHT_COST) return `Relighting costs ${RELIGHT_COST} cr.`;
  S.spent += RELIGHT_COST;
  addLane(S, { a, b, o: 'state' });
  note(S, `The lane between ${sys(S, a).name} and ${sys(S, b).name} is lit again. ${beaconLit(S)}`, 'good');
  return undefined;
}

/** A dark lane between two lit gateways that a company or haulers would relight: the one that would carry most trade. */
export function bestRelight(S: G, by: CoId | 'ind', E: Econ) {
  let best: { a: number; b: number; sc: number } | null = null;
  for (const d of S.dark) {
    if (relightBlock(S, d.a, d.b, by)) continue;
    const sc = ((E.out[d.a] || 0) + 8) * ((E.out[d.b] || 0) + 8);
    if (!best || sc > best.sc) best = { ...d, sc };
  }
  return best;
}

/** A company takes over a lane you were letting go: you buy it from them. */
export const TAKEOVER = 25;
export function takeOver(S: G, c: number, b: number) {
  const l = laneOf(S, c, b);
  if (!l || l.o === 'state') return;
  if (l.o === 'mer' || l.o === 'ost') S.co[l.o].cash += TAKEOVER;
  S.spent += TAKEOVER;
  l.o = 'state'; delete l.keep;
  led(S, sys(S, c), 'The centre saved our lane', 4);
}
