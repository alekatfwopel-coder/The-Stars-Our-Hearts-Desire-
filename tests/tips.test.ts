// Every tooltip the interface can ask for has content, and every highlighted word leads to a real entry.
import { describe, expect, it } from 'vitest';
import { advance, COS, econ, EMPIRES, IND, newGame, PROGS, REALM, run, YEAR, type IndKey } from '../src/sim';
import { BOTS } from '../scripts/bots';
import { lk, tip, TERM_KEYS } from '../src/ui/tips';

describe('tooltips', () => {
  const S = newGame(21);
  while (S.day < 9 * YEAR) { BOTS.broker(S); advance(S, 30); S.events.length = 0; }
  S.debt = 120; // make sure the debt breakdown has something to show
  S.auth = 100; run(S, { type: 'establish', p: 'research' }); // and one program is running
  S.co.ost.op = 60; S.co.ost.cash += 300; run(S, { type: 'ostLoan' }); run(S, { type: 'bonds' }); // and every lender
  S.defaulted = S.day - YEAR;
  const E = econ(S);
  const keys = [
    ...TERM_KEYS.map((k) => 't:' + k), 'auth', 'leader', 'bloc:chancery', 'bloc:navy', 'bloc:families', 'bloc:merchants', 'bloc:colonials', 't:emig_closed', 't:emig_recruit', 't:emig_free', 't:comms_censor', 't:comms_company', 't:comms_free', 't:fuel_state', 't:fuel_company', 't:fuel_open', 'budget', 'reserve', 'debt', 'mer-debt', 'credit', 'standing', 'pir', 'fleet',
    ...S.sys.map((s) => 'sys:' + s.id), ...S.sys.filter((s) => s.k === 'col').flatMap((c) => ['gw:' + c.id, 'neg:' + c.id, 'gov:' + c.id]),
    ...COS.flatMap((co) => ['op:' + co, 'weight:' + co]), ...(Object.keys(IND) as IndKey[]).map((k) => 'ind:' + k),
    ...S.lanes.map((l) => `lane:${l.a}-${l.b}`), ...S.sys.flatMap((s) => s.groups.map((_, i) => `grp:${s.id}-${i}`)),
    ...REALM.map((r) => 'sys:' + r.id), ...Object.keys(EMPIRES).map((e) => 'emp:' + e),
    ...Object.keys(E.rev).map((k) => 'rev:' + k), ...Object.keys(E.cost).map((k) => 'cost:' + k), ...PROGS.map((k) => 'prog:' + k),
  ];

  it('has content for every key, and every word it highlights opens a real tooltip', () => {
    for (const key of keys) {
      const T = tip(S, E, key);
      expect(T, key).not.toBeNull();
      expect(T!.body).not.toMatch(/NaN|undefined|Infinity/);
      for (const m of T!.body.matchAll(/data-tip="([^"]+)"/g)) expect(tip(S, E, m[1]), `${key} -> ${m[1]}`).not.toBeNull();
    }
  });

  it('links the first mention of a term, and not a term inside its own entry', () => {
    expect(lk('Goodwill falls; goodwill again.')).toBe('<span class="tt" data-tip="t:goodwill">Goodwill</span> falls; goodwill again.');
    expect(lk('The compact holds.', 'compact')).toBe('The compact holds.');
    expect(lk('a <b> & c')).toBe('a &lt;b&gt; &amp; c');
  });
});
