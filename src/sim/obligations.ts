// What the newer obligations do, beyond being resented outside the compact (see pressures() in core.ts):
// - the official creed: rebels arm more slowly where it is taught, and it adds to your authority (government.ts);
// - appeals to your courts: they expose a skimming governor within the year;
// - emergency aid: in a year your costs outrun your revenue, colonies that owe it send help before you borrow;
// - your governor: whether you appoint (and may audit and recall) the colony's governor (autonomy.ts: appointsGov).
import { imposed, led, live, note, progE } from './core';
import { REVENUE_EXPOSE } from './data';
import { rand } from './rng';
import type { GameState as G } from './types';

/** Rebels arm this much slower where the official creed is taught. */
export const CREED_REBELS = 0.75;
/** Authority a year for each colony taught the official creed, and the most it can give. */
export const CREED_AUTH = 1, CREED_AUTH_MAX = 5;
/** Emergency aid a colony sends per million people, at most, in a deficit year. */
export const AID_PER_M = 0.5;

/** Colonies where the official creed is taught. */
export const creedCount = (S: G) => live(S).filter((c) => imposed(S, c, 'creed')).length;

/** At the year's close: appeals to your courts expose skimming governors. */
export function courtsYear(S: G) {
  for (const c of live(S)) if (imposed(S, c, 'courts') && c.gov.skimming && !c.gov.known) {
    c.gov.known = true;
    note(S, `Appeals to your courts from ${c.name} exposed Governor ${c.gov.name}, who has been keeping a quarter of the colony's remittances.`, 'bad');
  }
  // The revenue service's auditors find some of the rest.
  const e = progE(S, 'revenue');
  if (e > 0) for (const c of live(S)) if (c.gov.skimming && !c.gov.known && rand(S) < REVENUE_EXPOSE * e) {
    c.gov.known = true;
    note(S, `Your revenue service found that Governor ${c.gov.name} of ${c.name} has been skimming the colony's remittances.`, 'bad');
  }
}

/** A deficit of `need` cr at the year's close: colonies that owe emergency aid send what they can. Returns what came. */
export function emergencyAid(S: G, need: number): number {
  let got = 0;
  for (const c of live(S)) {
    if (got >= need || !c.compact.aid) continue;
    const v = Math.min(need - got, c.pop * AID_PER_M);
    if (v < 0.5) continue;
    got += v;
    led(S, c, 'Sent emergency aid to the treasury', -1);
  }
  if (got) note(S, `Colonies that owe emergency aid sent ${Math.round(got)} cr toward the deficit.`, 'good');
  return got;
}
