// Your government at home: power blocs, the authority they give, and the monarch.
import { describe, expect, it } from 'vitest';
import { tip } from '../src/ui/tips';
import { econ, advance, authPress, blocPress, COUP_BELOW, migrate, newGame, politicsYear, pressures, REFORM_COST, run, sumP, YEAR } from '../src/sim';

describe('government', () => {
  it('starts as a monarchy whose blocs give authority by their support', () => {
    const S = newGame(3);
    expect(S.regime.type).toBe('monarchy');
    S.regime.blocs.navy = 80;
    const t = authPress(S).find((p) => p.t.startsWith('The navy'));
    expect(t?.v).toBe(6); // (80 − 50) / 5
    S.regime.blocs.chancery = 20; // the monarch's favourite counts half as much again
    expect(authPress(S).find((p) => p.t.startsWith('The Chancery'))?.v).toBe(-9);
  });

  it('moves the Chancery with how much of the economy the state runs', () => {
    const S = newGame(3), before = sumP(blocPress(S, 'chancery'));
    S.ind.ships = 'open'; S.ind.arms = 'open';
    expect(sumP(blocPress(S, 'chancery'))).toBeLessThan(before - 3);
  });

  it('pleases the navy with a victory and angers it with a defeat', () => {
    const S = newGame(3), base = sumP(blocPress(S, 'navy'));
    S.flags.navyWon = S.day + YEAR;
    expect(sumP(blocPress(S, 'navy'))).toBe(base + 5);
    S.flags.navyWon = -1; S.flags.navyLost = S.day + YEAR;
    expect(sumP(blocPress(S, 'navy'))).toBe(base - 5);
  });

  it('crowns an heir when the monarch dies, favouring a bloc of their own', () => {
    const S = newGame(3), old = S.regime.leader.name;
    S.regime.leader.born = S.day - 140 * YEAR; // certain to die
    S.auth = 80;
    politicsYear(S);
    expect(S.regime.leader.name).not.toBe(old);
    expect(S.regime.leader.since).toBe(S.day);
    expect(S.auth).toBe(60);
    expect(S.log.some((l) => l.t.includes('has died'))).toBe(true);
  });

  it('lets a bloc pushed too far stage a coup, never the one the monarch favours', () => {
    let coups = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const S = newGame(seed);
      S.regime.blocs.chancery = 0; // the favourite: never moves against its own monarch
      S.regime.blocs.families = 0;
      S.regime.blocs.navy = 50;
      S.sys[1].gw = S.sys[2].gw = S.sys[3].gw = 0;
      politicsYear(S);
      if (S.regime.leader.lean === 'families' && S.log.some((l) => l.t.includes('palace coup'))) { coups++; expect(S.regime.blocs.families).toBe(60); }
      expect(S.log.some((l) => l.t.includes('Chancery deposed'))).toBe(false);
    }
    expect(coups).toBeGreaterThan(3);
    expect(COUP_BELOW).toBeGreaterThan(0);
  });

  it('plays out through a game and survives saving', () => {
    const S = newGame(5);
    run(S, { type: 'industry', k: 'ships', mode: 'open' });
    advance(S, 3 * YEAR);
    for (const v of Object.values(S.regime.blocs)) expect(v).toBeGreaterThanOrEqual(0);
    const L = JSON.parse(JSON.stringify(S));
    expect(migrate(L)?.regime).toEqual(S.regime);
  });

  it('gives an older save the starting government', () => {
    const S = JSON.parse(JSON.stringify(newGame(4)));
    delete S.regime; S.v = 26;
    const M = migrate(S)!;
    expect(M.regime.type).toBe('monarchy');
    expect(M.regime.blocs.merchants).toBe(50);
  });

  it('grants a constitution for authority, and the assembly holds elections', () => {
    const S = newGame(6);
    expect(run(S, { type: 'reform' })).toMatch(/authority/); // not enough yet
    S.auth = 90;
    const gw = pressures(S, S.sys[1]).some((p) => p.t.includes('deputies'));
    expect(run(S, { type: 'reform' })).toBeUndefined();
    expect(S.regime.type).toBe('assembly');
    expect(S.auth).toBeGreaterThanOrEqual(90 - REFORM_COST);
    expect(S.regime.election).toBe(S.day + 5 * YEAR);
    expect(gw).toBe(false);
    expect(pressures(S, S.sys[1]).some((p) => p.t.includes('deputies'))).toBe(true);
    const first = S.regime.leader.name;
    S.day = S.regime.election!; politicsYear(S);
    expect(S.regime.election).toBe(S.day + 5 * YEAR);
    expect(S.log.filter((l) => l.t.startsWith('Election')).length).toBe(2);
    expect(typeof first).toBe('string');
  });

  it('rewards an open economy under an assembly, and a state one under the crown', () => {
    const S = newGame(6);
    for (const k of ['ships', 'arms', 'lanes', 'colonies'] as const) S.ind[k] = 'open';
    expect(sumP(blocPress(S, 'merchants'))).toBeGreaterThan(0);
    expect(sumP(blocPress(S, 'chancery'))).toBeLessThan(0);
  });

  it('brings a ministry down early when a bloc turns on it, but not in its first two years', () => {
    const S = newGame(6);
    S.auth = 90; run(S, { type: 'reform' });
    S.regime.blocs.colonials = 0; S.regime.blocs.merchants = 60; S.regime.blocs.families = 60;
    politicsYear(S);
    expect(S.log.some((l) => l.t.includes('voted down'))).toBe(false);
    S.day += 2 * YEAR; S.regime.blocs.colonials = 0;
    politicsYear(S);
    expect(S.log.some((l) => l.t.includes('voted down'))).toBe(true);
  });

  it('falls to revolution when no bloc is left behind it', () => {
    let fell = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const S = newGame(seed);
      S.regime.blocs.chancery = S.regime.blocs.navy = S.regime.blocs.families = 0;
      S.auth = 80;
      politicsYear(S);
      if (S.regime.type === 'assembly') { fell++; expect(S.auth).toBeLessThanOrEqual(20); }
    }
    expect(fell).toBeGreaterThan(1);
  });

  it('explains an assembly in its tooltips', () => {
    const S = newGame(6);
    S.auth = 90; run(S, { type: 'reform' });
    for (const k of ['leader', 'bloc:merchants', 'bloc:colonials', 'bloc:families', 't:assembly', 't:reform', 't:revolution']) {
      const T = tip(S, econ(S), k);
      expect(T, k).not.toBeNull();
      expect(T!.body).not.toMatch(/NaN|undefined/);
    }
    expect(tip(S, econ(S), 'leader')!.body).toContain('Next election');
  });
});
