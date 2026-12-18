// The mint and credit sector: who issues money and lends it. Like the industries it can be run three ways.
// A state mint lets you print money, at the price of inflation. A chartered bank (Meridian, as at the start) lends
// to you and gains leverage, and changes nothing. Private banks compete to lend, so borrowing is cheaper, but you
// cannot print and Meridian loses its privilege. Every other empire runs its own mint one of these three ways.
import { note } from './core';
import { YEAR } from './data';
import type { GameState as G, Mode, Pressure } from './types';

export const MINT_LIST: Mode[] = ['state', 'charter', 'open'];
export const MINT: Record<Mode, { name: string; desc: string }> = {
  state: {
    name: 'State mint',
    desc: 'You coin the money and may print more: up to 100 cr a year, in steps of 25. Every 10 cr printed adds a point of inflation, and half of it is gone each year. Inflation costs every colony a tenth of a point of goodwill a year per point, raises the rate on bonds and loans, and annoys the merchants. Running the mint yourself adds 1 authority a year; Meridian resents it (−0.5 opinion a year).',
  },
  charter: {
    name: 'Chartered bank',
    desc: 'Meridian runs the money and lends to you on its credit line, gaining leverage as you borrow. This is how the realm began; nothing changes.',
  },
  open: {
    name: 'Private banks',
    desc: 'Anyone may open a bank. They compete to lend, so Meridian\'s credit line and your bonds each cost a point less. You cannot print money, and Meridian has lost its privilege (−1 opinion a year). The merchants like it.',
  },
};
/** Authority to change who runs the mint, and years before it can change again. */
export const MINT_COST = 10, MINT_LOCK = 2;
/** Printing: cr per step, most per year, points of inflation per cr, and the share of inflation left after a year. */
export const PRINT_STEP = 25, PRINT_MAX = 100, INFL_PER_CR = 0.1, INFL_KEEP = 0.5;
/** Private banks take this off Meridian's rate and the bond rate. */
export const BANKS_CUT = 0.01;
/**
 * Other empires. A state mint prints up to AI_PRINT_MAX cr a year for a warship it needs. A chartered bank lets its
 * government overdraw by BANK_LINE cr at BANK_RATE a year. Private banks keep money moving: taxes BANKS_TAX higher.
 * Inflation cuts a government's taxes by its rate.
 */
export const AI_PRINT_MAX = 60, BANK_LINE = 150, BANK_RATE = 0.08, BANKS_TAX = 0.05;
export const MINT_TRAIT: Record<Mode, string> = {
  state: `It coins its own money: short of cash for a warship it needs, it prints up to ${AI_PRINT_MAX} cr, and inflation eats into its taxes.`,
  charter: `Its chartered bank lends it up to ${BANK_LINE} cr at ${BANK_RATE * 100}% a year.`,
  open: `Private banks keep its money moving: taxes ${BANKS_TAX * 100}% higher, but it can neither print nor borrow.`,
};

export function mintBlock(S: G, to: Mode): string | undefined {
  if (S.mint === to) return 'That is already the policy.';
  if (S.day < (S.flags.mintNext ?? 0)) return `The mint changed hands recently; it can change again in ${Math.ceil(((S.flags.mintNext ?? 0) - S.day) / 30)} months.`;
  if (S.auth < MINT_COST) return `Changing it takes ${MINT_COST} authority.`;
  return undefined;
}
export function setMint(S: G, to: Mode): string | undefined {
  const no = mintBlock(S, to);
  if (no) return no;
  S.auth -= MINT_COST;
  S.mint = to;
  S.flags.mintNext = S.day + MINT_LOCK * YEAR;
  note(S, `${MINT[to].name}: the money is now ${to === 'state' ? 'yours to coin' : to === 'charter' ? 'Meridian\'s to issue' : 'issued by private banks'}.`);
  return undefined;
}

export const printed = (S: G) => S.flags.printed ?? 0;
export function printBlock(S: G): string | undefined {
  if (S.mint !== 'state') return 'Only a state mint can print money.';
  if (printed(S) + PRINT_STEP > PRINT_MAX) return `You have printed ${PRINT_MAX} cr this year, as much as the mint will.`;
  return undefined;
}
/** Print PRINT_STEP cr into this year's budget. */
export function printMoney(S: G): string | undefined {
  const no = printBlock(S);
  if (no) return no;
  S.budget += PRINT_STEP;
  S.flags.printed = printed(S) + PRINT_STEP;
  S.infl += PRINT_STEP * INFL_PER_CR;
  note(S, `The mint printed ${PRINT_STEP} cr. Inflation is now ${Math.round(S.infl * 10) / 10}%.`);
  return undefined;
}

/** At the end of each year half of the inflation is gone, and the mint may print again. */
export function mintYear(S: G) {
  S.infl = Math.round(S.infl * INFL_KEEP * 100) / 100;
  if (S.infl < 0.1) S.infl = 0;
  delete S.flags.printed;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
/** Inflation's cost to a colony's goodwill, as a cause. */
export const inflPress = (S: G): Pressure[] => (S.infl >= 0.5 ? [{ t: `Prices rising (inflation ${r1(S.infl)}%)`, v: -r1(S.infl / 10) }] : []);
/** What the mint adds to the rate on bonds, loans and Meridian's credit. */
export function mintRate(S: G): Pressure[] {
  const L: Pressure[] = [];
  if (S.infl >= 0.5) L.push({ t: `Inflation ${r1(S.infl)}%`, v: S.infl / 400 });
  if (S.mint === 'open') L.push({ t: 'Private banks compete to lend', v: -BANKS_CUT });
  return L;
}
