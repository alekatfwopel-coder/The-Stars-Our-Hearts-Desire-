// Companies working across borders. Meridian and House Ostrevan trade in some of the other empires as well as in
// yours. What you do abroad touches their business, and what they think of you is heard abroad.
import { present } from './core';
import { CO } from './data';
import { EMPIRES } from './region';
import { foreignTariff, tariffFactor, type Rival } from './neighbours';
import type { CoId, GameState as G, Pressure } from './types';

export const BRANCHES: Record<CoId, { where: Rival[]; why: string }> = {
  mer: { where: ['ports', 'vantor', 'marches', 'houses'], why: 'Meridian sells hulls and carries freight wherever humans buy ships on an open or chartered market.' },
  ost: { where: ['houses', 'throne', 'ports'], why: 'House Ostrevan is one of the great Antari houses: it trades in the Antari realms and in the Free Ports.' },
  sab: { where: ['ports', 'vantor'], why: 'The Sable Exchange is a Free Port house: it trades at home and banks with the Vantor Concession.' },
  cor: { where: ['integrate', 'vantor'], why: 'Corvane Fabricators supply the Integrate and sell to the Vantor Concession.' },
  lan: { where: ['marches'], why: 'The Grey Lantern Company recruits in the Haskari Marches.' },
};
/** The empire a company belongs to, where its word counts twice. */
export const HOME_OF: Partial<Record<CoId, Rival>> = { ost: 'houses', sab: 'ports', cor: 'integrate', lan: 'marches' };

export const tradesIn = (co: CoId, id: Rival) => BRANCHES[co].where.includes(id);

/**
 * What a company earns a year in one empire: 3 cr, 3 more with your trade treaty there and 1 more with lane access,
 * scaled by that empire's tariff like any treaty. Nothing while you are at war with it.
 */
export function branchIncome(S: G, co: CoId, id: Rival) {
  const g = S.neighbours[id];
  if (!tradesIn(co, id) || S.war?.enemy === id) return 0;
  return Math.round((3 + (g.treaty ? 3 : 0) + (g.lanes ? 1 : 0)) * tariffFactor(foreignTariff(g)) * 10) / 10;
}
export const abroadIncome = (S: G, co: CoId) => BRANCHES[co].where.reduce((a, id) => a + branchIncome(S, co, id), 0);

/** How your dealings with the empires where a company trades move its opinion of you. */
export function abroadPress(S: G, co: CoId): Pressure[] {
  const L: Pressure[] = [], W = BRANCHES[co].where;
  const n = W.filter((id) => S.neighbours[id].treaty).length;
  if (n) L.push({ t: `Your trade treaties where it does business (${n})`, v: 0.5 * n });
  for (const id of W) {
    const g = S.neighbours[id], name = EMPIRES[id].short;
    if (S.war?.enemy === id) L.push({ t: `Your war with ${name} stops its trade there`, v: -3 });
    else if (g.relations < 25) L.push({ t: `Your quarrel with ${name}, where it does business`, v: -1 });
  }
  return L;
}

/** What the companies that trade in an empire say about you there, as a cause of its view of you. */
export function companyVoice(S: G, id: Rival): Pressure[] {
  const L: Pressure[] = [];
  for (const co of Object.keys(BRANCHES) as CoId[]) {
    if (!tradesIn(co, id) || !present(S, co)) continue;
    const home = HOME_OF[co] === id, op = S.co[co].op, v = Math.round(((op - 50) / 50) * (home ? 1 : 0.5) * 10) / 10;
    if (Math.abs(v) < 0.05) continue;
    const who = home ? `${CO[co].short}, one of its great houses,` : `${CO[co].short}, which trades there,`;
    L.push({ t: `${who} ${v > 0 ? 'speaks well' : 'speaks ill'} of you (opinion ${Math.round(op)})`, v });
  }
  return L;
}
