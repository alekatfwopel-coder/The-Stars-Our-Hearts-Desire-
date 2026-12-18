// Your government at home: power blocs, the authority they give, and the monarch.
import { describe, expect, it } from 'vitest';
import { advance, authPress, blocPress, COUP_BELOW, migrate, newGame, politicsYear, run, sumP, YEAR } from '../src/sim';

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
    expect(migrate(S)?.regime.type).toBe('monarchy');
  });
});
