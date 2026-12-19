// Invariants for the simulation. Run with `npm test`.
import { describe, expect, it } from 'vitest';
import {
  advance, answer, authPress, score, standing, BOND_YEARS, COLONISTS, COLONY_COST, COLONY_SUPPORT, voyage, coPress, creditPress, OST_LOAN, OST_YEARS, ostRefusal, pressures, changeCost, charterIndustry, CHARTER_YEARS, econ, LOCK_YEARS, migrate, newGame, rate, ratePress, RENEW_NOTICE, replay, run, SAVE_VERSION, setIndustry, sumP, YEAR, REALM, REALM_LANES, laneCheck, laneOf, EMPIRES, type GameState,
} from '../src/sim';
import { BOTS, playGame } from '../scripts/bots';

/** State as JSON, without the parts a replay is allowed to differ in (part of a day, undrained UI events). */
const core = (S: GameState) => JSON.stringify({ ...S, frac: 0, events: [] });

function numbersAreFinite(v: unknown, path = 'S'): string[] {
  if (typeof v === 'number') return Number.isFinite(v) ? [] : [path];
  if (Array.isArray(v)) return v.flatMap((x, i) => numbersAreFinite(x, `${path}[${i}]`));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => numbersAreFinite(x, `${path}.${k}`));
  return [];
}

