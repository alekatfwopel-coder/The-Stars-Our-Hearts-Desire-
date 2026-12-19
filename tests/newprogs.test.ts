// The revenue service, the colonial development bank, the settlement office and the board of trade.
import { expect, it } from 'vitest';
import {
  advance, avgProd, avoided, BANK_GROW, econ, REVENUE_COLLECT, cargoCost, COLONY_COST, courtsYear, freight, GATE_COST, live, newGame, progE, REVENUE_AVOID, REVENUE_SKIM,
  SETTLE_CUT, SETTLE_SUPPORT, settlerCost, skim, TRADE_EFF, YEAR, type GameState, type ProgKey,
} from '../src/sim';

/** Give a program at full funding and fully grown. */
const grown = (S: GameState, k: ProgKey) => { S.progs[k] = { fund: 150, over: 6, since: S.day - 3 * YEAR, run: 'bureau', rev: -1 }; return progE(S, k); };

it('the revenue service cuts tax avoidance, claws back skimming and exposes skimmers', () => {
  const S = newGame(4);
  S.co.mer.op = 10; // distrust: avoids 20 points
  const before = avoided(S, 'mer');
  const c = live(S)[0];
  c.gov.skimming = true; c.gov.known = false;
  expect(skim(S, c)).toBe(0.75);
  const e = grown(S, 'revenue');
  expect(avoided(S, 'mer')).toBeCloseTo(Math.max(0, before - REVENUE_AVOID * e), 10);
  expect(skim(S, c)).toBeCloseTo(0.75 + REVENUE_SKIM * e, 10);
  for (let i = 0; i < 20 && !c.gov.known; i++) courtsYear(S);
  expect(c.gov.known).toBe(true);
  expect(S.log.some((l) => /revenue service found/.test(l.t))).toBe(true);
});

it('the development bank lifts only the colonies below the average', () => {
  const S = newGame(4), L = live(S), mean = avgProd(S);
  const lo = L.filter((c) => c.prod < mean), hi = L.filter((c) => c.prod >= mean);
  expect(lo.length && hi.length).toBeTruthy();
  const T = JSON.parse(JSON.stringify(S)) as GameState;
  const e = grown(S, 'bank');
  advance(S, 30); advance(T, 30);
  for (const c of lo) expect(c.prod - T.sys[c.id].prod).toBeCloseTo(BANK_GROW * e * (30 / YEAR), 6);
  for (const c of hi) expect(c.prod).toBeCloseTo(T.sys[c.id].prod, 5); // only the knock-on from more trade with the others
});

it('the settlement office makes expeditions and young colonies cheaper', () => {
  const S = newGame(4);
  expect(cargoCost(S, { col: true, kit: false, gate: true })).toBe(COLONY_COST + GATE_COST);
  S.sys[6].found = S.day; S.sys[6].k = 'col'; S.sys[6].by = 'state';
  const support = settlerCost(S);
  const e = grown(S, 'settlement');
  expect(cargoCost(S, { col: true, kit: false, gate: true })).toBe(Math.round(COLONY_COST * (1 - SETTLE_CUT * e)) + GATE_COST);
  expect(settlerCost(S)).toBeCloseTo(support * (1 - SETTLE_SUPPORT * e), 10);
});

it('the board of trade makes trade more efficient', () => {
  const S = newGame(4), f = freight(S);
  const e = grown(S, 'trade');
  expect(freight(S)).toBeCloseTo(f * (1 + TRADE_EFF * e), 10);
});

it('the revenue service collects more of the customs, duties, monopolies and head taxes', () => {
  const S = newGame(4), E = econ(S);
  const e = grown(S, 'revenue'), F = econ(S);
  for (const k of ['customs', 'duty', 'mono', 'arms', 'head'] as const) expect(F.rev[k]).toBeCloseTo(E.rev[k] * (1 + REVENUE_COLLECT * e), 6);
  expect(F.rev.core).toBe(E.rev.core);
});
