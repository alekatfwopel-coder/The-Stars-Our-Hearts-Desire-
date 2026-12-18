// Limited border wars over access to a member port. One active front, first side to two victories.
import { avail, dist, emit, fleetAt, fleetStr, led, live, militia, note, sys } from './core';
import { YEAR } from './data';
import { napNotice, RIVALS, type Rival } from './neighbours';
import { EMPIRES, worldsOf } from './region';
import { rand } from './rng';
import type { GameState as G } from './types';

export interface War { enemy: Rival; front: number; battle: number; wins: number; losses: number }
export const truceDays = (S: G, id: Rival) => Math.max(0, (S.flags['peace_' + id] ?? 0) - S.day);

export function frontier(S: G, id: Rival) {
  const capital = worldsOf(id).find(w => w.cap)!;
  return live(S).sort((a,b) => dist(a, capital) - dist(b, capital))[0];
}

export function declarationBlock(S: G, id: Rival) {
  if (!RIVALS.includes(id)) return 'Unknown empire.';
  if (S.war) return 'A campaign is already under way.';
  if (S.neighbours[id].treaty) return 'Leave the trade treaty first.';
  if (S.neighbours[id].nap) return 'Give notice on the non-aggression pact first.';
  if (napNotice(S, id)) return `The non-aggression pact runs ${napNotice(S, id)} more days.`;
  if (truceDays(S, id)) return `Truce for ${truceDays(S, id)} days.`;
  if (!frontier(S, id)) return 'No member port remains.';
}

export function declare(S: G, id: Rival, incoming = false) {
  const why = declarationBlock(S, id);
  if (why) return why;
  if (!incoming) {
    if (S.auth < 20 || avail(S) < 60) return 'Mobilisation needs 20 authority and 60 cr.';
    S.auth -= 20; S.spent += 60;
  }
  const g = S.neighbours[id], c = frontier(S, id);
  g.relations = 0;
  S.war = { enemy: id, front: c.id, battle: S.day + YEAR, wins: 0, losses: 0 };
  S.pets = S.pets.filter(p => p.p.realm !== id);
  const msg = `${incoming ? EMPIRES[id].short + ' challenged your tariffs' : 'You challenged ' + EMPIRES[id].short} at ${c.name}. First battle in 360 days.`;
  note(S, msg, 'bad'); emit(S, 'unrest', msg, c.id);
}

export function forces(S: G, w: War) {
  const c = sys(S, w.front), local = militia(S, c);
  const navy = fleetAt(S) === c.id && S.day >= S.foughtUntil ? fleetStr(S) : 0;
  const enemy = S.neighbours[w.enemy].ships;
  return { local, navy, enemy, odds: enemy ? (local + navy) / (local + navy + enemy) : 1 };
}

function settle(S: G, w: War, victory: boolean) {
  const g = S.neighbours[w.enemy], name = EMPIRES[w.enemy].short;
  if (victory) {
    const paid = Math.max(0, Math.min(g.cash, 150));
    g.cash -= paid; S.budget += paid;
    note(S, `${name} paid ${Math.round(paid)} cr in reparations. Five years of peace.`, 'good');
  } else {
    S.flags.indemnityUntil = Math.max(S.day, S.flags.indemnityUntil ?? 0) + 3 * YEAR;
    note(S, `Peace with ${name}. Three more years of indemnities at 40 cr a year. Five-year truce.`, 'bad');
  }
  g.relations = 25;
  S.flags['peace_' + w.enemy] = S.day + 5 * YEAR;
  S.war = null;
}

export function concede(S: G) {
  if (!S.war) return 'No active conflict.';
  settle(S, S.war, false);
}

export function battleStep(S: G) {
  const w = S.war;
  if (!w) return;
  const c = sys(S, w.front), g = S.neighbours[w.enemy];
  if (c.sec) { settle(S, w, false); return; }
  if (S.day < w.battle) return;
  const { local, navy, enemy, odds } = forces(S, w);
  const won = rand(S) < odds;
  const lost = navy ? Math.min(S.fleet.ships.length, won ? 1 : 2) : 0;
  if (lost) S.fleet.ships.splice(0, lost);
  if (navy) S.foughtUntil = S.day + 60;
  g.ships = Math.max(0, enemy - (won ? 2 : navy ? 1 : 0));
  if (won) {
    w.wins++;
    if (navy) S.flags.navyWon = S.day + YEAR;
    led(S, c, 'Our port held against the invaders', 4);
  } else {
    w.losses++;
    if (navy) S.flags.navyLost = S.day + YEAR;
    c.raided = Math.max(c.raided, 0.35);
    led(S, c, 'Foreign forces sacked the port', -8);
  }
  const msg = `${c.name} ${won ? 'held' : 'fell'}. Navy ${navy.toFixed(1)} + militia ${local.toFixed(1)} against ${enemy}. Ships lost: ${lost} ours, ${enemy - g.ships} theirs.`;
  note(S, msg, won ? 'good' : 'bad'); emit(S, 'unrest', msg, c.id);
  if (!g.ships || w.wins >= 2 || w.losses >= 2) settle(S, w, !g.ships || w.wins >= 2);
  else w.battle = S.day + 180;
}

export function borderThreat(S: G) {
  const rival = RIVALS.map(id => S.neighbours[id]).find(g => g.id !== 'choirs' &&
    g.relations <= 15 && g.ships >= 4 && g.cash >= 60 && !declarationBlock(S, g.id));
  if (rival && !declare(S, rival.id, true)) rival.cash -= 60;
}
