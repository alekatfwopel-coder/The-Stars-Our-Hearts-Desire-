import { expect, it } from 'vitest';
import { advance, coll, launch, live, newGame, run, score } from '../src/sim';

it('trades with free settlers without counting them as a rebellion or collecting taxes', () => {
  const S = newGame(55), c = S.sys[4];
  launch(S, 'ind', 0, c.id, { col: true, kit: false, gate: false }, 0);
  advance(S, c.found);
  const id = S.pets.find(p => p.type === 'accession')!.id;
  expect(coll(S, c, 'duty')).toBe(0);
  expect(score(S).held).toBe(3);
  expect(c.sec).toBe(false);
  run(S, { type: 'answer', id, i: 2 });
  run(S, { type: 'accession', id: c.id });
  const next = S.pets.find(p => p.type === 'accession')!.id;
  const T = structuredClone(S);
  run(S, { type: 'answer', id: next, i: 1 });
  expect(live(S)).toContain(c);
  expect(c.compact.duty).toBe(false);
  run(T, { type: 'answer', id: next, i: 0 });
  expect(T.spent).toBe(120);
  expect(T.sys[4].compact.duty).toBe(true);
});
