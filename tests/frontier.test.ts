import { expect, it } from 'vitest';
import { addPetition, advance, COLONY_COST, GATE_COST, live, newGame, PETITIONS, run, voyage } from '../src/sim';

function settleFrontier() {
  const S = newGame(99), worlds = S.sys.filter((s) => s.k === 'wild');
  S.budget = worlds.length * (COLONY_COST + GATE_COST);
  for (const w of worlds) expect(run(S, { type: 'colonize', id: w.id })).toBeUndefined();
  advance(S, Math.max(...worlds.map((w) => voyage(S, w.id))));
  expect(worlds.every((w) => w.k === 'col')).toBe(true);
  return S;
}

it('gives every settled world a reason to request aid and remember it', () => {
  const S = settleFrontier();
  S.budget += 45 * live(S).length;
  for (const c of live(S)) {
    const aid = PETITIONS.aid(S, { c: c.id });
    expect(aid.text, c.name).not.toContain('undefined');
    addPetition(S, 'aid', { c: c.id });
    const petition = S.pets.find((p) => p.type === 'aid' && p.p.c === c.id)!;
    run(S, { type: 'answer', id: petition.id, i: 0 });
    expect(c.ledger[0].t, c.name).not.toContain('undefined');
  }
});

it('can replace a governor even after every frontier world is settled', () => {
  const S = settleFrontier(), cols = live(S);
  // Replace the original governors, whose names are outside the pool.
  for (const c of cols.filter((c) => c.found < 0)) {
    S.auth = 100;
    run(S, { type: 'recall', id: c.id });
  }
  const before = cols.map((c) => c.gov.name);
  expect(before.every(Boolean)).toBe(true);
  expect(new Set(before).size).toBe(cols.length);
  const c = cols[0];
  S.auth = 100;
  run(S, { type: 'recall', id: c.id });
  expect(c.gov.name).toBeTruthy();
  expect(before).not.toContain(c.gov.name);
  expect(new Set(cols.map((s) => s.gov.name)).size).toBe(cols.length);
});
