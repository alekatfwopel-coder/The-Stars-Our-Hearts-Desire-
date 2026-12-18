// Strategic layer for foreign governments. Static map data is never changed.
import { EMPIRES, HOME, REALM, worldsOf, type EmpId, type RealmWorld } from './region';
import type { GameState as G } from './types';

export type Rival = Exclude<EmpId, 'hearth'>;
export const RIVALS = (Object.keys(EMPIRES) as EmpId[]).filter((e): e is Rival => e !== HOME);
export interface Government {
  id: Rival;
  cash: number;
  ships: number;
  relations: number;
  treaty: boolean;
  missionReady: number;
  population: Record<number, number>;
  decision: string;
}

export function neighbours(): Record<Rival, Government> {
  return Object.fromEntries(RIVALS.map(id => [id, {
    id, cash: 160, ships: id === 'marches' ? 7 : 3, relations: id === 'ports' ? 60 : id === 'marches' ? 32 : 45,
    treaty: false, missionReady: 0, population: Object.fromEntries(worldsOf(id).map(w => [w.id, w.pop])),
    decision: 'The first budget has yet to close.',
  }])) as Record<Rival, Government>;
}

export function currentWorld(S: G, w: RealmWorld) {
  if (!w.emp || w.emp === 'hearth') return w;
  return { ...w, pop: S.neighbours[w.emp].population[w.id] };
}
export const foreignWorld = (S: G, id: number) => {
  const w = REALM.find(r => r.id === id);
  return w && currentWorld(S, w);
};
export const foreignColonies = (S: G, id: EmpId) => worldsOf(id).map(w => currentWorld(S, w)).filter(w => w.pop > 0);
export const openness = (g: Government) => EMPIRES[g.id].ind.ships === 'open' ? 1.15 : EMPIRES[g.id].ind.ships === 'state' ? 0.75 : 0.95;
export const tradeIncome = (g: Government) => Math.round(openness(g) * (6 + g.relations / 10));
export const customs = (S: G) => RIVALS.reduce((a, id) => a + (S.neighbours[id].treaty ? tradeIncome(S.neighbours[id]) : 0), 0);
export const dispatchCost = 60;
export const pactCost = 10;
export const pactThreshold = 55;
export const canTrade = (S: G, g: Government) => S.war?.enemy !== g.id && !g.treaty && g.relations >= pactThreshold && S.auth >= pactCost;
export const tariffEffect = (S: G) => S.tariff <= 12 ? 1 : S.tariff <= 20 ? -1 : -3;
