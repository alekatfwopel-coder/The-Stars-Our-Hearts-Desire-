import { expect, it } from 'vitest';
import { abroadIncome, abroadPress, branchIncome, coPress, companyVoice, econ, newGame, PETITIONS, relPress, tradesIn } from '../src/sim';

it('lets the companies trade in some of the other empires, earning more where you have treaties', () => {
  const S = newGame(1);
  expect(tradesIn('ost', 'houses')).toBe(true);
  expect(tradesIn('ost', 'integrate')).toBe(false);
  expect(tradesIn('mer', 'vantor')).toBe(true);
  const before = branchIncome(S, 'mer', 'vantor');
  expect(before).toBeGreaterThan(0);
  S.neighbours.vantor.treaty = true;
  expect(branchIncome(S, 'mer', 'vantor')).toBeGreaterThan(before);
  expect(econ(S).ci.mer.abroad).toBe(abroadIncome(S, 'mer'));
  // Nothing while you are at war there.
  S.war = { enemy: 'vantor', front: 1, battle: 0, wins: 0, losses: 0, hired: [], report: [], cause: [], demand: 'indemnity', held: [], since: 0 };
  expect(branchIncome(S, 'mer', 'vantor')).toBe(0);
  expect(abroadPress(S, 'mer').some((p) => p.t.includes('war with Vantor') && p.v < 0)).toBe(true);
});

it('moves a company\'s opinion with your treaties and quarrels where it trades', () => {
  const S = newGame(2);
  S.neighbours.ports.treaty = true;
  S.neighbours.houses.relations = 10;
  const P = coPress(S, 'ost');
  expect(P.find((p) => p.t.includes('treaties where it does business'))!.v).toBe(0.5);
  expect(P.find((p) => p.t.includes('quarrel with Houses'))!.v).toBe(-1);
});

it('lets what a company thinks of you be heard abroad, twice as loud in its home', () => {
  const S = newGame(3);
  S.co.ost.op = 80; S.co.mer.op = 20;
  expect(companyVoice(S, 'houses').find((p) => p.t.includes('Ostrevan'))!.v).toBe(0.6);
  expect(companyVoice(S, 'throne').find((p) => p.t.includes('Ostrevan'))!.v).toBe(0.3);
  expect(companyVoice(S, 'vantor').find((p) => p.t.includes('Meridian'))!.v).toBe(-0.3);
  expect(companyVoice(S, 'integrate')).toEqual([]);
  expect(relPress(S, S.neighbours.houses).some((p) => p.t.includes('one of its great houses'))).toBe(true);
});

it('has the companies urge a trade treaty, and thanks you for it', () => {
  const S = newGame(4);
  S.neighbours.ports.relations = 70;
  const v = PETITIONS.treaty(S, { realm: 'ports' });
  expect(v.text).toMatch(/Meridian and Ostrevan, which trade with us, urge you/);
  const op = S.co.mer.op;
  v.opts[0].f();
  expect(S.neighbours.ports.treaty).toBe(true);
  expect(S.co.mer.op).toBe(op + 3);
});
