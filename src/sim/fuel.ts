// The fuel sector: who runs the depots that fuel warships. Like communications it has three settings. State depots
// make campaigns cheap and starve rebels and pirates of fuel, but every colony is rationed. Company depots (Meridian,
// the default) sell fuel at the company's price and won't fuel a war against the company's customers. Open fuel is
// cheap for everyone, pirates and rebels included.
import { BRANCHES } from './abroad';
import { note } from './core';
import { YEAR } from './data';
import type { GameState as G, Pressure } from './types';

export type Fuel = 'state' | 'company' | 'open';
export const FUEL_LIST: Fuel[] = ['state', 'company', 'open'];
export const FUEL: Record<Fuel, { name: string; desc: string; campaign: number; rebels: number; pirates: number; gw: number; upkeep: number; why: string }> = {
  state: {
    name: 'State depots', campaign: 0.75, rebels: 0.7, pirates: -0.2, gw: -0.5, upkeep: 8, why: 'Fuel rationed at state depots',
    desc: 'The navy runs the depots: campaigns and blockade supply cost a quarter less, and rebels and pirates go without (rebels arm at 70% pace, pirates −0.2 strength a year). Running them costs 8 cr a year, and every colony is rationed (goodwill −0.5 a year). The navy likes it; the merchants do not.',
  },
  company: {
    name: 'Company depots', campaign: 1, rebels: 1, pirates: 0, gw: 0, upkeep: 0, why: '',
    desc: 'Meridian runs the depots and sells fuel at its price. It will not fuel a war against an empire where it trades: such a campaign costs half as much again.',
  },
  open: {
    name: 'Open fuel', campaign: 0.75, rebels: 1.2, pirates: 0.3, gw: 0, upkeep: 0, why: '',
    desc: 'Anyone may sell fuel. Campaigns and blockade supply cost a quarter less, but pirates and rebels refuel too: pirates +0.3 strength a year, and rebels arm at 120% pace. The merchants like it.',
  },
};
/** Authority it takes to change who runs the depots, and years before they can change again. */
export const FUEL_COST = 10, FUEL_LOCK = 2;
/** Company depots charge this much more for a campaign against an empire where Meridian trades. */
export const FUEL_EMBARGO = 1.5;

/** What fuel does to the cost of a campaign and of supply, with the reason. */
export function fuelFactor(S: G): Pressure {
  const F = FUEL[S.fuel], enemy = S.war?.enemy;
  if (S.fuel === 'company' && enemy && BRANCHES.mer.where.includes(enemy)) return { t: 'Meridian charges more to fuel a war against its customers', v: FUEL_EMBARGO };
  return { t: F.name, v: F.campaign };
}

export function fuelBlock(S: G, to: Fuel): string | undefined {
  if (S.fuel === to) return 'That is already the policy.';
  if (S.day < (S.flags.fuelNext ?? 0)) return `The depots changed hands recently; they can change again in ${Math.ceil(((S.flags.fuelNext ?? 0) - S.day) / 30)} months.`;
  if (S.auth < FUEL_COST) return `Changing it takes ${FUEL_COST} authority.`;
}
export function setFuel(S: G, to: Fuel): string | undefined {
  const no = fuelBlock(S, to);
  if (no) return no;
  S.auth -= FUEL_COST;
  S.fuel = to;
  S.flags.fuelNext = S.day + FUEL_LOCK * YEAR;
  note(S, `Fuel now comes from ${FUEL[to].name.toLowerCase()}.`);
}
