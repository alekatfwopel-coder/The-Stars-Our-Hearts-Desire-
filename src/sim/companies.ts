// Companies that rise during the game. Meridian and House Ostrevan are there from the start; the others open an office
// in your realm when something you did gives them a reason to (the design's section 4.6: Free Port trading houses,
// Integrate fabricators, mercenary companies). Each states why it would come, so the player can invite one or keep it out.
import { CO, COS } from './data';
import { emit, note, present } from './core';
import type { CoId, GameState as G } from './types';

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
