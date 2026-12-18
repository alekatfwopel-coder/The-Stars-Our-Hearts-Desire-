import { avail, clamp, fleetStr, note, sys, totalDebt } from './core';
import { sinceDefault } from './credit';
import { YEAR } from './data';
import {
  ARM_SHIPS, canTrade, foreignTariff, dispatchCost, openness, outlook, pactCost, POLICY, RIVALS, TEMPER, tariffEffect, tradeIncome, WARY_BELOW,
  type Government, type Policy, type Rival,
} from './neighbours';
import { EMPIRES, worldsOf } from './region';
import { rand } from './rng';
import { groupsFor, worldGroups } from './peoples';
import { isClaim } from './claims';
import type { GameState as G, Pressure } from './types';
import { partners, rivalsOf, tie, tieTrade, tiesYear } from './ties';

/** The seat of the Antar in your realm, which the Throne of Antar watches. */
export const ANTARI_SEAT = 3;
const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Why a government's view of you moves each year, cause by cause, already scaled by how fast it changes its mind.
 * Frozen during a war with it.
 */
export function relPress(S: G, g: Government): Pressure[] {
  if (S.war?.enemy === g.id) return [];
  const O = outlook(g.id), L: Pressure[] = [];
  const add = (t: string, v: number) => { if (Math.abs(v * O.pace) >= 0.05) L.push({ t, v: r1(v * O.pace) }); };
  const counts = O.trade === 1 ? '' : O.trade === 2 ? ', counted twice' : O.trade < 1 ? ', counted half' : ', counted half again';
  add(`Your ${S.tariff}% tariff${counts}`, tariffEffect(S) * O.trade);
  if (g.treaty) add('Your trade treaty', 1);
  if (g.policy === 'trade') add('Its trade policy', 1);
  add(`Drifts back toward its usual view of you (${O.base})`, (O.base - g.relations) / 10);
  if (g.id === 'throne') {
    const c = sys(S, ANTARI_SEAT);
    if (c.sec) add(`${c.name}, the Antari seat, broke away from you`, -3);
    else if (c.gw >= 60) add(`${c.name}, the Antari seat, is content (goodwill ${Math.round(c.gw)})`, 1);
    else if (c.gw < 35) add(`${c.name}, the Antari seat, is unhappy (goodwill ${Math.round(c.gw)})`, -2);
  } else if (g.id === 'houses') {
    const t = S.neighbours.throne.relations;
    add(`Follows the Throne's view of you (${Math.round(t)})`, (t - g.relations) / 10);
  } else if (g.id === 'vantor') {
    const ago = sinceDefault(S);
    if (ago < 10) add(`You defaulted ${Math.floor(ago)} years ago`, -3);
    else if (totalDebt(S) > 3 * Math.max(60, S.lastRev)) add('You owe more than three years of revenue', -1);
    else if (ago === Infinity) add('You have never defaulted', 0.5);
  } else if (g.id === 'marches') {
    const f = fleetStr(S);
    add(f >= g.ships ? `Your navy (${r1(f)}) matches its ${g.ships} ships` : `Your navy (${r1(f)}) is weaker than its ${g.ships} ships`, f >= g.ships ? 1 : -1);
  }
  // Your treaties with its friends and its rivals.
  for (const x of RIVALS) {
    if (x === g.id || !S.neighbours[x].treaty) continue;
    const t = tie(S, g.id, x), name = EMPIRES[x].short;
    if (t.pact) add(`You trade with ${name}, its treaty partner`, 0.5);
    else if (t.rel < WARY_BELOW) add(`You trade with ${name}, which it distrusts`, -1);
  }
  return L;
}

/** Every few years a government reviews its line, choosing at random weighted by its temperament and situation. */
export function policyWeights(S: G, g: Government): Record<Policy, number> {
  const lean = TEMPER[g.id].lean, claims = worldsOf(g.id).some((w) => isClaim(S.sys[w.id]) && S.sys[w.id].found < 0);
  return {
    expand: claims ? lean.expand : 0,
    arm: lean.arm * (g.relations < WARY_BELOW || rivalsOf(S, g.id).length ? 2 : 1),
    trade: lean.trade * (g.treaty ? 1.5 : 1),
    hoard: lean.hoard * (g.cash < 100 ? 1.5 : 1),
  };
}

