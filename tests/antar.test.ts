import { expect, it } from 'vitest';
import { antariNetwork, antariShare, beaconLit, beacons, lightGate, breed, foreignYear, groupsFor, moodPress, newGame, realmAntari, relPress, run, sys, tradeIncome, worldGroups, YEAR, advance } from '../src/sim';

it('lets Antari worlds grow at half the pace of human ones', () => {
  const S = newGame(1), velan = sys(S, 3), tarrow = sys(S, 1);
  expect(antariShare(velan)).toBeCloseTo(0.7);
  expect(breed(velan)).toBeCloseTo(0.65);
  expect(breed(tarrow)).toBeCloseTo(0.975);
  // The Throne (all Antar) grows more slowly than Vantor (mostly human) from the same start.
  const T = newGame(1);
  const throne = S.sys[31], vantor = S.sys[44];
  throne.pop = vantor.pop = 5;
  throne.groups = groupsFor(worldGroups('throne', 31)); vantor.groups = groupsFor(worldGroups('vantor', 44));
  foreignYear(S);
  expect(throne.pop).toBeLessThan(vantor.pop);
  expect(T.day).toBe(0);
});

it('lets Antari minorities trade with their kin across borders', () => {
  const S = newGame(2);
  expect(realmAntari(S)).toBeGreaterThan(2);
  expect(antariNetwork(S, 'throne')).toBeGreaterThan(antariNetwork(S, 'vantor'));
  expect(antariNetwork(S, 'choirs')).toBe(0);
  const g = S.neighbours.throne; g.relations = 60;
  const base = tradeIncome(S, g);
  sys(S, 3).pop *= 3;
  expect(tradeIncome(S, g)).toBeGreaterThan(base);
});

it('makes honours count with every Antari, and with the Throne', () => {
  const S = newGame(3), velan = sys(S, 3), antari = velan.groups.find((x) => x.race === 'antar')!;
  const before = moodPress(S, velan, antari).reduce((a, p) => a + p.v, 0);
  S.flags.precedence = 1; S.flags.tongue = 1;
  expect(moodPress(S, velan, antari).reduce((a, p) => a + p.v, 0)).toBe(before + 8);
  expect(relPress(S, S.neighbours.throne).find((p) => p.t.includes('honour the Antar'))!.v).toBeGreaterThan(0);
});

it('remembers every dark beacon relit', () => {
  const S = newGame(4), t = S.neighbours.throne.relations, h = S.neighbours.houses.relations;
  expect(beaconLit(S)).toMatch(/Antari beacon/);
  expect(beacons(S)).toBe(1);
  expect(S.neighbours.throne.relations).toBe(t + 3);
  expect(S.neighbours.houses.relations).toBe(h + 2);
  const velan = sys(S, 3), antari = velan.groups.find((x) => x.race === 'antar')!;
  expect(moodPress(S, velan, antari).some((p) => p.t.includes('beacons you relit (1)'))).toBe(true);
  // Relighting a lane yourself lights a beacon.
  const d = S.dark[0];
  S.flags.beacons = 0;
  for (const id of [d.a, d.b]) S.sys[id].gate = true;
  S.budget += 500;
  if (!run(S, { type: 'relight', a: d.a, b: d.b })) expect(beacons(S)).toBe(1);
  advance(S, YEAR);
});

it('credits every dark stretch woken by a gateway, including its nearest link', () => {
  const S = newGame(11);
  run(S, { type: 'gateway', id: 4 }); // Dunmore links to Hearth along the Old Trunk.
  expect(beacons(S)).toBe(0);
  advance(S, S.voyages[0].arrive);
  expect(beacons(S)).toBe(1);
  expect(S.log[0].t).toContain('Antari beacon');

  const T = newGame(11);
  lightGate(T, 15, 'mer'); // Ember has no lit neighbour on the trunk yet.
  expect(beacons(T)).toBe(0);
  lightGate(T, 4, 'mer'); // Hearth to Dunmore and Dunmore to Ember.
  expect(beacons(T)).toBe(2);
  expect(T.neighbours.throne.relations).toBe(newGame(11).neighbours.throne.relations + 6);
});

it('reports only the relations actually gained from restoration', () => {
  const S = newGame(11);
  S.neighbours.throne.relations = 99;
  S.neighbours.houses.relations = 100;
  const message = beaconLit(S);
  expect(message).toContain('+1');
  expect(message).not.toContain('+2');
  expect(S.neighbours.throne.relations).toBe(100);
});
