// Strategic layer for foreign governments. Static map data is never changed.
import { EMPIRES, HOME, REALM, worldsOf, type EmpId, type RealmWorld } from './region';
import type { GameState as G, Mode, Pressure } from './types';
import { annualTariffEffect } from './tariffs';
import { MINT_TRAIT } from './mint';
import { antariNetwork } from './antar';

export type Rival = Exclude<EmpId, 'hearth'>;
export const RIVALS = (Object.keys(EMPIRES) as EmpId[]).filter((e): e is Rival => e !== HOME);
export interface Government {
  id: Rival;
  cash: number;
  ships: number;
  relations: number;
  treaty: boolean;
  /** A non-aggression pact with you, and whether its traders may use your lanes. */
  nap: boolean;
  lanes: boolean;
  /** Inflation, percent: from printing money, if it runs a state mint. Half is gone each year. */
  infl: number;
  missionReady: number;
  decision: string;
  /** What the government is pursuing for now, and the day it next reviews that choice. */
  policy: Policy;
  review: number;
  /** Wrongs it remembers you for, newest first: the reasons it gives if it goes to war. */
  grudges: Grudge[];
}
/** A one-off wrong a government remembers: what you did, when, and what it cost in relations. */
export interface Grudge { day: number; t: string; v: number }
/** A government remembers this many wrongs, each for this many years. */
export const GRUDGES_KEPT = 6, GRUDGE_YEARS = 10;
export function grudge(S: G, g: Government, t: string, v: number) {
  g.grudges.unshift({ day: S.day, t, v });
  if (g.grudges.length > GRUDGES_KEPT) g.grudges.length = GRUDGES_KEPT;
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
      MINT_TRAIT[EMPIRES[id].ind.mint],
      T.note,
    ],
  };
}

export function neighbours(): Record<Rival, Government> {
  return Object.fromEntries(RIVALS.map(id => [id, {
    id, cash: 160, ships: id === 'marches' ? 7 : 3, relations: TEMPER[id].base,
    treaty: false, nap: false, lanes: false, infl: 0, missionReady: 0,
    decision: 'The first budget has yet to close.', policy: 'hoard', review: 0, grudges: [] as Grudge[],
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

/**
 * A government's tariff on imports, part by part. It follows from how it runs its shipyards and from its policy,
 * so it changes when its policy does. Against you it adds RETALIATE points while your own tariff is above 20%.
 */
const TARIFF_BASE: Record<Mode, [number, string]> = {
  state: [16, 'Its state yards want protection'], charter: [12, 'Its chartered yards want some protection'], open: [6, 'Its open market wants cheap imports'],
};
export const RETALIATE = 5;
export function tariffParts(g: Government): Pressure[] {
  const [b, t] = TARIFF_BASE[EMPIRES[g.id].ind.ships], L: Pressure[] = [{ t, v: b }];
  if (g.id === 'integrate') L.push({ t: 'It makes what it needs', v: 4 });
  if (g.policy === 'trade') L.push({ t: 'Its trade policy', v: -4 });
  else if (g.policy === 'hoard') L.push({ t: 'Its thrift policy taxes imports', v: 3 });
  else if (g.policy === 'arm') L.push({ t: 'Duties help pay for its rearmament', v: 2 });
  return L;
}
export const foreignTariff = (g: Government) => tariffParts(g).reduce((a, p) => a + p.v, 0);
/** Its tariff on your goods: none while a peace treaty waives it (flags.waive_<id>), more if yours is above 20%. */
export const tariffOnYou = (S: G, g: Government) => (S.day < (S.flags['waive_' + g.id] ?? 0) ? 0 : foreignTariff(g) + (S.tariff > 20 ? RETALIATE : 0));
/** How much of a trade treaty's value survives a tariff: 1.08 at 6%, 0.96 at 12%, 0.78 at 21%. */
export const tariffFactor = (t: number) => Math.max(0.6, Math.min(1.2, 1.2 - t / 50));
/** What a trade treaty with a government earns you, and it, each year: less the higher its tariff on your goods. */
export const tradeIncome = (S: G, g: Government) => Math.round(openness(g) * (6 + g.relations / 10) * tariffFactor(tariffOnYou(S, g))) + antariNetwork(S, g.id);
/** Tolls a government's traders pay on your lanes a year once you open them to it. They go to whoever runs your lanes. */
export const transit = (g: Government) => (g.lanes ? Math.round(5 * openness(g)) : 0);
export const customs = (S: G) => RIVALS.reduce((a, id) => a + (S.neighbours[id].treaty ? tradeIncome(S, S.neighbours[id]) : 0) + (S.ind.lanes === 'state' ? transit(S.neighbours[id]) : 0), 0);
/** A non-aggression pact needs this much goodwill and NAP_COST authority. A government renounces it below NAP_BREAK, with a year's notice. */
export const NAP_AT = 45;
export const NAP_COST = 5;
export const NAP_BREAK = 20;
export const LANES_AT = 50;
/** A government arms against you if relations are poor, unless you have a non-aggression pact. */
export const distrustsYou = (g: Government) => g.relations < WARY_BELOW && !g.nap;
export const napNotice = (S: G, id: Rival) => Math.max(0, (S.flags['napEnd_' + id] ?? 0) - S.day);
export const canNap = (S: G, g: Government) => S.war?.enemy !== g.id && !g.nap && g.relations >= NAP_AT && S.auth >= NAP_COST;
export const canOpenLanes = (g: Government) => g.treaty && !g.lanes && g.relations >= LANES_AT;
export const dispatchCost = 60;
export const pactCost = 10;
export const pactThreshold = 55;
export const canTrade = (S: G, g: Government) => S.war?.enemy !== g.id && !g.treaty && g.relations >= pactThreshold && S.auth >= pactCost;
export const tariffEffect = (S: G) => annualTariffEffect(S, rate => rate <= 12 ? 1 : rate <= 20 ? -1 : -3);
