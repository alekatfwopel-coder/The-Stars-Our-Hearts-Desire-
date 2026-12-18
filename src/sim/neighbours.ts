// Strategic layer for foreign governments. Static map data is never changed.
import { EMPIRES, HOME, REALM, worldsOf, type EmpId, type RealmWorld } from './region';
import type { GameState as G, Mode } from './types';

export type Rival = Exclude<EmpId, 'hearth'>;
export const RIVALS = (Object.keys(EMPIRES) as EmpId[]).filter((e): e is Rival => e !== HOME);
export interface Government {
  id: Rival;
  cash: number;
  ships: number;
  relations: number;
  treaty: boolean;
  missionReady: number;
  decision: string;
  /** What the government is pursuing for now, and the day it next reviews that choice. */
  policy: Policy;
  review: number;
}

/** A government's line for a few years. Chosen at random, weighted by its outlook and its situation. */
export type Policy = 'expand' | 'arm' | 'trade' | 'hoard';
export const POLICY: Record<Policy, { name: string; does: string }> = {
  expand: { name: 'Expansion', does: 'settles its empty claims as soon as it can pay, keeping nothing back' },
  arm: { name: 'Rearmament', does: 'wants three more warships than usual' },
  trade: { name: 'Trade', does: 'courts trading partners: relations with you +1 a year' },
  hoard: { name: 'Thrift', does: 'saves its money and settles nothing' },
};
/** Extra warships a government wants while it is rearming, or while relations with you are poor. */
export const ARM_SHIPS = 3;
export const WARY_BELOW = 35;

/**
 * Each government's temperament. With its monopolies (below) this is what makes it behave differently from the others.
 * patrol: warships it wants in peacetime. reserve: cr it keeps back before paying for a colony. trade: how much your
 * tariffs count with it. pace: how fast its view of you moves. base: the view it drifts back toward. lean: how likely
 * it is to choose each policy.
 */
export const TEMPER: Record<Rival, { patrol: number; reserve: number; trade: number; pace: number; base: number; lean: Record<Policy, number>; note: string }> = {
  throne: { patrol: 3, reserve: 150, trade: 1, pace: 0.75, base: 45, lean: { expand: 2, arm: 1, trade: 1, hoard: 2 },
    note: 'The elders are slow to forgive or forget: its view of you moves three quarters as fast. Every Antari looks to the Throne, so it watches how you treat Velan Reach.' },
  houses: { patrol: 3, reserve: 250, trade: 1, pace: 1, base: 50, lean: { expand: 2, arm: 1, trade: 2, hoard: 1 },
    note: 'Patient and practical. It reveres the Throne, and its view of you drifts toward the Throne\'s.' },
  ports: { patrol: 2, reserve: 100, trade: 2, pace: 1, base: 60, lean: { expand: 1, arm: 0.5, trade: 3, hoard: 0.5 },
    note: 'A merchant republic that lives by trade: your tariffs count twice. Poorly defended.' },
  integrate: { patrol: 4, reserve: 200, trade: 0.5, pace: 1, base: 40, lean: { expand: 1, arm: 1.5, trade: 1, hoard: 2 },
    note: 'It makes what it needs, so your tariffs count half. Disciplined and cautious.' },
  vantor: { patrol: 3, reserve: 150, trade: 1.5, pace: 1, base: 50, lean: { expand: 2, arm: 0.5, trade: 2, hoard: 1 },
    note: 'A bank\'s board: your tariffs count half again, and it judges you by how you treat your creditors.' },
  choirs: { patrol: 5, reserve: 300, trade: 1, pace: 0.5, base: 45, lean: { expand: 1, arm: 1, trade: 1, hoard: 3 },
    note: 'The league is slow to agree: its view of you moves half as fast, and it never starts a war.' },
  marches: { patrol: 10, reserve: 50, trade: 0.5, pace: 1, base: 30, lean: { expand: 2, arm: 3, trade: 0.5, hoard: 0.5 },
    note: 'Loose and warlike. Your tariffs count half; your navy counts for more.' },
};

/** Like the player's, a government's shipbuilding monopoly sets what its warships and its colony ships cost. */
const SHIP_COST: Record<Mode, number> = { state: 90, charter: 70, open: 55 };
const COLONY_PRICE: Record<Mode, number> = { state: 900, charter: 750, open: 600 };
const BUILT_BY: Record<Mode, string> = { state: 'state yards build them', charter: 'chartered yards build them', open: 'its open market builds them' };

export interface Outlook { ship: number; colony: number; patrol: number; reserve: number; trade: number; pace: number; base: number; traits: string[] }
/** What a government's monopolies and temperament make of it, with the reasons in plain words. */
export function outlook(id: Rival): Outlook {
  const T = TEMPER[id], m = EMPIRES[id].ind.ships, lobby = EMPIRES[id].ind.arms === 'charter' ? 1 : 0;
  const ship = SHIP_COST[m], colony = COLONY_PRICE[m], patrol = T.patrol + lobby;
  return {
    ship, colony, patrol, reserve: T.reserve, trade: T.trade, pace: T.pace, base: T.base,
    traits: [
      `Warships cost it ${ship} cr and colonies ${colony} cr: ${BUILT_BY[m]}.`,
      `It wants ${patrol} warships in peacetime${lobby ? ', one of them because its chartered arms makers lobby for it' : ''}, and ${ARM_SHIPS} more while rearming or while relations with you are below ${WARY_BELOW}.`,
      `It keeps ${T.reserve} cr back before paying for a colony, unless it is expanding.`,
      T.note,
    ],
  };
}

export function neighbours(): Record<Rival, Government> {
  return Object.fromEntries(RIVALS.map(id => [id, {
    id, cash: 160, ships: id === 'marches' ? 7 : 3, relations: TEMPER[id].base,
    treaty: false, missionReady: 0,
    decision: 'The first budget has yet to close.', policy: 'hoard', review: 0,
  }])) as Record<Rival, Government>;
}

/** A world of the region as it is now: its map data, with the population it has today. */
export function currentWorld(S: G, w: RealmWorld): RealmWorld {
  return { ...w, pop: S.sys[w.id]?.pop ?? w.pop };
}
export const foreignWorld = (S: G, id: number) => {
  const w = REALM.find(r => r.id === id);
  return w && currentWorld(S, w);
};
export const foreignColonies = (S: G, id: EmpId) => worldsOf(id).filter((w) => S.sys[w.id]?.owner === id && S.sys[w.id].k === 'foreign').map(w => currentWorld(S, w)).filter(w => w.pop > 0);
export const openness = (g: Government) => EMPIRES[g.id].ind.ships === 'open' ? 1.15 : EMPIRES[g.id].ind.ships === 'state' ? 0.75 : 0.95;
export const tradeIncome = (g: Government) => Math.round(openness(g) * (6 + g.relations / 10));
export const customs = (S: G) => RIVALS.reduce((a, id) => a + (S.neighbours[id].treaty ? tradeIncome(S.neighbours[id]) : 0), 0);
export const dispatchCost = 60;
export const pactCost = 10;
export const pactThreshold = 55;
export const canTrade = (S: G, g: Government) => S.war?.enemy !== g.id && !g.treaty && g.relations >= pactThreshold && S.auth >= pactCost;
export const tariffEffect = (S: G) => S.tariff <= 12 ? 1 : S.tariff <= 20 ? -1 : -3;
