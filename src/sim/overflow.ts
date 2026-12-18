// Star Ruler 2's "dump bucket": money left unspent when the year closes flows into a service the player chooses.
// Whatever the chosen service can't use goes to the reserve.
import { armsTerms, cols, holder, led } from './core';
import type { GameState as G } from './types';

export type Overflow = 'relief' | 'navy' | 'debt' | 'programs' | 'reserve';
export const OVERFLOWS: Overflow[] = ['relief', 'navy', 'debt', 'programs', 'reserve'];
export const OVERFLOW: Record<Overflow, { name: string; does: string }> = {
  relief: { name: 'Colonial relief', does: `Lifts the unhappiest colonies' goodwill toward 60, lowest first: 10 cr a point, at most 8 points a colony each year.` },
  navy: { name: 'The navy', does: 'Saves toward the next warship, which joins the fleet as soon as the fund covers its price.' },
  debt: { name: 'Paying down debt', does: 'Repays your debt to Meridian.' },
  programs: { name: 'Programs', does: `Shared among your programs as extra work funding for the coming year, with the usual diminishing returns.` },
  reserve: { name: 'The reserve', does: 'Saves it all. You can spend from the reserve at any time.' },
};
export const RELIEF_CR = 10, RELIEF_MAX = 8, RELIEF_TO = 60;

/** Apply the year's unspent money to the chosen service. Returns a sentence for the year's note. */
export function overflow(S: G, amt: number): string {
  let left = amt;
  const used = () => Math.round(amt - left);
  let what = '';
  if (S.overflow === 'relief') {
    const L = cols(S).filter((c) => !c.sec && c.gw < RELIEF_TO).sort((a, b) => a.gw - b.gw), helped: string[] = [];
    for (const c of L) {
      const pts = Math.min(RELIEF_MAX, Math.floor(RELIEF_TO - c.gw), Math.floor(left / RELIEF_CR));
      if (pts < 1) continue;
      led(S, c, 'Relief paid from the unspent budget', pts);
      left -= pts * RELIEF_CR;
      helped.push(`${c.name} +${pts}`);
    }
    what = helped.length ? `colonial relief (${helped.join(', ')})` : 'colonial relief, but no colony was below 60 goodwill';
  } else if (S.overflow === 'navy') {
    S.navyFund += left; left = 0;
    const a = armsTerms(S), h = holder(S, 'arms');
    let n = 0;
    while (S.navyFund >= a.c) { S.navyFund -= a.c; S.fleet.ships.push(a.q); if (h) S.co[h].cash += 20; n++; }
    what = `the navy (${n ? `${n} new warship${n > 1 ? 's' : ''}; ` : ''}${Math.round(S.navyFund)} of ${a.c} cr saved toward the next)`;
  } else if (S.overflow === 'debt') {
    const x = Math.min(S.debt, left);
    S.debt -= x; S.co.mer.cash += x; left -= x;
    what = x ? `repaying ${Math.round(x)} cr to Meridian` : 'paying down debt, but you owe Meridian nothing';
  } else if (S.overflow === 'programs') {
    const P = Object.values(S.progs);
    if (P.length) { for (const p of P) p!.bonus = (p!.bonus ?? 0) + left / P.length; left = 0; }
    what = P.length ? `extra work funding for your ${P.length} program${P.length > 1 ? 's' : ''}` : 'programs, but you have none';
  } else what = 'the reserve';
  S.reserve += left;
  if (amt < 5) return '';
  return `${Math.round(amt)} cr went unspent: ${used() ? `${used()} cr to ` : ''}${what}${left >= 1 && S.overflow !== 'reserve' ? `, ${Math.round(left)} cr to the reserve` : ''}.`;
}

/** Spending beyond this year's budget comes out of the reserve, so the budget shows as spent and the reserve shrinks. Called after every command. */
export function settleSpending(S: G) {
  const over = S.spent - S.budget;
  if (over <= 0) return;
  const d = Math.min(S.reserve, over);
  S.reserve -= d; S.spent -= d;
}
