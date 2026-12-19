// Bloc demands: now and then a bloc of your government asks for something specific, with a deadline. Meet it in time
// and its support and your authority rise; let the deadline pass and both fall. A bloc that is unhappy asks more often.
import { AUTH_MAX, PROG, YEAR } from './data';
import { clamp, live, note, totalDebt } from './core';
import { BLOCS, GOV_TYPES, type BlocId } from './government';
import { pickIndex, rand } from './rng';
import type { GameState as G, IndKey } from './types';

export type AskKind = 'ships' | 'program' | 'monopoly' | 'head' | 'debt' | 'tariff' | 'open' | 'relief' | 'homerule';
/** A demand: which bloc made it, what it asks, when it was made, its deadline, and the measure it started from. */
export interface BlocDemand { b: BlocId; k: AskKind; from: number; due: number; at: number }

/** Years a bloc gives you to meet a demand, and years before it makes another. */
export const DEMAND_YEARS = 2, DEMAND_GAP = 3;
/** Each year a bloc with no demand pending makes one with this chance, plus a hundredth for each point of support below 50. */
export const DEMAND_CHANCE = 0.2;
/** Meeting a demand: the bloc's support and your authority rise by these; failing it, they fall by as much. */
export const DEMAND_SUPPORT = 6, DEMAND_AUTH = 5;

/** What each bloc asks for. */
export const ASKS: Record<BlocId, AskKind[]> = {
  navy: ['ships'], chancery: ['program', 'monopoly'], families: ['head', 'debt'], merchants: ['tariff', 'open'], colonials: ['relief', 'homerule'],
};
const states = (S: G) => (Object.keys(S.ind) as IndKey[]).filter((k) => S.ind[k] === 'state').length;
const selfRuled = (S: G) => live(S).filter((c) => c.rung === 'autonomous' || c.rung === 'protectorate').length;

/** The number a demand watches: it asks for this to rise (or, for head taxes, debt and the tariff, fall) to its target. */
export function measure(S: G, k: AskKind): number {
  switch (k) {
    case 'ships': return S.fleet.ships.length;
    case 'program': return Object.keys(S.progs).length;
    case 'monopoly': return states(S);
    case 'head': return live(S).filter((c) => c.imp.head).length;
    case 'debt': return Math.round(totalDebt(S));
    case 'tariff': return S.tariff;
    case 'open': return Object.keys(S.ind).length - states(S);
    case 'relief': return S.progs.welfare ? 1 : 0;
    case 'homerule': return selfRuled(S);
  }
}
const DOWN: AskKind[] = ['head', 'debt', 'tariff'];
/** The number a demand wants, from where it started. */
export function target(k: AskKind, at: number): number {
  switch (k) {
    case 'ships': return at + 2;
    case 'head': return 0;
    case 'debt': return Math.round(at * 0.7);
    case 'tariff': return Math.max(0, at - 4);
    case 'relief': return 1;
    default: return at + 1;
  }
}
export const met = (S: G, d: BlocDemand) => (DOWN.includes(d.k) ? measure(S, d.k) <= target(d.k, d.at) : measure(S, d.k) >= target(d.k, d.at));
/** Whether a bloc can sensibly ask for this now. */
function possible(S: G, k: AskKind): boolean {
  switch (k) {
    case 'ships': return S.fleet.ships.length < 10;
    case 'program': return Object.keys(S.progs).length < Object.keys(PROG).length;
    case 'monopoly': return states(S) < Object.keys(S.ind).length;
    case 'head': return live(S).some((c) => c.imp.head);
    case 'debt': return totalDebt(S) >= 150;
    case 'tariff': return S.tariff >= 8;
    case 'open': return states(S) > 0;
    case 'relief': return !S.progs.welfare;
    case 'homerule': return live(S).some((c) => c.rung === 'chartered' || c.rung === 'core');
  }
}
/** What a demand asks, in words. */
export function askText(d: Pick<BlocDemand, 'k' | 'at'>): string {
  const t = target(d.k, d.at);
  switch (d.k) {
    case 'ships': return `A fleet of ${t} warships`;
    case 'program': return 'A new program';
    case 'monopoly': return 'Another state monopoly';
    case 'head': return 'No head tax on any colony';
    case 'debt': return `Debts cut to ${t} cr`;
    case 'tariff': return `The tariff down to ${t}%`;
    case 'open': return 'Another industry opened or chartered';
    case 'relief': return 'Colonial relief';
    case 'homerule': return 'Home rule for another colony';
  }
}
/** Where a demand stands now, in words. */
export function askNow(S: G, d: BlocDemand): string {
  const v = measure(S, d.k);
  switch (d.k) {
    case 'ships': return `${v} now`;
    case 'head': return `${v} colon${v === 1 ? 'y pays' : 'ies pay'} it now`;
    case 'debt': return `${v} cr now`;
    case 'tariff': return `${v}% now`;
    case 'homerule': return `${v} self-governing now`;
    default: return '';
  }
}
export const demandOf = (S: G, b: BlocId) => S.demands.find((d) => d.b === b);

/** Once a year: blocs with nothing pending may make a demand, the unhappy more readily. */
export function demandsYear(S: G) {
  for (const b of GOV_TYPES[S.regime.type].blocs) {
    if (demandOf(S, b) || S.day - (S.flags[`demand_${b}`] ?? -1e9) < DEMAND_GAP * YEAR) continue;
    if (rand(S) >= DEMAND_CHANCE + Math.max(0, 50 - S.regime.blocs[b]) / 100) continue;
    const K = ASKS[b].filter((k) => possible(S, k));
    if (!K.length) continue;
    const k = K[pickIndex(S, K.length)], d: BlocDemand = { b, k, from: S.day, due: S.day + DEMAND_YEARS * YEAR, at: measure(S, k) };
    S.demands.push(d);
    S.flags[`demand_${b}`] = S.day;
    note(S, `${BLOCS[b].name} ${BLOCS[b].many ? 'demand' : 'demands'}: ${askText(d).toLowerCase()}, within ${DEMAND_YEARS} years. Meet it and ${BLOCS[b].many ? 'their' : 'its'} support rises by ${DEMAND_SUPPORT} and your authority by ${DEMAND_AUTH}; fail and both fall as far.`, 'info');
  }
}
/** Monthly: demands met, or past their deadline. A demand from a bloc no longer in the government lapses. */
export function demandsMonth(S: G) {
  const blocs = GOV_TYPES[S.regime.type].blocs;
  for (const d of [...S.demands]) {
    const ok = met(S, d), late = S.day >= d.due;
    if (blocs.includes(d.b) && !ok && !late) continue;
    S.demands = S.demands.filter((x) => x !== d);
    if (!blocs.includes(d.b)) continue;
    const s = ok ? 1 : -1;
    S.regime.blocs[d.b] = clamp(S.regime.blocs[d.b] + s * DEMAND_SUPPORT, 0, 100);
    S.auth = clamp(S.auth + s * DEMAND_AUTH, 0, AUTH_MAX);
    const B = BLOCS[d.b], whose = B.name.replace(/^The /, 'the ') + (B.name.endsWith('s') ? "'" : "'s");
    note(S, ok ? `${B.name} got what ${B.many ? 'they' : 'it'} demanded (${askText(d).toLowerCase()}): support +${DEMAND_SUPPORT}, authority +${DEMAND_AUTH}.`
      : `You did not meet ${whose} demand (${askText(d).toLowerCase()}): support −${DEMAND_SUPPORT}, authority −${DEMAND_AUTH}.`, ok ? 'good' : 'bad');
  }
}
