// Colonies come of age: as a colony grows larger, older under your rule and farther from Hearth, its assembly expects
// less of itself, and while you govern it closely it wants more say.
import { describe, expect, it } from 'vitest';
import { AGE_FLOOR, AGE_GW_K, agePress, consentParts, consentPress, consentTarget, dist, econ, FAR_MAX, farPress, maturity, newGame, PROSPER_MAX, pressures, sys, YEAR } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1, harrowgate = 19;

describe('coming of age', () => {
  it('starts from tradition and falls with size, years and distance, each capped', () => {
    const S = newGame(4), t = sys(S, tarrow);
    t.pop = 4;
    expect(consentParts(S, t)).toEqual([{ t: 'Local tradition', v: 70 }]);
    t.pop = 18; S.day = 9 * YEAR;
    const P = consentParts(S, t);
    expect(P.find((p) => p.t.startsWith('Grown to 18 million'))!.v).toBe(-10); // 13 over, capped at 10
    expect(P.find((p) => p.t.startsWith('9 years under your rule'))!.v).toBe(-3);
    expect(P.some((p) => p.t === 'Far from Hearth')).toBe(false); // Tarrow is close
    expect(consentTarget(S, t)).toBe(57);
    const h = sys(S, harrowgate);
    Object.assign(h, { k: 'col', pop: 2, found: S.day, by: 'state' });
    expect(dist(sys(S, 0), h)).toBeGreaterThan(750);
    expect(consentParts(S, h).find((p) => p.t === 'Far from Hearth')!.v).toBe(-10);
    Object.assign(h, { by: 'ind', pop: 20, found: 0 }); S.day = 40 * YEAR;
    expect(consentTarget(S, h)).toBe(AGE_FLOOR); // free settlers' 45, less 10 each for size, years and distance
  });

  it('draws consent toward the target over the years', () => {
    const S = newGame(4), t = sys(S, tarrow);
    t.pop = 18; t.consent = 70; S.day = 9 * YEAR;
    expect(consentPress(S, t)[0]).toMatchObject({ t: 'Settling toward 57, what it expects of itself', v: -1.3 });
  });

  it('makes a chartered colony come of age want more say, but not one that governs itself or is a core province', () => {
    const S = newGame(4), t = sys(S, tarrow);
    t.pop = 18; S.day = 9 * YEAR;
    expect(maturity(S, t)).toBe(13);
    t.rung = 'chartered'; expect(agePress(S, t)!.v).toBeCloseTo(-13 / AGE_GW_K, 6);
    t.rung = 'core'; expect(agePress(S, t)).toBeUndefined(); // part of the realm proper: it misses home rule in its own way
    t.rung = 'autonomous'; expect(agePress(S, t)).toBeUndefined();
    t.rung = 'chartered';
    expect(pressures(S, t, econ(S)).some((p) => p.t.startsWith('Come of age'))).toBe(true);
  });

  it('makes far colonies feel the centre less, and caps prosperity from trade', () => {
    const S = newGame(4), h = sys(S, harrowgate);
    expect(farPress(S, sys(S, tarrow))).toBeUndefined();
    Object.assign(h, { k: 'col', pop: 2, found: S.day, by: 'state' });
    expect(farPress(S, h)!.v).toBe(-FAR_MAX);
    for (const c of [1, 2, 3].map((id) => sys(S, id))) {
      const p = pressures(S, c, econ(S)).find((x) => x.t === 'Prosperity from trade');
      if (p) expect(p.v).toBeLessThanOrEqual(PROSPER_MAX);
    }
  });

  it('explains itself', () => {
    const S = newGame(4), E = econ(S);
    for (const k of ['t:age', 't:far', 't:prosperity']) expect(tip(S, E, k), k).not.toBeNull();
    expect(tip(S, E, `neg:${tarrow}`)!.body).toContain('Settles toward');
  });
});
