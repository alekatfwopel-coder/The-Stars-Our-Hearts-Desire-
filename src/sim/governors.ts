// Local assemblies can finance small projects. A richer governor can invite a patron instead.
import { CO, YEAR } from './data';
import { led, live, note } from './core';
import { rand } from './rng';
import type { CoId, GameState, Governor, Sys } from './types';

export const ambition = (g: Governor) => {
  if (g.trait === 'autonomist') return 'Win more powers for the assembly';
  if (g.trait === 'loyalist') return 'Earn promotion at Hearth';
  return 'Build a merchant dynasty';
};
export const constituency = (g: Governor) => g.trait === 'autonomist' ? 'Local elders' :
  g.trait === 'loyalist' ? 'Crown service' : 'Trading houses';

function partner(c: Sys): CoId | null {
  if (c.by === 'mer' || c.by === 'ost') return c.by;
  if (c.gov.trait === 'loyalist') return null;
  return c.min ? 'ost' : 'mer';
}

export function localProjects(S: GameState) {
  for (const c of live(S)) {
    const g = c.gov;
    if (S.day < g.next || c.gw < 30) continue;
    const co = partner(c);
    const backed = co && S.co[co].cash >= 120 && (S.co[co].op >= 25 || c.by === co || S.day < S.flags.oppositionUntil);
    g.patron = backed ? co : null;
    g.next = S.day + 6 * YEAR;
    g.support = Math.min(3, g.support + 1);
    const local = g.trait === 'autonomist', crown = g.trait === 'loyalist';
    const project = local ? 'assembly schools' : crown ? 'a civil service college' : 'a bonded warehouse';
    const gain = backed ? 0.06 : 0.025;
    if (g.patron) S.co[g.patron].cash -= 60;
    c.prod += gain;
    if (local) led(S, c, 'The assembly opened schools in our language', 4);
    // Both honest and dishonest accounts need an audit after a new contract.
    if (!g.skimming && rand(S) < (backed ? 0.3 : 0.12)) g.skimming = true;
    g.known = false;
    const sponsor = g.patron ? `${CO[g.patron].short} paid 60 cr and gained a local ally` : 'Local subscriptions paid for it';
    note(S, `${c.name}: ${g.name} opened ${project} to ${ambition(g).toLowerCase()}. ${sponsor}. Output per million +${gain}. New accounts await audit.`);
  }
}
