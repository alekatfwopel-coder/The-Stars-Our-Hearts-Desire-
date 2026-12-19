// Companies that rise during the game. Meridian and House Ostrevan are there from the start; the others open an office
// in your realm when something you did gives them a reason to (the design's section 4.6: Free Port trading houses,
// Integrate fabricators, mercenary companies). Each states why it would come, so the player can invite one or keep it out.
import { CO, CO_COLONY_CASH, COS } from './data';
import { active, emit, holder, live, note, present, sys } from './core';
import { BRANCHES } from './abroad';
import { EMPIRES } from './region';
import type { CoId, Econ, GameState as G, Sys } from './types';

/** Corvane sells to navies: it comes once yours is this big. */
export const NAVY_FOR_COR = 6;
/** Why each newcomer would open an office here, and the test for it. Meridian and Ostrevan need none. */
export const ARRIVAL: Partial<Record<CoId, { why: string; when: (S: G) => boolean }>> = {
  sab: {
    why: 'It opens an office once you sign a trade treaty with the Kessa Free Ports, or open your shipyards to all.',
    when: (S) => S.neighbours.ports.treaty || S.ind.ships === 'open',
  },
  cor: {
    why: `It opens a works once you sign a trade treaty with the Integrate, establish a research program, or build a navy of ${NAVY_FOR_COR} warships.`,
    when: (S) => S.neighbours.integrate.treaty || !!S.progs.research || S.fleet.ships.length >= NAVY_FOR_COR,
  },
  lan: {
    why: 'It comes once you open the arms market, or the first time you go to war.',
    when: (S) => S.ind.arms === 'open' || !!S.war,
  },
};

/** Monthly: newcomers whose reason to come has arrived open their offices. */
export function openOffices(S: G) {
  for (const co of COS) {
    const A = ARRIVAL[co];
    if (present(S, co) || !A?.when(S)) continue;
    S.co[co].since = S.day;
    const msg = `${CO[co].name} has opened an office at ${S.sys[CO[co].home].name}. It will bid for ${CO[co].wants.map((k) => WANT[k]).join(' and ')}.`;
    note(S, msg, 'good'); emit(S, 'info', msg, CO[co].home);
  }
}
const WANT = { ships: 'shipbuilding', lanes: 'hyperlane', arms: 'arms', colonies: 'colonization' } as const;
/** Why a company is not bidding because it doesn't do that business here, or undefined. */
export function noBusiness(S: G, co: CoId, k: keyof typeof WANT) {
  if (!present(S, co)) return `${CO[co].short} has no office in your realm yet. ${ARRIVAL[co]?.why ?? ''}`.trim();
  if (!CO[co].wants.includes(k)) return `${CO[co].short} does not take ${WANT[k]} charters.`;
}

// What companies do with their money. Each year a company keeps a working reserve (more if it is saving for a colony)
// and puts half of anything above it to work. Where depends on what it thinks of you: a company that trusts you invests
// in your busiest worlds, which grow more productive; a wary one pays it out to its shareholders; one that distrusts you
// moves it abroad, to the empires where it trades.
/** Cash a company keeps to run its business, before investing; it keeps a colony expedition's worth more while it may found one. */
export const INVEST_RESERVE = 250;
/** The share of its cash above the reserve a company puts to work each year. */
export const INVEST_SHARE = 0.5;
/** From this opinion of you a company invests in your realm; below FLIGHT_OP it moves its money abroad. */
export const INVEST_OP = 50, FLIGHT_OP = 25;
/** Output per million a world gains for each cr invested in it; and how many of your busiest worlds share an investment. */
export const INVEST_PROD = 0.0001, INVEST_WORLDS = 3;
/** The share of money moved abroad that reaches the treasuries of the empires where the company trades, split between them,
 * in taxes and loans; the rest stays in private hands there. */
export const FLIGHT_SHARE = 0.25;

export type Invest = 'home' | 'div' | 'out';
/** Where a company's surplus goes this year, by its opinion of you. */
export const investWhere = (S: G, co: CoId): Invest => (S.co[co].op >= INVEST_OP ? 'home' : S.co[co].op >= FLIGHT_OP ? 'div' : 'out');
/** The cash a company keeps back: its reserve, and a colony expedition's worth while it may found one. */
export const reserveOf = (S: G, co: CoId) =>
  INVEST_RESERVE + (CO[co].wants.includes('colonies') && (S.ind.colonies === 'open' || holder(S, 'colonies') === co) ? CO_COLONY_CASH - CO[co].backing : 0);
/** What a company would put to work this year. */
export const surplus = (S: G, co: CoId) => Math.max(0, Math.floor((S.co[co].cash - reserveOf(S, co)) * INVEST_SHARE));
/** Your busiest worlds by trade, where a trusting company invests: its own home among them if it is a colony of yours. */
export function investTargets(S: G, E: Econ, co: CoId): Sys[] {
  const W = [sys(S, 0), ...live(S)].sort((a, b) => E.tv[b.id] - E.tv[a.id]), home = S.sys[CO[co].home];
  const top = W.slice(0, INVEST_WORLDS);
  if (W.includes(home) && !top.includes(home)) top[top.length - 1] = home;
  return top;
}

/** Year end: every company puts its surplus to work, and the journal says where. */
export function investYear(S: G, E: Econ) {
  for (const co of active(S)) {
    const C = S.co[co], x = surplus(S, co), how = investWhere(S, co);
    C.inv = { home: 0, div: 0, out: 0 };
    if (x < 10) continue;
    C.cash -= x; C.inv[how] = x;
    const I = CO[co];
    if (how === 'home') {
      const T = investTargets(S, E, co), each = x / T.length, gain = Math.round(each * INVEST_PROD * 1000) / 1000;
      for (const w of T) w.prod += each * INVEST_PROD;
      note(S, `${I.short} invested ${x} cr in ${T.map((w) => w.name).join(', ')}: output per million +${gain} at each.`, 'good');
    } else if (how === 'out') {
      const where = BRANCHES[co].where.filter((id) => S.war?.enemy !== id);
      for (const id of where) S.neighbours[id].cash += (x * FLIGHT_SHARE) / where.length;
      note(S, `${I.short} moved ${x} cr out of your realm${where.length ? `, some of it to ${where.map((id) => EMPIRES[id].short).join(', ')}` : ''}. It does not trust you with its money.`, 'bad');
    } else note(S, `${I.short} paid ${x} cr to its shareholders rather than invest in your realm.`);
  }
}
