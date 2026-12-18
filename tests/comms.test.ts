// The communications sector: who runs the news relays.
import { describe, expect, it } from 'vitest';
import { advance, authPress, blocPress, econ, migrate, newGame, pressures, run, sumP } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1;

describe('communications', () => {
  it('starts with company relays, which change nothing', () => {
    const S = newGame(9);
    expect(S.comms).toBe('company');
    expect(pressures(S, S.sys[tarrow]).some((p) => /relays|News/.test(p.t))).toBe(false);
  });

  it('censors through state relays: authority and the Chancery, at a cost in goodwill and the merchants', () => {
    const S = newGame(9);
    S.auth = 50;
    const ch = sumP(blocPress(S, 'chancery')), me = sumP(blocPress(S, 'merchants'));
    expect(run(S, { type: 'comms', to: 'censor' })).toBeUndefined();
    expect(S.auth).toBe(40);
    expect(run(S, { type: 'comms', to: 'free' })).toMatch(/recently/);
    expect(authPress(S).find((p) => p.t.includes('news'))?.v).toBe(3);
    expect(pressures(S, S.sys[tarrow]).find((p) => p.t.startsWith('Censored'))?.v).toBeLessThan(0);
    expect(sumP(blocPress(S, 'chancery'))).toBeCloseTo(ch + 1, 5);
    expect(sumP(blocPress(S, 'merchants'))).toBeCloseTo(me - 2, 5);
  });

  it('slows rebels under state relays and speeds them under free ones', () => {
    const rebels = (to: 'censor' | 'company' | 'free') => {
      const S = newGame(9), c = S.sys[tarrow];
      S.comms = to;
      c.gw = 12;
      advance(S, 90);
      return c.rebels;
    };
    const censor = rebels('censor'), company = rebels('company'), free = rebels('free');
    expect(censor).toBeLessThan(company);
    expect(free).toBeGreaterThan(company);
  });

  it('upgrades older saves and explains each setting', () => {
    const S = JSON.parse(JSON.stringify(newGame(9)));
    delete S.comms; S.v = 31;
    expect(migrate(S)!.comms).toBe('company');
    const T = newGame(9);
    for (const k of ['t:comms', 't:comms_censor', 't:comms_company', 't:comms_free']) expect(tip(T, econ(T), k), k).not.toBeNull();
  });
});