describe('simulation', () => {
  it('is deterministic for a given seed', () => {
    const a = newGame(123), b = newGame(123);
    advance(a, 5 * YEAR); advance(b, 5 * YEAR);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('survives a save/load round trip mid-game', () => {
    const a = newGame(7);
    advance(a, 2 * YEAR + 17);
    const b: GameState = JSON.parse(JSON.stringify(a));
    advance(a, 3 * YEAR); advance(b, 3 * YEAR);
    expect(JSON.stringify(b)).toEqual(JSON.stringify(a));
  });

  it('replays a whole game exactly from its seed and command log', () => {
    for (const [name, seed] of [['broker', 3], ['statist', 8], ['greedy', 3]] as const) {
      const S = newGame(seed);
      while (!S.over) { BOTS[name](S); advance(S, 30); S.events.length = 0; }
      expect(S.cmds.length).toBeGreaterThanOrEqual(20); // the greedy bot loses within a few years
      expect(core(replay(seed, S.cmds, S.day))).toEqual(core(S));
    }
  }, 30_000); // Three full campaigns plus their replays can exceed Vitest's 5 s default.

  it('replays a game played in uneven steps, as the browser does', () => {
    const S = newGame(11);
    let k = 0;
    while (S.day < 8 * YEAR) {
      advance(S, 0.37 + (k++ % 7) * 0.61); // frames of different lengths
      if (k % 53 === 0) BOTS.broker(S);
      if (k % 97 === 0) run(S, { type: 'rate', which: 'toll', v: 8 + (k % 5) });
      S.events.length = 0;
    }
    expect(core(replay(11, S.cmds, S.day))).toEqual(core(S));
  });

  it('places the other realms in the simulation after your own systems, without letting you into them yet', () => {
    const S = newGame(4), n = S.sys.length - REALM.length;
    expect(REALM.map((r) => r.id)).toEqual(REALM.map((_, i) => n + i)); // ids follow on from your own systems
    expect(S.sys.slice(n).every((x, i) => x.k === 'foreign' && x.owner === REALM[i].emp && x.pop === REALM[i].pop)).toBe(true);
    expect(new Set(S.sys.map((x) => x.name)).size).toBe(S.sys.length);
    for (const l of REALM_LANES) expect(REALM.find((r) => r.id === l.a)!.emp).toBe(REALM.find((r) => r.id === l.b)!.emp);
    const r = REALM[0].id;
    expect(laneCheck(S, 0, r).ok).toBe(false);
    expect(run(S, { type: 'fleet', to: r })).toMatch(/another realm/);
    expect(S.fleet.path).toEqual([]);
  });

  it('starts every empire with few lit lanes, and wakes the Old Trunk when gateways burn at both ends', () => {
    for (const e of Object.keys(EMPIRES)) expect(REALM_LANES.filter((l) => l.emp === e).length).toBeLessThanOrEqual(2);
    const S = newGame(6);
    expect(S.lanes.length).toBe(1); // Hearth – Tarrow
    expect(S.sys.filter((x) => x.gate).map((x) => x.name)).toEqual(['Hearth', 'Tarrow']);
    expect(S.sys.filter((x) => x.k === 'col').length).toBe(3); // a lightly settled realm, so colonization matters
    expect(S.sys.filter((x) => x.k === 'wild').length).toBeGreaterThan(10);
    expect(REALM.filter((r) => r.emp && r.pop > 0).length).toBeLessThan(REALM.filter((r) => r.emp && !r.pop).length); // most claimed worlds are empty
    expect(S.dark.length).toBe(3); // the only dark lane is the Old Trunk: three stretches of it in your realm
    S.budget = 1000;
    expect(run(S, { type: 'lane', a: 0, b: 4 })).toMatch(/gateway/); // lanes are no longer drawn directly
    expect(run(S, { type: 'gateway', id: 4 })).toMatch(/link to Hearth/);
    advance(S, S.voyages[0].arrive);
    expect(laneOf(S, 0, 4)).toBeTruthy(); // Dunmore's gateway links to Hearth, along the Old Trunk
    expect(S.dark.some((d) => d.a === 0 && d.b === 4)).toBe(false);
    S.sys[14].gate = true; // a gateway at Selk, nearer Ember than Dunmore is
    run(S, { type: 'gateway', id: 15 });
    advance(S, S.voyages[0].arrive - S.day);
    expect(laneOf(S, 15, 14)).toBeTruthy(); // the nearest gateway
    expect(laneOf(S, 4, 15)).toBeTruthy(); // and the Old Trunk, woken because Dunmore has a gateway
  });

  it('migrates an old save so it can be played on', () => {
    const S = newGame(5);
    advance(S, YEAR + 40);
    const old = JSON.parse(JSON.stringify(S));
    delete old.seed; delete old.cmds; delete old.progs; old.sys = old.sys.filter((x: { k: string }) => x.k !== 'wild' && x.k !== 'foreign'); for (const g of Object.values(old.neighbours) as Record<string, unknown>[]) delete g.population; delete old.player; for (const x of old.sys) { delete x.owner; delete x.groups; } for (const x of old.sys) { delete x.base; delete x.found; } delete old.loans; delete old.bonds; delete old.defaulted; delete old.hist; delete old.ind.colonies; for (const x of old.sys) delete x.by; old.v = 3; old.auth = 4; // what a save from before the command log looked like
    const M = migrate(old)!;
    expect(M.v).toBe(SAVE_VERSION);
    expect(M.seed).toBeNull();
    expect(M.cmds).toEqual([]);
    expect(M.auth).toBe(40); // authority went from out of 10 to out of 100
    expect(M.progs).toEqual({});
    expect(M.sys.filter((s) => s.k === 'wild').length).toBe(newGame(0).sys.filter((s) => s.k === 'wild').length); // unsettled worlds, the frontier too, added to an old game
    expect(M.sys.every((s, i) => s.id === i)).toBe(true);
    expect(M.sys.length).toBe(newGame(0).sys.length); // the whole region, once
    expect(M.sys[20].owner).toBe('houses');
    expect(M.ind.colonies).toBe('state');
    expect(M.hist).toEqual([]);
    expect(M.sys[1].base).toBe(newGame(0).sys[1].base); // starting output per head, for rising expectations
    expect(run(M, { type: 'grant', id: 1 })).toBeUndefined();
    advance(M, 2 * YEAR);
    expect(numbersAreFinite(M)).toEqual([]);
    expect(migrate({ v: 2 })).toBeNull();
    expect(migrate('nonsense')).toBeNull();
  });

  it('starts with a sensible economy', () => {
    const E = econ(newGame(1));
    expect(E.revT).toBeGreaterThan(100);
    expect(E.net).toBeGreaterThan(0);
    expect(E.total).toBeGreaterThan(100);
  });

  for (const name of Object.keys(BOTS)) {
    it(`a full game played by the ${name} bot ends cleanly`, () => {
      const r = playGame(BOTS[name], 99);
      expect(r.result).toBeTruthy();
      expect(Number.isFinite(r.score)).toBe(true);
    }, 30_000); // A 30-year campaign can take more than five seconds on CI.
  }

  it('charters go to the company you choose and pay you its share', () => {
    const S = newGame(3);
    S.pets = [];
    expect(charterIndustry(S, 'ships', 'ost')).toBeUndefined();
    expect(S.charters.ships?.co).toBe('ost');
    const E = econ(S);
    expect(E.rev.fees_ost).toBeCloseTo(E.ci.ost.ships * 0.35);
    expect(E.rev.fees_mer).toBe(0);
  });

  it('a charter comes up for renewal before it runs out, and renewing extends it', () => {
    const S = newGame(4);
    S.pets = [];
    charterIndustry(S, 'arms', 'mer');
    const until = S.charters.arms!.until;
    expect(until).toBe(CHARTER_YEARS * YEAR);
    advance(S, until - RENEW_NOTICE + 31);
    const P = S.pets.find((p) => p.type === 'renew' && p.p.k === 'arms');
    expect(P).toBeTruthy();
    answer(S, P!.id, 0);
    expect(S.charters.arms!.until).toBe(until + CHARTER_YEARS * YEAR);
    expect(S.pets.some((p) => p.type === 'renew')).toBe(false);
  });

  it('revoking a charter clears it and its renewal petition', () => {
    const S = newGame(6);
    S.pets = []; S.auth = 100;
    charterIndustry(S, 'lanes', 'ost');
    expect(S.lanes.every((l) => l.o === 'ost')).toBe(true);
    S.day = S.charters.lanes!.until - 100; S.cooldown = {};
    advance(S, 30);
    expect(setIndustry(S, 'lanes', 'state')).toBeUndefined();
    expect(S.charters.lanes).toBeUndefined();
    expect(S.lanes.every((l) => l.o === 'state')).toBe(true);
    expect(S.pets.some((p) => p.type === 'renew')).toBe(false);
  });

  it('monopolies are hard to establish, cheaper to give up, and stay put for years', () => {
    const S = newGame(8);
    S.pets = [];
    expect(changeCost(S, 'ships', 'open')).toBe(20);
    expect(setIndustry(S, 'ships', 'open')).toBeUndefined();
    expect(S.auth).toBe(10);
    expect(setIndustry(S, 'ships', 'state')).toMatch(/stays as it is/);
    S.day += LOCK_YEARS * YEAR; S.auth = 100;
    expect(changeCost(S, 'ships', 'state')).toBe(60);
    expect(changeCost(S, 'ships', 'mer')).toBe(40);
    const tarrow = S.sys[1], kessa = S.sys[2];
    setIndustry(S, 'ships', 'state');
    expect(S.auth).toBe(40);
    expect(kessa.ledger[0].t).toMatch(/closed the shipbuilding trade/); // Kessa never accepted monopolies
    expect(tarrow.ledger.length).toBe(0); // Tarrow did
  });

  it('colonies and companies expect more as they grow', () => {
    const S = newGame(3), c = S.sys[1];
    const label = (L: { t: string; v: number }[], w: string) => L.find((x) => x.t.startsWith(w));
    expect(label(pressures(S, c), 'Rising expectations')).toBeUndefined();
    c.prod *= 2;
    const a = label(pressures(S, c), 'Rising expectations')!.v;
    c.prod *= 2;
    const b = label(pressures(S, c), 'Rising expectations')!.v;
    expect(a).toBeLessThan(0);
    expect(b).toBeLessThan(a);           // richer still: expects more
    expect(b - a).toBeCloseTo(a, 5);     // but each doubling costs the same, not more
    expect(label(coPress(S, 'mer'), 'Grown used')).toBeUndefined();
    S.co.mer.cash += 2000;
    expect(label(coPress(S, 'mer'), 'Grown used')!.v).toBeLessThan(0);
  });

  it('Ostrevan loans pay themselves off; bonds fall due and can be rolled over or defaulted on', () => {
    // Advance while keeping the colonies content, so the game doesn't end first.
    let put = 0; // what Ostrevan put to work each year (companies invest their surplus)
    const step = (S: GameState, d: number) => {
      for (let i = 0; i < d; i += 30) {
        for (const c of S.sys) if (c.k === 'col') c.gw = Math.max(c.gw, 60);
        const y = Math.floor(S.day / YEAR);
        advance(S, Math.min(30, d - i));
        if (Math.floor(S.day / YEAR) !== y) put += S.co.ost.inv.home + S.co.ost.inv.div + S.co.ost.inv.out;
      }
    };
    const S = newGame(4);
    S.co.ost.op = 60; S.co.ost.cash = 500;
    expect(run(S, { type: 'ostLoan' })).toBeUndefined();
    const L = S.loans[0], cash = S.co.ost.cash;
    expect(S.budget).toBe(160 + OST_LOAN);
    expect(econ(S).cost.ostrevan).toBeCloseTo(L.pay, 5);
    step(S, (OST_YEARS - 1) * YEAR);
    expect(S.loans[0].left).toBeGreaterThan(0);
    step(S, YEAR + 5);
    expect(S.loans).toEqual([]); // paid off on time, and Ostrevan was paid more than it lent
    expect(S.co.ost.cash + put - cash).toBeGreaterThan(OST_LOAN);

    const B = newGame(4);
    expect(run(B, { type: 'bonds' })).toBeUndefined();
    const b = B.bonds[0];
    expect(econ(B).cost.bonds).toBeCloseTo(b.amt * b.rate, 5);
    step(B, b.due - B.day - 60);
    const P = B.pets.find((p) => p.type === 'bonds')!;
    expect(P).toBeDefined();
    const before = { ...b };
    step(B, 120); // unanswered: rolled over at the going rate
    expect(B.bonds[0].due).toBe(before.due + BOND_YEARS * YEAR);
    step(B, BOND_YEARS * YEAR - 120);
    const Q = B.pets.find((p) => p.type === 'bonds')!, auth = B.auth;
    answer(B, Q.id, 2); // refuse to pay
    expect(B.bonds).toEqual([]);
    expect(B.auth).toBe(Math.max(0, auth - 30));
    expect(sumP(creditPress(B))).toBeGreaterThan(0.1);
    expect(ostRefusal(B)).toMatch(/defaulted/);
  });

  it('founding a colony costs an absurd sum, and the colonists land loyal after the voyage', () => {
    const S = newGame(6), w = S.sys.find((s) => s.k === 'wild')!;
    expect(run(S, { type: 'colonize', id: w.id })).toMatch(/costs/); // 160 cr is nowhere near enough
    S.budget += COLONY_COST;
    const days = voyage(S, w.id);
    expect(run(S, { type: 'colonize', id: w.id })).toBeUndefined();
    expect(run(S, { type: 'colonize', id: w.id })).toMatch(/already/);
    advance(S, days - 1);
    expect(w.k).toBe('wild');
    advance(S, 1);
    expect(w.k).toBe('col');
    expect(w.pop).toBeCloseTo(COLONISTS, 2);
    expect(S.lanes.some((l) => l.a === w.id || l.b === w.id)).toBe(true);
    expect(econ(S).cost.settlers).toBe(COLONY_SUPPORT);
    expect(pressures(S, w).find((x) => x.t.startsWith('Rising'))).toBeUndefined(); // more people is not richer
  });

  it('standing is the score, its causes add up, and each year is remembered', () => {
    const S = newGame(8);
    advance(S, 3 * YEAR + 10);
    expect(S.hist.length).toBe(3);
    expect(Math.round(sumP(standing(S)))).toBe(score(S).score);
  });

  it('under a charter only the holder founds colonies; under an open market free settlers come too', () => {
    const S = newGame(9);
    setIndustry(S, 'colonies', 'open', true);
    // No company can afford it, so only settlers come: a 2% chance a month, so give them twenty years.
    for (let y = 0; y < 20; y++) { S.co.mer.cash = S.co.ost.cash = 0; advance(S, YEAR); }
    const by = S.sys.filter((s) => s.found >= 0).map((s) => s.by);
    expect(by.length).toBeGreaterThan(0);
    expect(by.every((b) => b === 'ind')).toBe(true);
    const T = newGame(9);
    T.auth = 100; T.co.mer.cash = 2000; T.co.mer.op = 60;
    expect(charterIndustry(T, 'colonies', 'mer')).toBeUndefined();
    T.budget += COLONY_COST;
    expect(run(T, { type: 'colonize', id: 10 })).toMatch(/charter/);
    advance(T, 2 * YEAR);
    const town = T.sys.find((s) => s.by === 'mer' && s.k === 'col')!;
    expect(town).toBeDefined();
    expect(town.gov.trait).toBe('mercantile');
    expect(econ(T).ci.mer.colonies).toBeGreaterThan(0);
    expect(econ(T).cost.settlers).toBe(0); // the state doesn't support company towns
  });

  it('breakdowns add up to the numbers the player sees', () => {
    const S = newGame(4);
    while (S.day < 6 * YEAR) { BOTS.charterer(S); advance(S, 30); S.events.length = 0; }
    S.debt = 150; S.co.mer.prem = 0.03;
    expect(sumP(ratePress(S))).toBeCloseTo(rate(S), 10);
    const E = econ(S);
    for (const c of S.sys.filter((x) => x.k === 'col')) {
      expect(Object.values(E.rp[c.id]).reduce((a, b) => a + b, 0)).toBeCloseTo(E.rm[c.id], 10);
    }
    advance(S, YEAR - (S.day % YEAR) - 1); // the last day of the year
    S.pets = []; // so no petition deadline spends authority on the way
    S.regime.leader.born = S.day - 30 * YEAR; // and no old monarch dies at the year's end
    const before = S.auth, d = sumP(authPress(S));
    advance(S, 1);
    expect(S.auth).toBe(Math.max(0, Math.min(100, before + d)));
  });

  it('never produces NaN or Infinity in state', () => {
    const S = newGame(5);
    while (!S.over) { BOTS.charterer(S); advance(S, 30); S.events.length = 0; }
    expect(numbersAreFinite(S)).toEqual([]);
  });
});
