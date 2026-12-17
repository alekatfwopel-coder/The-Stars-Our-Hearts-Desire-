// Invariants for the simulation. Run with `npm test`.
import { describe, expect, it } from 'vitest';
import { advance, econ, newGame, YEAR, type GameState } from '../src/sim';
import { BOTS, playGame } from '../scripts/bots';

function numbersAreFinite(v: unknown, path = 'S'): string[] {
  if (typeof v === 'number') return Number.isFinite(v) ? [] : [path];
  if (Array.isArray(v)) return v.flatMap((x, i) => numbersAreFinite(x, `${path}[${i}]`));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => numbersAreFinite(x, `${path}.${k}`));
  return [];
}

describe('simulation', () => {
  it('is deterministic for a given seed', () => {
    const a = newGame(123), b = newGame(123);
    advance(a, 5 * YEAR); advance(b, 5 * YEAR);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('survives a save/load round trip mid-game', () => {
    const a = newGame(7);
    advance(a, 2 * YEAR + 17);
    const b: GameState = JSON.parse(JSON.stringify(a));
    advance(a, 3 * YEAR); advance(b, 3 * YEAR);
    expect(JSON.stringify(b)).toEqual(JSON.stringify(a));
  });

  it('starts with a sensible economy', () => {
    const E = econ(newGame(1));
    expect(E.revT).toBeGreaterThan(100);
    expect(E.net).toBeGreaterThan(0);
    expect(E.total).toBeGreaterThan(100);
  });

  for (const name of Object.keys(BOTS)) {
    it(`a full game played by the ${name} bot ends cleanly`, () => {
      const r = playGame(BOTS[name], 99);
      expect(r.result).toBeTruthy();
      expect(Number.isFinite(r.score)).toBe(true);
    });
  }

  it('never produces NaN or Infinity in state', () => {
    const S = newGame(5);
    while (!S.over) { BOTS.charterer(S); advance(S, 30); S.events.length = 0; }
    expect(numbersAreFinite(S)).toEqual([]);
  });
});
