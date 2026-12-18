// Daily receipts use today's rate. For political decisions at year end, count the days at each rate.
// Between year ends the forecast assumes the current rate holds for the rest of the year.
import { YEAR } from './data';
import type { GameState as G } from './types';

export function annualTariffEffect(S: G, effect: (rate: number) => number) {
  let remaining = YEAR, total = 0;
  for (const [rate, days] of Object.entries(S.acc.tariffDays)) {
    total += days * effect(Number(rate));
    remaining -= days;
  }
  return (total + remaining * effect(S.tariff)) / YEAR;
}

export function tariffLabel(S: G) {
  const past = Object.entries(S.acc.tariffDays).filter(([rate]) => Number(rate) !== S.tariff);
  if (!past.length) return `Your ${S.tariff}% tariff`;
  const elapsed = past.reduce((n, [, days]) => n + days, 0);
  return `Your tariff (${elapsed} days at other rates, ${YEAR - elapsed} at ${S.tariff}%)`;
}
