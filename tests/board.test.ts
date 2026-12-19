import { expect, it } from 'vitest';
import { addPetition, advance, authPress, bid, lightGate, newGame, pressures, run, YEAR } from '../src/sim';

it('requires the entire network price before granting a lane charter', () => {
  const S = newGame(11);
  lightGate(S, 3, 'state'); lightGate(S, 2, 'state'); // three state lanes: 75 cr of network on top of the fee
  expect(S.lanes.length).toBe(3);
  expect(bid(S, 'lanes', 'ost').ok).toBe(false);
  expect(run(S, { type: 'charter', k: 'lanes', co: 'ost' })).toMatch(/cannot afford \d+ cr including the lanes/);
  expect(S.co.ost.cash).toBe(80);
  expect(S.auth).toBe(30);
});

it('turns a council refusal into a choice between a compromise and a squeeze', () => {
  const S = newGame(5);
  addPetition(S, 'council');
  run(S, { type: 'answer', id: S.pets.find(p => p.type === 'council')!.id, i: 1 });
  advance(S, YEAR);
  const id = S.pets.find(p => p.type === 'hearing')!.id, T = structuredClone(S);
  run(S, { type: 'answer', id, i: 1 });
  expect(run(S, { type: 'loan' })).toMatch(/frozen/);
  expect(pressures(S, S.sys[2]).some(p => p.t.includes('funds'))).toBe(true);
  run(T, { type: 'answer', id, i: 0 });
  expect(authPress(T).some(p => p.t.includes('observer'))).toBe(true);
  T.day += 4 * YEAR;
  expect(authPress(T).some(p => p.t.includes('observer'))).toBe(false);
});

it('books unpaid invoices as debt without overdrawing Meridian', () => {
  const S = newGame(1);
  S.day = YEAR - 1; S.spent = S.budget; S.acc.cost = 500; S.co.mer.cash = 10;
  advance(S, 1);
  expect(S.co.mer.cash).toBe(0);
  expect(S.debt + S.bonds[0].amt).toBeCloseTo(500, 0);
});
