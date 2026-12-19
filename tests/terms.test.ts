// Governors serve terms: you reappoint or choose a successor among three candidates, and self-governing colonies elect.
import { describe, expect, it } from 'vitest';
import { econ, expirePetitions, governorTerms, migrate, newGame, PETITIONS, PICK_CHANCERY, PICK_CONSENT, PICK_GIFT, PICK_GW, PICK_OP, run, setRung, sys, YEAR } from '../src/sim';
import type { GameState } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1;
/** End Tarrow's governor's term and let the month's step put the petition on the desk. */
function termEnds(seed = 4) {
  const S = newGame(seed), c = sys(S, tarrow);
  c.gov.term = S.day;
  governorTerms(S);
  const P = S.pets.find((x) => x.type === 'term' && x.p.c === tarrow)!;
  return { S, c, P };
}
const pickTrait = (S: GameState, P: GameState['pets'][number], t: string) => run(S, { type: 'answer', id: P.id, i: P.p.cands!.findIndex((x) => x.trait === t) + 1 });

describe('governors\' terms', () => {
  it('starts the founding governors on staggered terms', () => {
    const S = newGame(4);
    expect([1, 2, 3].map((id) => sys(S, id).gov.term / YEAR)).toEqual([3.5, 5, 6.5]);
  });

  it('offers three different candidates when a term ends, or another term for the governor', () => {
    const { S, c, P } = termEnds();
    expect(P).toBeDefined();
    const X = P.p.cands!;
    expect(X).toHaveLength(3);
    expect(new Set(X.map((x) => x.trait)).size).toBe(3);
    expect(new Set(X.map((x) => x.name)).size).toBe(3);
    for (const x of X) expect(S.sys.some((s) => s.gov.name === x.name)).toBe(false);
    governorTerms(S);
    expect(S.pets.filter((x) => x.type === 'term')).toHaveLength(1); // one petition, not one a month
    const name = c.gov.name, sup = c.gov.support;
    run(S, { type: 'answer', id: P.id, i: 0 });
    expect(c.gov.name).toBe(name);
    expect(c.gov.support).toBe(sup + 1);
    expect(c.gov.term - S.day).toBeGreaterThanOrEqual(6 * YEAR);
    expect(c.gov.term - S.day).toBeLessThanOrEqual(8 * YEAR);
  });

  it('gives each kind of candidate its own pull', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { S, c, P } = termEnds(seed);
      const has = (t: string) => P.p.cands!.some((x) => x.trait === t);
      const before = { gw: c.gw, consent: c.consent, mer: S.co.mer.op, ch: S.regime.blocs.chancery, budget: S.budget };
      const t = ['autonomist', 'mercantile', 'loyalist', 'corrupt'].find(has)!;
      pickTrait(S, P, t);
      expect(c.gov.trait).toBe(t);
      expect(c.gov.term).toBeGreaterThan(S.day + 6 * YEAR - 1);
      if (t === 'autonomist') { expect(c.gw).toBeCloseTo(before.gw + PICK_GW, 6); expect(c.consent).toBeCloseTo(before.consent + PICK_CONSENT, 6); }
      if (t === 'mercantile') expect(S.co.mer.op).toBeCloseTo(before.mer + PICK_OP, 6);
      if (t === 'loyalist') expect(S.regime.blocs.chancery).toBeCloseTo(before.ch + PICK_CHANCERY, 6);
      if (t === 'corrupt') { expect(S.budget).toBe(before.budget + PICK_GIFT); expect(c.gov.known).toBe(false); }
    }
  });

  it('will not reappoint a governor caught skimming, and keeps the governor if you do not answer', () => {
    const { S, c, P } = termEnds();
    c.gov.skimming = true; c.gov.known = true;
    expect(PETITIONS.term(S, P.p).opts[0].ok).toBe(false);
    S.day = P.due; expirePetitions(S);
    expect(c.gov.name).toBe(P.p.cands![0].name); // the first candidate, since the governor cannot stay
    const { S: T, c: d, P: Q } = termEnds();
    const kept = d.gov.name;
    T.day = Q.due; expirePetitions(T);
    expect(d.gov.name).toBe(kept);
    expect(d.gov.term).toBeGreaterThan(T.day);
  });

  it('lets a self-governing colony elect its governor, with no petition', () => {
    const S = newGame(4), c = sys(S, tarrow);
    setRung(S, c, 'autonomous');
    c.gov.term = S.day;
    governorTerms(S);
    expect(S.pets.some((x) => x.type === 'term')).toBe(false);
    expect(c.gov.term).toBeGreaterThan(S.day);
  });

  it('upgrades older saves and explains itself', () => {
    const old = JSON.parse(JSON.stringify(newGame(4)));
    for (const s of old.sys) delete s.gov.term;
    old.v = 46;
    const M = migrate(old)!;
    for (const s of M.sys) expect(s.gov.term).toBeGreaterThan(0);
    const S = newGame(4);
    expect(tip(S, econ(S), 't:term')).not.toBeNull();
  });
});
