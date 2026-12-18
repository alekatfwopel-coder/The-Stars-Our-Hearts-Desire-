// The newer obligations: the official creed, appeals to your courts, emergency aid and who appoints the governor.
import { describe, expect, it } from 'vitest';
import { advance, authPress, courtsYear, econ, emergencyAid, migrate, mood, newGame, pressures, run } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1, velan = 3;

describe('newer obligations', () => {
  it('teaches the creed: authority, resentment outside the compact, and the Antar take it hard', () => {
    const S = newGame(8), v = S.sys[velan], antar = v.groups[0];
    const m = mood(S, v, antar);
    expect(run(S, { type: 'impose', id: velan, o: 'creed' })).toBeUndefined();
    expect(v.imp.creed).toBe(true);
    expect(authPress(S).find((p) => p.t.includes('creed'))?.v).toBe(1);
    expect(pressures(S, v).some((p) => p.t.startsWith('The official creed, outside the compact'))).toBe(true);
    expect(mood(S, v, antar)).toBe(m - 6);
  });

  it('slows rebels where the creed is taught', () => {
    const rebels = (creed: boolean) => {
      const S = newGame(8), c = S.sys[tarrow];
      c.compact.creed = c.imp.creed = creed; // in the compact, so it costs no goodwill
      c.gw = 12;
      advance(S, 90);
      return c.rebels;
    };
    const with_ = rebels(true), without = rebels(false);
    expect(without).toBeGreaterThan(0);
    expect(with_).toBeLessThan(without * 0.8);
  });

  it('exposes a skimming governor through appeals to your courts', () => {
    const S = newGame(8), c = S.sys[tarrow];
    c.gov.skimming = true; c.gov.known = false;
    courtsYear(S);
    expect(c.gov.known).toBe(false);
    run(S, { type: 'impose', id: tarrow, o: 'courts' });
    courtsYear(S);
    expect(c.gov.known).toBe(true);
  });

  it('sends emergency aid in a deficit year from colonies that owe it', () => {
    const S = newGame(8);
    expect(emergencyAid(S, 50)).toBe(0);
    S.sys[tarrow].compact.aid = true;
    const got = emergencyAid(S, 50);
    expect(got).toBeGreaterThan(0);
    expect(got).toBeLessThanOrEqual(50);
    expect(S.sys[tarrow].ledger[0].t).toContain('emergency aid');
  });

  it('lets you audit and recall only a governor you appoint', () => {
    const S = newGame(8), c = S.sys[tarrow];
    S.auth = 100;
    expect(c.compact.appoint).toBe(true);
    c.compact.appoint = false;
    expect(run(S, { type: 'recall', id: tarrow })).toMatch(/own governor/);
    run(S, { type: 'loosen', id: tarrow });
    expect(run(S, { type: 'impose', id: tarrow, o: 'creed' })).toMatch(/cannot/);
  });

  it('upgrades older saves and explains each obligation', () => {
    const S = JSON.parse(JSON.stringify(newGame(8)));
    for (const x of S.sys) { delete x.compact.creed; delete x.compact.aid; delete x.compact.courts; delete x.compact.appoint; delete x.imp.creed; delete x.imp.courts; }
    S.v = 30;
    const M = migrate(S)!;
    expect(M.sys[tarrow].compact.appoint).toBe(true);
    expect(M.sys[tarrow].imp.creed).toBe(false);
    const T = newGame(8);
    for (const k of ['t:creed', 't:courts', 't:aid', 't:appoint', 'sys:1']) expect(tip(T, econ(T), k), k).not.toBeNull();
  });
});
