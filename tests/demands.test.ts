// Bloc demands: a bloc asks for something specific with a deadline; meeting it raises its support and your authority,
// failing it lowers both.
import { describe, expect, it } from 'vitest';
import { askText, DEMAND_AUTH, DEMAND_SUPPORT, DEMAND_YEARS, demandsMonth, demandsYear, econ, met, migrate, newGame, run, YEAR } from '../src/sim';
import type { BlocDemand, GameState } from '../src/sim';
import { tip } from '../src/ui/tips';

const ask = (S: GameState, d: Omit<BlocDemand, 'from' | 'due'>) => { const x = { ...d, from: S.day, due: S.day + DEMAND_YEARS * YEAR }; S.demands.push(x); return x; };

describe('bloc demands', () => {
  it('rewards a demand met in time', () => {
    const S = newGame(4);
    S.auth = 50;
    const d = ask(S, { b: 'navy', k: 'ships', at: S.fleet.ships.length });
    expect(askText(d)).toBe(`A fleet of ${S.fleet.ships.length + 2} warships`);
    const sup = S.regime.blocs.navy;
    demandsMonth(S);
    expect(S.demands).toHaveLength(1); // not yet
    S.budget += 500;
    run(S, { type: 'commission' }); run(S, { type: 'commission' });
    expect(met(S, d)).toBe(true);
    demandsMonth(S);
    expect(S.demands).toHaveLength(0);
    expect(S.regime.blocs.navy).toBeCloseTo(sup + DEMAND_SUPPORT, 6);
    expect(S.auth).toBe(50 + DEMAND_AUTH);
  });

  it('punishes a demand left past its deadline', () => {
    const S = newGame(4);
    S.auth = 50;
    const d = ask(S, { b: 'chancery', k: 'program', at: Object.keys(S.progs).length });
    const sup = S.regime.blocs.chancery;
    S.day = d.due;
    demandsMonth(S);
    expect(S.demands).toHaveLength(0);
    expect(S.regime.blocs.chancery).toBeCloseTo(sup - DEMAND_SUPPORT, 6);
    expect(S.auth).toBe(50 - DEMAND_AUTH);
  });

  it('asks for falling numbers where that is what a bloc wants', () => {
    const S = newGame(4);
    S.tariff = 14;
    const d = ask(S, { b: 'merchants', k: 'tariff', at: 14 });
    expect(askText(d)).toBe('The tariff down to 10%');
    expect(met(S, d)).toBe(false);
    S.tariff = 10;
    expect(met(S, d)).toBe(true);
  });

  it('lets a demand lapse when its bloc leaves the government', () => {
    const S = newGame(4); // a monarchy: the merchants sit in an assembly, not at court
    S.auth = 50;
    ask(S, { b: 'merchants', k: 'tariff', at: 14 });
    demandsMonth(S);
    expect(S.demands).toHaveLength(0);
    expect(S.auth).toBe(50);
  });

  it('comes from the blocs of the government, one at a time, more readily from the unhappy', () => {
    const S = newGame(4);
    for (const b of ['chancery', 'navy', 'families'] as const) S.regime.blocs[b] = 0; // furious: the chance is 70% a year
    let years = 0;
    while (S.demands.length < 3 && years < 20) { demandsYear(S); S.day += YEAR; years++; }
    expect(new Set(S.demands.map((d) => d.b))).toEqual(new Set(['chancery', 'navy', 'families']));
    const n = S.demands.length;
    demandsYear(S);
    expect(S.demands.length).toBe(n); // one pending demand per bloc
  });

  it('upgrades older saves and explains itself', () => {
    const old = JSON.parse(JSON.stringify(newGame(4)));
    delete old.demands; old.v = 47;
    expect(migrate(old)!.demands).toEqual([]);
    const S = newGame(4);
    ask(S, { b: 'navy', k: 'ships', at: 3 });
    expect(tip(S, econ(S), 't:demands')).not.toBeNull();
    expect(tip(S, econ(S), 'bloc:navy')!.body).toContain('Its demand');
  });
});
