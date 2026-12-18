import { avail, clamp, note } from './core';
import { COLONY_COST, YEAR } from './data';
import { canTrade, dispatchCost, openness, pactCost, RIVALS, tariffEffect, tradeIncome, type Government, type Rival } from './neighbours';
import { EMPIRES, worldsOf } from './region';
import type { GameState as G } from './types';

export type DiplomaticOrder = 'mission' | 'trade' | 'withdraw';
export function diplomacy(S: G, id: Rival, order: DiplomaticOrder) {
  if (!RIVALS.includes(id)) return 'No such government.';
  if (S.war?.enemy === id) return 'Negotiate peace first.';
  const g = S.neighbours[id], name = EMPIRES[id].name;
  if (order === 'mission') {
    if (g.missionReady > S.day || avail(S) < dispatchCost) return 'An embassy needs 60 cr and two years between missions.';
    S.spent += dispatchCost;
    g.missionReady = S.day + 2 * YEAR;
    g.relations = Math.min(100, g.relations + 15);
    note(S, `Your embassy reached ${name}. Relations +15.`);
  } else if (order === 'trade') {
    if (!canTrade(S, g)) return 'A trade treaty needs 55 relations and 10 authority.';
    S.auth -= pactCost;
    g.treaty = true;
    note(S, `A treaty with ${name} opens trade worth ${tradeIncome(g)} cr a year to each partner.`, 'good');
  } else if (order === 'withdraw' && g.treaty) {
    g.treaty = false;
    g.relations = Math.max(0, g.relations - 20);
    note(S, `You left the treaty with ${name}. Relations −20.`, 'bad');
  }
  S.pets = S.pets.filter(p => p.type !== 'treaty' || p.p.realm !== id || !g.treaty);
}

// Foreign budgets use population and shipbuilding policy as a proxy for domestic trade.
function invest(S: G, g: Government) {
  const worlds = worldsOf(g.id), capital = worlds.find(w => w.cap)!;
  for (const w of worlds) {
    const pop = g.population[w.id];
    if (pop) g.population[w.id] = Math.round(100 * pop * (pop < 10 ? 1.08 : 1.01)) / 100;
  }
  const tax = Math.round(2 * openness(g) * Object.values(g.population).reduce((a, b) => a + b, 0));
  const net = tax + (g.treaty ? tradeIncome(g) : 0) - 5 * g.ships;
  g.cash = Math.max(0, g.cash + net);
  const target = worlds.filter(w => !g.population[w.id]).sort((a,b) =>
    Math.hypot(a.x - capital.x, a.y - capital.y) - Math.hypot(b.x - capital.x, b.y - capital.y))[0];
  const desired = g.id === 'marches' ? 10 : g.relations < 35 ? 7 : 4;
  if (g.ships < desired && g.cash >= 70 && net >= 5) {
    g.cash -= 70; g.ships++;
    g.decision = `Commissioned a ship for 70 cr to reach a patrol force of ${desired}.`;
  } else if (target && g.cash >= COLONY_COST) {
    g.cash -= COLONY_COST; g.population[target.id] = 2;
    g.decision = `Settled ${target.name}, the nearest empty claim, for ${COLONY_COST} cr.`;
    note(S, `${EMPIRES[g.id].short} settled ${target.name}.`);
  } else {
    g.decision = target ? `Saving for ${target.name}, the nearest empty claim.` : 'Holding reserves. All claims are settled.';
  }
  g.decision += ` Taxes ${tax} cr, trade ${g.treaty ? tradeIncome(g) : 0} cr, net ${net} cr before investment.`;
}

export function foreignYear(S: G) {
  for (const id of RIVALS) {
    const g = S.neighbours[id];
    if (S.war?.enemy !== id) g.relations = clamp(g.relations + tariffEffect(S) + (g.treaty ? 1 : 0), 0, 100);
    if (g.treaty && g.relations < 40) {
      g.treaty = false;
      note(S, `${EMPIRES[id].name} left the treaty as relations fell below 40.`, 'bad');
    }
    invest(S, g);
  }
}
