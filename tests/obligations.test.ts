import { expect, it } from 'vitest';
import { addPetition, advance, negChance, newGame, PETITION_DAYS, run, score } from '../src/sim';

for (const o of ['head', 'levy'] as const) {
  it(`cannot manufacture goodwill by toggling the ${o} obligation`, () => {
    const S = newGame(99), c = S.sys[3];
    const before = { gw: c.gw, chance: negChance(S, c), standing: score(S).score };
    for (let i = 0; i < 56; i++) run(S, { type: 'impose', id: c.id, o });
    expect(c.imp[o]).toBe(false);
    expect(c.ledger).toEqual([]);
    expect({ gw: c.gw, chance: negChance(S, c), standing: score(S).score }).toEqual(before);
  });

  it(`honours a requested ${o} exemption once, from either the colony or the petition`, () => {
    const S = newGame(2), c = S.sys[3];
    run(S, { type: 'impose', id: c.id, o });
    addPetition(S, 'exempt', { c: c.id, o });
    const id = S.pets.find((p) => p.type === 'exempt')!.id;
    const T = structuredClone(S), before = c.gw;
    run(S, { type: 'impose', id: c.id, o });
    run(T, { type: 'answer', id, i: 0 });
    expect(c.gw).toBe(before + 5);
    expect(c.imp[o]).toBe(false);
    expect(S.pets).toEqual(T.pets);
    expect(S.pets).toHaveLength(2); // both starting petitions remain
    advance(S, PETITION_DAYS);
    advance(T, PETITION_DAYS);
    expect(c).toEqual(T.sys[c.id]);
  });
}
