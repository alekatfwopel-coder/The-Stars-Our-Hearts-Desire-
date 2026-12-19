// Charter auctions: every company that works in an industry bids, on terms set by its opinion, its cash and its rivals.
import { expect, it } from 'vitest';
import { addPetition, bid, CO, CHARTER_YEARS, renewOffer, run, newGame, TENDER_RIVAL, YEAR } from '../src/sim';

it('raises every bid for each rival in the room, but not a private offer', () => {
  const S = newGame(1);
  S.co.mer.cash = S.co.ost.cash = 1000;
  expect(bid(S, 'ships', 'mer').fee).toBe(Math.round(CO.mer.fee * (1 + TENDER_RIVAL)));
  expect(bid(S, 'ships', 'mer', 0, false).fee).toBe(CO.mer.fee);
  S.co.sab.since = 0; S.co.cor.since = 0; S.co.sab.cash = S.co.cor.cash = 1000; // two more shipbuilders arrive
  expect(bid(S, 'ships', 'mer').fee).toBe(Math.round(CO.mer.fee * (1 + 3 * TENDER_RIVAL)));
  expect(bid(S, 'arms', 'mer').fee).toBe(Math.round(CO.mer.fee * (1 + 2 * TENDER_RIVAL))); // for arms: Ostrevan and Corvane, not the Sable Exchange
});

it('bids more, and offers a bigger share, the more a company thinks of you; and no more than it can spare', () => {
  const S = newGame(1);
  S.co.mer.cash = 1000;
  S.co.mer.op = 75;
  const warm = bid(S, 'ships', 'mer', 0, false);
  expect(warm.fee).toBe(Math.round(CO.mer.fee * 1.5));
  expect(warm.share).toBe(0.28); // 25% and 2.5 points, to the nearest point
  S.co.mer.op = 30;
  expect(bid(S, 'ships', 'mer', 0, false).fee).toBeLessThan(CO.mer.fee);
  S.co.mer.op = 50; S.co.mer.cash = 30;
  const poor = bid(S, 'ships', 'mer', 0, false);
  expect(poor.ok).toBe(true);
  expect(poor.fee).toBe(30);
  expect(poor.terms.some((t) => t.t.startsWith('All it can spare'))).toBe(true);
  S.co.mer.cash = 10;
  expect(bid(S, 'ships', 'mer', 0, false).ok).toBe(false);
});

it('makes a holder match the best rival offer to renew, and lists every bidder', () => {
  const S = newGame(1);
  S.auth = 100; S.co.mer.cash = S.co.ost.cash = 1000; S.co.cor.since = 0; S.co.cor.cash = 1000;
  run(S, { type: 'charter', k: 'ships', co: 'ost' });
  S.day = S.charters.ships!.until - 100;
  const best = Math.max(bid(S, 'ships', 'mer').fee, bid(S, 'ships', 'cor').fee), r = renewOffer(S, 'ships');
  expect(r.fee).toBe(Math.max(best, r.half));
  expect(r.matched).toBe(true);
  addPetition(S, 'renew', { k: 'ships' });
  const P = S.pets.find((p) => p.type === 'renew')!, cash = S.co.ost.cash, budget = S.budget;
  run(S, { type: 'answer', id: P.id, i: 0 });
  expect(S.co.ost.cash).toBe(cash - r.fee);
  expect(S.budget).toBe(budget + r.fee);
  expect(S.charters.ships!.until).toBeGreaterThan(S.day + (CHARTER_YEARS - 1) * YEAR);
});
