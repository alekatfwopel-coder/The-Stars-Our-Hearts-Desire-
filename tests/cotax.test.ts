// The profits tax: revenue from the companies' earnings in your realm, resisted by them and by the merchant interest.
import { expect, it } from 'vitest';
import { avoided, blocPress, coPress, COTAX_MAX, econ, migrate, newGame, run, taxable, type GameState } from '../src/sim';

const rich = () => { const S = newGame(3); S.auth = 100; S.co.mer.cash = 1000; run(S, { type: 'charter', k: 'ships', co: 'mer' }); return S; };

it('taxes what companies earn at home, after their charter fees and what they keep from the taxman', () => {
  const S = rich();
  expect(econ(S).rev.cotax).toBe(0);
  run(S, { type: 'rate', which: 'cotax', v: 20 });
  const E = econ(S);
  expect(E.tax.mer).toBeCloseTo(taxable(E, 'mer') * 0.2 * (1 - avoided(S, 'mer')), 10);
  expect(taxable(E, 'mer')).toBeCloseTo(E.ci.mer.base + E.ci.mer.ships + E.ci.mer.tolls + E.ci.mer.works + E.ci.mer.colonies + E.ci.mer.arms - E.paid.mer, 10);
  expect(E.rev.cotax).toBeCloseTo(E.tax.mer + E.tax.ost, 10);
  run(S, { type: 'rate', which: 'cotax', v: 99 });
  expect(S.cotax).toBe(COTAX_MAX);
});

it('lets heavy and distrustful companies keep more of it', () => {
  const S = rich();
  const light = avoided(S, 'ost'), heavy = avoided(S, 'mer');
  expect(heavy).toBeGreaterThan(light); // Meridian holds a charter and has cash
  S.co.ost.op = 20;
  expect(avoided(S, 'ost')).toBeCloseTo(light + 0.2, 10);
});

it('costs company opinion at any rate, and the merchant interest above 10%', () => {
  const S = rich();
  const has = (S: GameState) => coPress(S, 'mer').some((p) => p.t.startsWith('Profits tax'));
  expect(has(S)).toBe(false);
  run(S, { type: 'rate', which: 'cotax', v: 10 });
  expect(coPress(S, 'mer').find((p) => p.t.startsWith('Profits tax'))!.v).toBeCloseTo(-0.5);
  S.regime.type = 'assembly';
  expect(blocPress(S, 'merchants').some((p) => p.t.startsWith('Profits tax'))).toBe(false);
  run(S, { type: 'rate', which: 'cotax', v: 25 });
  expect(blocPress(S, 'merchants').find((p) => p.t.startsWith('Profits tax'))!.v).toBeCloseTo(-3);
});

it('upgrades an older save with no profits tax', () => {
  const raw = JSON.parse(JSON.stringify(newGame(1)));
  raw.v = 41; delete raw.cotax;
  expect(migrate(raw)!.cotax).toBe(0);
});
