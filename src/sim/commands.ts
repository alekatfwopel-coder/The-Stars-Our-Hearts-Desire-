// Commands: every change a player makes to the game, as a plain object.
// The UI and the bots never call actions directly; they call run(S, command). Each command is
// recorded in S.cmds with the day it was given, so a game can be replayed exactly from its
// seed and its command log (see replay). Later, AI empires and other players issue the same commands.
import {
  abolish, assault, colonize, audit, deliver, establish, fundProgram, review, buildLane, charterIndustry, commission, develop, drawReserve, grant, hireMercs, moveFleet, negotiate, recall,
  repay, requestLoan, restore, sendGateway, setIndustry, setRate, takeAdvance, toggleImposition, type Msg,
} from './actions';
import { borrowOst, issueBonds, redeem } from './credit';
import { OVERFLOWS, settleSpending, type Overflow } from './overflow';
import { concede, declare, hireEscort, offerPeace } from './war';
import { setGarrison } from './conquest';
import { setFuel, type Fuel } from './fuel';
import { diplomacy, type DiplomaticOrder } from './diplomacy';
import type { Rival } from './neighbours';
import { newGame } from './data';
import { answer, seekAccession } from './petitions';
import { advance } from './tick';
import { maintain, relight } from './lanes';
import { reform } from './government';
import { integrate, loosen } from './autonomy';
import { setEmig, type Emig } from './migration';
import { setComms, type Comms } from './comms';
import { printMoney, setMint } from './mint';
import type { EmpId } from './region';
import type { Settlers } from './peoples';
import type { CoId, Delivery, GameState as G, Imposable, IndKey, Mode, Obl, ProgKey } from './types';

const HANDLERS = {
  declare: (S: G, a: { id: Rival }) => declare(S, a.id),
  concede: (S: G) => concede(S),
  peace: (S: G) => offerPeace(S),
  garrison: (S: G, a: { id: number }) => setGarrison(S, a.id),
  fuel: (S: G, a: { to: Fuel }) => setFuel(S, a.to),
  escort: (S: G, a: { co: CoId }) => hireEscort(S, a.co),
  diplomacy: (S: G, a: { id: Rival; order: DiplomaticOrder }) => diplomacy(S, a.id, a.order),
  industry: (S: G, a: { k: IndKey; mode: Mode }) => setIndustry(S, a.k, a.mode),
  charter: (S: G, a: { k: IndKey; co: CoId }) => charterIndustry(S, a.k, a.co),
  answer: (S: G, a: { id: number; i: number }) => { answer(S, a.id, a.i); return undefined; },
  rate: (S: G, a: { which: 'tariff' | 'toll' | 'cotax'; v: number }) => { setRate(S, a.which, a.v); return undefined; },
  lane: (S: G, a: { a: number; b: number }) => buildLane(S, a.a, a.b),
  fleet: (S: G, a: { to: number }) => moveFleet(S, a.to),
  commission: (S: G) => commission(S),
  mercs: (S: G) => hireMercs(S),
  develop: (S: G, a: { id: number }) => develop(S, a.id),
  grant: (S: G, a: { id: number }) => grant(S, a.id),
  impose: (S: G, a: { id: number; o: Imposable }) => toggleImposition(S, a.id, a.o),
  negotiate: (S: G, a: { id: number; o: Obl }) => negotiate(S, a.id, a.o),
  audit: (S: G, a: { id: number }) => audit(S, a.id),
  recall: (S: G, a: { id: number }) => recall(S, a.id),
  assault: (S: G) => assault(S),
  restore: (S: G, a: { id: number }) => restore(S, a.id),
  draw: (S: G) => drawReserve(S),
  overflow: (S: G, a: { to: Overflow }) => { if (!OVERFLOWS.includes(a.to)) return 'No such service.'; S.overflow = a.to; return undefined; },
  takeAdvance: (S: G) => takeAdvance(S),
  loan: (S: G) => requestLoan(S),
  repay: (S: G) => repay(S),
  accession: (S: G, a: { id: number }) => seekAccession(S, a.id),
  colonize: (S: G, a: { id: number; kit?: boolean; gate?: boolean; who?: Settlers }) => colonize(S, a.id, a.kit ?? false, a.gate ?? true, a.who ?? 'human'),
  gateway: (S: G, a: { id: number }) => sendGateway(S, a.id),
  maintain: (S: G, a: { a: number; b: number; keep: boolean }) => maintain(S, a.a, a.b, a.keep),
  relight: (S: G, a: { a: number; b: number }) => relight(S, a.a, a.b),
  reform: (S: G) => reform(S),
  integrate: (S: G, a: { id: number }) => integrate(S, a.id),
  loosen: (S: G, a: { id: number }) => loosen(S, a.id),
  emigration: (S: G, a: { to: Emig }) => setEmig(S, a.to),
  comms: (S: G, a: { to: Comms }) => setComms(S, a.to),
  mint: (S: G, a: { to: Mode }) => setMint(S, a.to),
  print: (S: G) => printMoney(S),
  ostLoan: (S: G) => borrowOst(S),
  bonds: (S: G) => issueBonds(S),
  redeem: (S: G, a: { b: number }) => redeem(S, a.b),
  establish: (S: G, a: { p: ProgKey }) => establish(S, a.p),
  fund: (S: G, a: { p: ProgKey; v: number }) => fundProgram(S, a.p, a.v),
  abolish: (S: G, a: { p: ProgKey }) => abolish(S, a.p),
  deliver: (S: G, a: { p: ProgKey; by: Delivery }) => deliver(S, a.p, a.by),
  review: (S: G, a: { p: ProgKey }) => review(S, a.p),
} satisfies Record<string, (S: G, a: never) => Msg>;

type H = typeof HANDLERS;
export type CommandType = keyof H;
type Args<K extends CommandType> = Parameters<H[K]> extends [G, infer A] ? A : unknown;
/** A command, e.g. `{ type: 'grant', id: 2 }`. */
export type Command = { [K in CommandType]: { type: K } & Args<K> }[CommandType];
/** A command as recorded in the log: with the day it was given and the empire that gave it. */
export type LoggedCommand = Command & { day: number; empire: EmpId };

/**
 * Apply a command given by an empire (the player's, unless another is named) and record it. Returns the action's message
 * (an error or a confirmation), if any. Today only the player's government gives commands; other empires act through
 * the regional model (diplomacy.ts) until phase 5 gives them the same commands.
 */
export function run(S: G, c: Command, empire: EmpId = S.player): Msg {
  if (empire !== S.player) return 'Only your own government gives orders in this game.';
  const last = S.cmds[S.cmds.length - 1];
  // Dragging a slider sends many rate or fund commands; on the same day only the last one matters.
  if (c.type === 'rate' && last?.type === 'rate' && last.which === c.which && last.day === S.day) S.cmds.pop();
  if (c.type === 'fund' && last?.type === 'fund' && last.p === c.p && last.day === S.day) S.cmds.pop();
  S.cmds.push({ ...c, day: S.day, empire });
  const m = (HANDLERS[c.type] as (S: G, a: Command) => Msg)(S, c);
  settleSpending(S);
  return m;
}

/**
 * Rebuild a game from its seed and command log, up to `until` (default: the last command's day).
 * The result matches the original game exactly, except for `frac` (part of a day) and undrained `events`.
 */
export function replay(seed: number, cmds: LoggedCommand[], until?: number): G {
  const S = newGame(seed);
  for (const { day, empire, ...c } of cmds) {
    if (day > S.day) advance(S, day - S.day);
    run(S, c as Command, empire);
  }
  if (until != null && until > S.day) advance(S, until - S.day);
  return S;
}
