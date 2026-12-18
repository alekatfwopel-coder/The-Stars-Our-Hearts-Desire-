import { expect, it } from 'vitest';
import { advance, blocPress, migrate, newGame, relPress, replay, run, YEAR, type GameState } from '../src/sim';

const rate = (S: GameState, v: number) => run(S, { type: 'rate', which: 'tariff', v });
const ports = (S: GameState) => relPress(S, S.neighbours.ports).find(p => p.t.includes('tariff'))?.v ?? 0;
const merchants = (S: GameState) => blocPress(S, 'merchants').find(p => /tariff/i.test(p.t))?.v ?? 0;

it('does not erase a year of high tariffs on the last day', () => {
  const S = newGame(11);
  rate(S, 25);
  advance(S, YEAR - 1);
  const T = structuredClone(S);
  rate(S, 10);
  expect(ports(S)).toBe(-6);
  expect(merchants(S)).toBeCloseTo(-2, 1);
  advance(S, 1);
  advance(T, 1);
  expect(S.neighbours.ports.relations).toBe(T.neighbours.ports.relations);
  expect(ports(S)).toBe(2);
  expect(merchants(S)).toBe(0);
  expect(replay(11, S.cmds, S.day)).toEqual(S);
});

it('weights each rate by time in force, including after a save or an upgrade', () => {
  const S = newGame(22);
  rate(S, 25);
  advance(S, YEAR / 2);
  const raw = JSON.parse(JSON.stringify(S));
  raw.v = 35;
  delete raw.acc.tariffDays;
  for (const T of [S, migrate(raw)!]) {
    rate(T, 10);
    expect(ports(T)).toBe(-2); // half a year each at −6 and +2
    expect(merchants(T)).toBe(-1);
    expect(migrate(JSON.parse(JSON.stringify(T)))).toEqual(T);
  }
});
