import { expect, it } from 'vitest';
import { econ, newGame } from '../src/sim';
import { alerts, panel, tabs, HOME_VIEW, type UI } from '../src/ui/view';

const start = (): UI => ({
  tab: 'pet', sel: 0, open: false, view: { ...HOME_VIEW }, cargo: { kit: false, gate: true },
  paused: true, bids: null, speed: 1, hideOver: false, ask: false, hints: true, seen: [], autoLock: false,
  auto: { secession: true, petition: true, raid: true, unrest: true, year: true, info: false },
  attn: { pets: [], sys: [], year: false, flash: null }, scrollTo: null,
});

it('starts on the map and links the notice to the earliest deadline, even after resuming', () => {
  const S = newGame(11), ui = start();
  expect(tabs(ui)).not.toContain('aria-expanded="true"');
  S.pets[1].due = 4;
  ui.paused = false;
  expect(alerts(S, ui)).toContain('2 petitions · 4 days');
  expect(alerts(S, ui)).toContain(`data-f="pet-${S.pets[1].id}"`);
  S.pets = [];
  expect(alerts(S, ui)).toBe('');
});

it('keeps hints and the ledger off the desk and leaves every decision reachable', () => {
  const S = newGame(11), ui = start(), E = econ(S);
  const council = panel(S, ui, E);
  expect(council).not.toContain('data-a="hintok"');
  for (const p of S.pets) expect(council).toContain(`id="pet-${p.id}"`);
  ui.tab = 'guide';
  expect(panel(S, ui, E)).toContain('data-a="hintok"');
  ui.tab = 'ledger';
  expect(panel(S, ui, E)).toContain('Tarrow goodwill');
});

it('shows a raid only once and keeps the new budget one click away', () => {
  const S = newGame(11), ui = start();
  ui.attn.sys = [1, 1];
  ui.attn.year = true;
  const notices = alerts(S, ui);
  expect(notices.match(/Tarrow/g)).toHaveLength(1);
  expect(notices).toContain('data-f="books"');
  ui.tab = 'pol';
  ui.paper = 'books';
  expect(panel(S, ui, econ(S))).toContain('data-f="books" aria-pressed="true"');
});