function review(S: G, g: Government) {
  const W = policyWeights(S, g), keys = Object.keys(W) as Policy[], total = keys.reduce((a, k) => a + W[k], 0);
  let r = rand(S) * total, pick: Policy = 'hoard';
  for (const k of keys) { if (r < W[k]) { pick = k; break; } r -= W[k]; }
  const years = 5 + Math.floor(rand(S) * 4);
  if (g.policy !== pick && g.review > 0) note(S, `${EMPIRES[g.id].name} turned to ${POLICY[pick].name.toLowerCase()} for ${years} years.`);
  g.policy = pick;
  g.review = S.day + years * YEAR;
}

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
    note(S, `A treaty with ${name} opens trade worth ${tradeIncome(S, g)} cr a year to each partner.`, 'good');
  } else if (order === 'withdraw' && g.treaty) {
    g.treaty = false;
    g.relations = Math.max(0, g.relations - 20);
    note(S, `You left the treaty with ${name}. Relations −20.`, 'bad');
  }
  S.pets = S.pets.filter(p => p.type !== 'treaty' || p.p.realm !== id || !g.treaty);
}

/** What a government's tariff brings in a year: more the more partners it trades with. */
export const dutiesOf = (S: G, g: Government) => Math.round(foreignTariff(g) * (1 + partners(S, g.id).length + (g.treaty ? 1 : 0)) / 4);

// Foreign budgets use population and shipbuilding policy as a proxy for domestic trade.
function invest(S: G, g: Government) {
  const worlds = worldsOf(g.id).filter((w) => S.sys[w.id].owner === g.id && S.sys[w.id].k === 'foreign'), capital = worlds.find(w => w.cap)!, O = outlook(g.id);
  for (const w of worlds) {
    const s = S.sys[w.id];
    if (s.pop) s.pop = Math.round(100 * s.pop * (s.pop < 10 ? 1.08 : 1.01)) / 100;
  }
  const tax = Math.round(2 * openness(g) * worlds.reduce((a, w) => a + S.sys[w.id].pop, 0));
  const trade = (g.treaty ? tradeIncome(S, g) : 0) + tieTrade(S, g.id), duties = dutiesOf(S, g), net = tax + duties + trade - 5 * g.ships;
  g.cash = Math.max(0, g.cash + net);
  const target = worlds.filter(w => !S.sys[w.id].pop && S.sys[w.id].found < 0).sort((a,b) =>
    Math.hypot(a.x - capital.x, a.y - capital.y) - Math.hypot(b.x - capital.x, b.y - capital.y))[0];
  const foes = rivalsOf(S, g.id), desired = O.patrol + (g.policy === 'arm' || g.relations < WARY_BELOW || foes.length ? ARM_SHIPS : 0);
  const why = g.policy === 'arm' ? ', as it is rearming' : g.relations < WARY_BELOW ? ', as it distrusts you' : foes.length ? `, as it distrusts ${foes.map((f) => EMPIRES[f].short).join(' and ')} next door` : '';
  const keep = g.policy === 'expand' ? 0 : O.reserve;
  if (g.ships < desired && g.cash >= O.ship && net >= 5) {
    g.cash -= O.ship; g.ships++;
    g.decision = `Commissioned a warship for ${O.ship} cr, toward the ${desired} it wants${why}.`;
  } else if (target && g.policy !== 'hoard' && g.cash >= O.colony + keep) {
    g.cash -= O.colony; Object.assign(S.sys[target.id], { pop: 2, groups: groupsFor(worldGroups(g.id, target.id)) });
    g.decision = `Settled ${target.name}, the nearest empty claim, for ${O.colony} cr.`;
    note(S, `${EMPIRES[g.id].short} settled ${target.name}.`);
  } else if (!target) {
    g.decision = 'Holding reserves. All its claims are settled.';
  } else if (g.policy === 'hoard') {
    g.decision = `Saving. Its thrift policy settles nothing, not even ${target.name}.`;
  } else {
    g.decision = `Saving for ${target.name}, the nearest empty claim: ${O.colony} cr${keep ? ` plus ${keep} cr it keeps back` : ''}.`;
  }
  g.decision += ` Taxes ${tax} cr, duties ${duties} cr from its ${foreignTariff(g)}% tariff, trade ${trade} cr, net ${net} cr before investment.`;
}

export function foreignYear(S: G) {
  tiesYear(S);
  for (const id of RIVALS) {
    const g = S.neighbours[id];
    if (S.day >= g.review) review(S, g);
    g.relations = clamp(g.relations + relPress(S, g).reduce((a, p) => a + p.v, 0), 0, 100);
    if (g.treaty && g.relations < 40) {
      g.treaty = false;
      note(S, `${EMPIRES[id].name} left the treaty as relations fell below 40.`, 'bad');
    }
    invest(S, g);
  }
}
