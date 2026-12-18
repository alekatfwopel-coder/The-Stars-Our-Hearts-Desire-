import { expect, it } from 'vitest';
import { econ, newGame } from '../src/sim';
import { HOME_VIEW, panel, map, type UI } from '../src/ui/view';

const ui = (): UI => ({
  tab: 'pet', sel: 0, view: {...HOME_VIEW}, cargo: { kit: false, gate: true }, bids: null,
  paused: true, speed: 1, hideOver: false, ask: false, hints: false, seen: [], autoLock: false,
  auto: { secession: true, petition: true, raid: true, unrest: true, year: true, info: false },
  attn: { pets: [], sys: [], year: false, flash: null }, scrollTo: null,
});

it('keeps each hearing actionable while consulting companies and links every cabinet paper', () => {
  const S = newGame(12), E = econ(S), U = ui();
  U.voice = 'mer';
  const hearing = panel(S, U, E);
  expect(hearing).toContain('data-f="co-mer"');
  for (const p of S.pets) expect(hearing).toContain(`data-a="ans" data-id="${p.id}"`);
  U.tab = 'pol';
  const papers = panel(S, U, E);
  for (const m of papers.matchAll(/data-f="([^"]+)"/g)) expect(papers).toContain(`id="${m[1]}"`);
});

it('changes the information on the atlas without changing the simulation', () => {
  const S = newGame(3), E = econ(S), before = structuredClone(S), U = ui();
  expect(map(S,U,E)).toContain('Goodwill');
  U.layer = 'navy';
  expect(map(S,U,E)).toContain('Militia');
  U.layer = 'trade';
  expect(map(S,U,E)).toContain('m ·');
  expect(S).toEqual(before);
});
