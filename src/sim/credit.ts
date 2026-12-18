// Credit: whom you owe besides Meridian, and what lenders think of you.
// Meridian's credit line lives in actions.ts (borrow, repay) and core.ts (rate). Here:
// House Ostrevan's long loans (fixed rate, fixed yearly instalment) and treasury bonds
// (fixed rate, interest every year, the whole sum due at maturity), the credit rating that
// prices both, and default.
import { AUTH_MAX, BOND_BLOCK, BOND_YEARS, DEFAULT_YEARS, OST_LOAN, OST_MIN_OP, OST_YEARS, YEAR } from './data';
import { avail, clamp, coOp, led, live, note, sumP, totalDebt } from './core';
import type { GameState as G, Pressure } from './types';
import type { Msg } from './actions';
import { mintRate } from './mint';

/** What a new treasury bond would pay, broken down (fractions per year). */
export function creditPress(S: G): Pressure[] {
  const owe = totalDebt(S), rev = Math.max(60, S.lastRev);
  const L: Pressure[] = [{ t: 'Base rate for a government', v: 0.04 }];
  if (owe > 0) L.push({ t: `What you owe against your revenue (${(owe / rev).toFixed(1)}×)`, v: (0.02 * owe) / rev });
  if (S.reserve >= 1) L.push({ t: 'A reserve to fall back on', v: -0.01 * Math.min(1, S.reserve / 200) });
  L.push({ t: `Authority ${S.auth}: can this government make people pay?`, v: (50 - S.auth) / 2500 });
  const y = sinceDefault(S);
  L.push(...mintRate(S));
  if (y < DEFAULT_YEARS) L.push({ t: `You defaulted ${y < 1 ? 'this year' : `${Math.floor(y)} year${y >= 2 ? 's' : ''} ago`}`, v: 0.08 * (1 - y / DEFAULT_YEARS) });
  return L;
}
/** Years since the last default (Infinity if never). */
export const sinceDefault = (S: G) => (S.defaulted < 0 ? Infinity : (S.day - S.defaulted) / YEAR);
/** The rate on new treasury bonds. */
export const bondRate = (S: G) => Math.max(0.02, sumP(creditPress(S)));
/** House Ostrevan charges a little more than the bond market, less if it likes you. */
export const ostRate = (S: G) => Math.max(0.02, bondRate(S) + 0.01 - (S.co.ost.op - 50) / 2500);
/** The fixed yearly instalment that pays off `amt` at rate `r` over `n` years. */
export const instalment = (amt: number, r: number, n: number) => (amt * r) / (1 - (1 + r) ** -n);
/** How many more bonds your people will buy this year: about your yearly revenue. */
export const bondRoom = (S: G) => {
  const y0 = S.day - (S.day % YEAR);
  return Math.max(0, Math.round(Math.max(60, S.lastRev) - S.bonds.filter((b) => b.day >= y0).reduce((a, b) => a + b.amt, 0)));
};
/** Why House Ostrevan won't lend right now, or null if it will. */
export function ostRefusal(S: G): string | null {
  if (sinceDefault(S) < DEFAULT_YEARS) return 'House Ostrevan does not lend to a government that has defaulted.';
  if (S.co.ost.op < OST_MIN_OP) return `House Ostrevan lends only to friends (opinion ${OST_MIN_OP} or more).`;
  if (S.co.ost.cash < OST_LOAN) return 'House Ostrevan lacks the cash right now.';
  return null;
}

export function borrowOst(S: G): Msg {
  const why = ostRefusal(S);
  if (why) return why;
  const r = ostRate(S), pay = instalment(OST_LOAN, r, OST_YEARS);
  S.loans.push({ id: S.pid++, left: OST_LOAN, rate: r, pay, day: S.day });
  S.co.ost.cash -= OST_LOAN; S.budget += OST_LOAN;
  note(S, `Borrowed ${OST_LOAN} cr from House Ostrevan at ${pc(r)}%: ${Math.round(pay)} cr a year for ${OST_YEARS} years.`);
  return undefined;
}

export function issueBonds(S: G): Msg {
  if (bondRoom(S) < BOND_BLOCK) return 'Your people will buy no more bonds this year.';
  const r = bondRate(S);
  S.bonds.push({ id: S.pid++, amt: BOND_BLOCK, rate: r, due: S.day + BOND_YEARS * YEAR, day: S.day });
  S.budget += BOND_BLOCK;
  note(S, `Sold ${BOND_BLOCK} cr of ${BOND_YEARS}-year treasury bonds at ${pc(r)}%.`);
  return undefined;
}

const bond = (S: G, id: number) => S.bonds.find((b) => b.id === id);
/** Pay a bond back out of this year's budget, or the reserve once the budget runs out. */
export function redeem(S: G, id: number): Msg {
  const b = bond(S, id);
  if (!b) return undefined;
  if (avail(S) < b.amt) return `Repaying needs ${Math.round(b.amt)} cr; you have ${avail(S)}, counting the reserve.`;
  S.spent += b.amt; S.bonds = S.bonds.filter((x) => x !== b);
  note(S, `Repaid ${Math.round(b.amt)} cr of treasury bonds.`);
  return undefined;
}
/** Replace a bond with a new one at today's rate. */
export function rollOver(S: G, id: number) {
  const b = bond(S, id);
  if (!b) return;
  const r = bondRate(S);
  note(S, `Rolled over ${Math.round(b.amt)} cr of bonds at ${pc(r)}% (was ${pc(b.rate)}%).`, r > b.rate + 0.01 ? 'bad' : 'info');
  b.rate = r; b.due = Math.max(b.due, S.day) + BOND_YEARS * YEAR;
}
/** Refuse to pay a bond: the debt is gone, and so is your credit. */
export function defaultOn(S: G, id: number) {
  const b = bond(S, id);
  if (!b) return;
  S.bonds = S.bonds.filter((x) => x !== b);
  S.defaulted = S.day;
  S.auth = clamp(S.auth - 30, 0, AUTH_MAX);
  for (const c of live(S)) led(S, c, 'The centre defaulted on its bonds', -5);
  coOp(S, 'mer', -10); coOp(S, 'ost', -15);
  note(S, `You refused to repay ${Math.round(b.amt)} cr of bonds. Authority −30; no one will lend cheaply for ${DEFAULT_YEARS} years.`, 'bad');
}

/** Daily: Ostrevan instalments pay interest and wear the loans down. */
export function creditDaily(S: G, dt: number) {
  for (const L of S.loans) {
    const due = L.left * L.rate * dt, paid = Math.min(L.pay * dt, L.left + due);
    L.left -= paid - due;
    S.co.ost.cash += paid;
  }
  const done = S.loans.filter((L) => L.left < 0.5);
  if (done.length) { S.loans = S.loans.filter((L) => L.left >= 0.5); note(S, 'A loan from House Ostrevan is paid off.'); }
}

const pc = (r: number) => (Math.round(r * 1000) / 10).toString();
