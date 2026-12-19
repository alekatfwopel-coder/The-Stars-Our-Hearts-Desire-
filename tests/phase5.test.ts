// Phase 5 is done when a map with three empires plays a century with AI empires whose choices are sensible and
// explained, and AI empires with different monopoly settings are each viable (docs/GRAND_DESIGN.md, roadmap).
import { describe, expect, it } from 'vitest';
import { playCentury } from '../scripts/bots';
import { EMPIRES, PAIRS, RIVALS, outlook, policyWeights, relPress, tariffParts, tie, tiePress } from '../src/sim';

describe('phase 5: neighbours', () => {
  const C = playCentury(33);
  const by = Object.fromEntries(C.empires.map((e) => [e.id, e]));

  it('plays a full century', () => {
    expect(C.years).toBe(100);
  });

  it('keeps three empires with different monopolies each viable: state, chartered and open', () => {
    // The Integrate keeps state yards and a state mint, the Houses charter both, and the Free Ports leave both open.
    const three = ['integrate', 'houses', 'ports'] as const;
    expect(three.map((id) => EMPIRES[id].ind.ships)).toEqual(['state', 'charter', 'open']);
    expect(three.map((id) => EMPIRES[id].ind.mint)).toEqual(['state', 'charter', 'open']);
    for (const id of RIVALS) {
      const e = by[id];
      expect(e.end.pop, id).toBeGreaterThan(1.5 * e.start.pop);
      expect(e.end.worlds, id).toBeGreaterThan(e.start.worlds);
      expect(e.fleet, id).toBeGreaterThanOrEqual(e.patrol);
    }
  });

  it('makes choices that change with the times, and never chooses what it cannot do', () => {
    for (const e of C.empires) expect(e.policies.length, e.id).toBeGreaterThan(1);
    // By the end most claims are settled, and a government with none left gives expansion no weight.
    for (const id of RIVALS) if (by[id].decision.includes('All its claims are settled')) expect(policyWeights(C.S, C.S.neighbours[id]).expand).toBe(0);
    // A settled government spends what it doesn't need on its own worlds instead of hoarding it. (One that was arming
    // until lately has savings it has only begun to spend, so it is judged once it has been settled for five years.)
    for (const id of RIVALS) if (by[id].settled >= 5) expect(C.S.neighbours[id].cash).toBeLessThan(2 * outlook(id).reserve + 1000);
    // Treaties were signed between governments, and kept between friends.
    expect(PAIRS.some(([a, b]) => tie(C.S, a, b).pact)).toBe(true);
    expect(tie(C.S, 'houses', 'throne').nap).toBe(true);
  });

  it('explains every choice and every view, cause by cause, with real numbers', () => {
    for (const id of RIVALS) {
      const g = C.S.neighbours[id];
      expect(g.decision, id).toMatch(/Taxes \d+ cr.*net -?\d+ cr/);
      expect(outlook(id).traits.length).toBeGreaterThanOrEqual(4);
      for (const p of [...relPress(C.S, g), ...tariffParts(g)]) { expect(p.t.length).toBeGreaterThan(3); expect(Number.isFinite(p.v)).toBe(true); }
      expect(Number.isFinite(g.cash) && Number.isFinite(g.relations) && Number.isFinite(g.infl)).toBe(true);
    }
    for (const [a, b] of PAIRS) for (const p of tiePress(C.S, a, b)) { expect(p.t.length).toBeGreaterThan(3); expect(Number.isFinite(p.v)).toBe(true); }
    expect(C.S.log.some((l) => /turned to|signed|settled|public works/.test(l.t))).toBe(true);
  });
});
