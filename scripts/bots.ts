// Scripted players used by the balance check and tests. Each bot acts once a
// month of game time. They are deliberately simple: the point is to catch a
// single strategy becoming dominant, not to play well.
import {
  answer, assault, avail, buildLane, commission, grant, moveFleet, newGame, advance, score, setIndustry, setRate,
  YEAR, type GameState,
} from '../src/sim';

export type Bot = (S: GameState) => void;

const lowest = (S: GameState) => S.sys.filter((s) => s.k === 'col' && !s.sec).sort((a, b) => a.gw - b.gw)[0];
const answerAll = (S: GameState, pick: (type: string) => number) => {
  for (const P of [...S.pets]) answer(S, P.id, pick(P.type));
};

export const BOTS: Record<string, Bot> = {
  /** Does nothing. Should lose. */
  passive: () => {},

  /** Says yes to everything, buys some ships, props up the unhappiest colony. Ends up chartering. */
  charterer: (S) => {
    answerAll(S, (t) => (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 8) ? 1 : 0);
    const low = lowest(S);
    if (low && low.gw < 45 && avail(S) >= 40) grant(S, low.id);
    if (avail(S) >= 70 && S.fleet.ships.length < 8) commission(S);
  },

  /** Keeps every monopoly, builds its own lanes, refuses Meridian, hunts pirates. */
  statist: (S) => {
    answerAll(S, (t) => (['charter', 'loan', 'freeport', 'council', 'tariffcut'].includes(t) ? 1 : 0));
    for (const [a, b] of [[0, 3], [0, 4], [3, 6], [0, 5], [4, 8]]) {
      if (!S.lanes.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) { buildLane(S, a, b); break; }
    }
    const low = lowest(S);
    if (low && low.gw < 40 && avail(S) >= 40) grant(S, low.id);
    if (avail(S) >= 70 && S.fleet.ships.length < 9) commission(S);
    const F = S.fleet;
    if (!F.path.length) {
      if (F.at === 9) { if (S.pir.str >= 2) assault(S); else moveFleet(S, 0); }
      else if (F.ships.length >= 7 && S.pir.str > 4) moveFleet(S, 9);
    }
  },

  /** Opens every market early and answers yes. */
  liberal: (S) => {
    if (S.day < YEAR) { setIndustry(S, 'ships', 'open'); setIndustry(S, 'arms', 'open'); setIndustry(S, 'lanes', 'open'); }
    answerAll(S, (t) => (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 6) ? 1 : 0);
    if (avail(S) >= 42 && S.fleet.ships.length < 6) commission(S);
  },

  /** Squeezes everyone: high tariff, head tax and levy everywhere, refuses relief. Should lose or score badly. */
  greedy: (S) => {
    setRate(S, 'tariff', 25);
    for (const c of S.sys) if (c.k === 'col' && !c.sec) { c.imp.head = true; c.imp.levy = true; }
    answerAll(S, (t) => (t === 'exempt' ? 2 : t === 'repudiate' ? 1 : t === 'aid' ? 1 : 0));
  },
};

export function playGame(bot: Bot, seed: number) {
  const S = newGame(seed);
  while (!S.over) {
    bot(S);
    advance(S, 30);
    S.events.length = 0;
  }
  return { result: S.over!.t, ...score(S), years: Math.round(S.day / YEAR) };
}
