// Petitions: requests from colonies and Meridian that wait on the player's desk.
// A petition is stored as {type, params}; its text and options are rebuilt from
// the current state each time, so they always show live numbers.
import { noBusiness } from './companies';
import { EMPIRES } from './region';
import { canTrade, RIVALS, tradeIncome } from './neighbours';
import { diplomacy } from './diplomacy';
import { tradesIn } from './abroad';
import { declarationBlock, declare, peaceTerms, WAR_WARN } from './war';
import { AID_REASON, BOND_YEARS, CHARTER_YEARS, CO, IND, OBL, IMPOSABLE, PETITION_DAYS, YEAR } from './data';
import { avail, coOp, coPower, emit, fleetAt, fleetEta, holder, lev, led, live, negChance, note, rateAt, sys, active } from './core';
import { award, bid, borrow, challengers, renewOffer, type Bid, changeBlock, changeCost, charterIndustry, grantExemption, creditFrozen, networkPrice, moveFleet, settleCharter } from './actions';
import { bondRate, defaultOn, redeem, rollOver } from './credit';
import { rand, pickIndex } from './rng';
import { TAKEOVER, takeOver } from './lanes';
import { ambition, appoint, pickEffect, reappoint, shownTrait } from './governors';
import { appointsGov, art, looser, mayImpose, RUNGS, setRung, tighter, wantsHomeRule, wantsShelter } from './autonomy';
import type { CoId, GameState as G, IndKey, Obl, PetitionParams } from './types';

export interface Option { l: string; h: string; ok?: boolean; f: () => void }
export interface PetitionView { who: string; k: CoId | 'col'; title: string; text: string; opts: Option[]; d: number }

/** A company that comes to you with a charter offer pays this much more than its usual bid. */
const OFFER_EXTRA = 20;
/** After you decline a company's charter offer, it waits a year before offering anything, and this many years before offering that industry again. */
const OFFER_PAUSE = 3;

const pct = (v: number) => Math.round(v * 100);
const lc = (o: Obl) => OBL[o].toLowerCase();
const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

export const PETITIONS: Record<string, (S: G, p: PetitionParams) => PetitionView> = {
  peace: (S, p) => {
    const id = p.realm!;
    return {
      who: EMPIRES[id].name, k: 'col', title: 'A plea for peace',
      text: `Our fleet is beaten. We ask for peace, and will accept one of these terms.${p.ids?.length ? ` You hold ${p.ids.map((i) => sys(S, i).name).join(' and ')}: we will cede ${p.ids.length > 1 ? 'them' : 'it'} if we must.` : ''} If you do not choose, we will pay what reparations we can.`,
      opts: peaceTerms(S, id, p.ids ?? []), d: 0,
    };
  },
  treaty: (S, p) => {
    const id = p.realm!, g = S.neighbours[id], there = active(S).filter((co) => tradesIn(co, id));
    const urge = there.length ? ` ${there.map((co) => CO[co].short).join(' and ')}, which ${there.length > 1 ? 'trade' : 'trades'} with us, ${there.length > 1 ? 'urge' : 'urges'} you to sign.` : '';
    return {
      who: EMPIRES[id].name, k: 'col', title: 'An offer of reciprocal trade',
      text: `Relations have reached ${Math.round(g.relations)}. We propose shared customs receipts. Higher tariffs can drive us away.${urge} Select our worlds to manage relations.`,
      opts: [
        { l: 'Ratify', ok: canTrade(S, g), h: `10 authority · ${tradeIncome(S, g)} cr a year each${there.length ? ` · ${there.map((co) => CO[co].short).join(', ')} opinion +3` : ''}`, f: () => { const r = diplomacy(S, id, 'trade'); if (!r) for (const co of there) coOp(S, co, 3); return r; } },
        { l: 'Decline', h: 'No change', f: () => {} },
      ], d: 1,
    };
  },
  term: (S, p) => {
    const c = sys(S, p.c!), g = c.gov, X = p.cands ?? [];
    if (c.sec || c.unaligned || !appointsGov(c) || S.day < g.term) return { who: c.name, k: 'col', title: 'A governor\'s term', text: 'The matter has been settled.', opts: [{ l: 'Close', h: 'No change', f: () => {} }], d: 0 };
    const caught = g.known && g.skimming;
    return {
      who: c.name, k: 'col', title: `${g.name}'s term as governor ends`,
      text: `${g.name} (${shownTrait(g.trait).toLowerCase()}${caught ? ', caught skimming' : ''}) has served a full term in ${c.name}. Keep them for another, or choose a successor. ${X.map((x) => `${x.name} is ${/^[aeiou]/i.test(shownTrait(x.trait)) ? 'an' : 'a'} ${shownTrait(x.trait).toLowerCase()} candidate: ${((t) => t[0].toLowerCase() + t.slice(1))(ambition({ ...g, trait: x.trait }))}.`).join(' ')} If you do not choose, ${g.name} stays.`,
      opts: [
        { l: `Reappoint ${g.name}`, ok: !caught, h: `Another term · local backing +1${caught ? ' · not after an audit caught them skimming' : ''}`, f: () => reappoint(S, c) },
        ...X.map((x) => ({ l: `${x.name}, ${shownTrait(x.trait).toLowerCase()}`, h: pickEffect(c, x.trait), f: () => appoint(S, c, x) })),
      ], d: 0,
    };
  },
  accession: (S, p) => {
    const c = sys(S, p.c!);
    const join = (works: boolean) => {
      c.unaligned = false; c.owner = S.player;
      c.compact.duty = works;
      setRung(S, c, works ? 'chartered' : 'autonomous');
      if (works) { S.spent += 120; c.prod += 0.1; }
      led(S, c, works ? 'The centre built a port in exchange for duties' : 'Joined under home rule', works ? 5 : 10);
      note(S, `${c.name} joined the realm ${works ? 'under a port compact' : 'under home rule'}.`, 'good');
    };
    return {
      who: c.name, k: 'col', title: `Will ${c.name} join Hearth?`,
      text: 'Free settlers reject the standard compact. Their assembly will accept duties for a new port as a chartered colony, or join as an autonomous colony under home rule: it chooses its own governor and owes no head tax or levy, and even your general tariff is an imposition.',
      opts: [
        { l: 'Build the port', h: '120 cr · duties accepted · output per million +0.1 · goodwill +5', ok: avail(S) >= 120, f: () => join(true) },
        { l: 'Recognise home rule', h: 'An autonomous colony · no obligations accepted · goodwill +10', f: () => join(false) },
        { l: 'Trade as neighbours', h: 'No taxes or standing · reopen talks at the settlement', f: () => note(S, `${c.name} remains self-governing.`) },
      ], d: 2,
    };
  },
  autonomy: (S, p) => {
    const c = sys(S, p.c!), to = looser(c.rung);
    if (!to || c.sec) return { who: c.name, k: 'col', title: 'Home rule', text: 'The matter has been settled.', opts: [{ l: 'Close', h: 'No change', f: () => {} }], d: 0 };
    return {
      who: c.name, k: 'col', title: `${c.name} asks for home rule`,
      text: `${c.name}'s assembly asks to become ${art(to)}, no longer ${art(c.rung)}. ${RUNGS[to].desc}`,
      opts: [
        { l: 'Grant it', h: `${RUNGS[to].name} · goodwill +8 · consent +10`, f: () => { setRung(S, c, to); c.consent = Math.min(100, c.consent + 10); led(S, c, `Granted the home rule it asked for`, 8); note(S, `${c.name} is now ${art(to)}.`, 'good'); } },
        { l: 'Refuse', h: 'Goodwill −6 · consent −10', f: () => { c.consent = Math.max(0, c.consent - 10); led(S, c, 'Refused home rule', -6); } },
      ], d: 1,
    };
  },
  shelter: (S, p) => {
    const c = sys(S, p.c!), to = tighter(c.rung);
    if (!to || c.sec) return { who: c.name, k: 'col', title: 'Shelter', text: 'The matter has been settled.', opts: [{ l: 'Close', h: 'No change', f: () => {} }], d: 0 };
    return {
      who: c.name, k: 'col', title: `${c.name} asks to be taken in`,
      text: `${S.war?.front === c.id ? 'War has come to' : 'Raiders have struck'} ${c.name}, and its assembly no longer trusts itself to stand alone. It offers to become ${art(to)} in return for your full protection. ${RUNGS[to].desc}`,
      opts: [
        { l: 'Take it in', h: `${RUNGS[to].name} · goodwill +5`, f: () => { setRung(S, c, to); led(S, c, 'Taken in when it was in danger', 5); note(S, `${c.name} is now ${art(to)}.`, 'good'); } },
        { l: 'Leave it as it is', h: 'Goodwill −4', f: () => led(S, c, 'Left to stand alone in danger', -4) },
      ], d: 0,
    };
  },
  charter: (S, p) => {
    const k = p.k as IndKey, co = p.co ?? 'mer', I = CO[co], b = bid(S, k, co, OFFER_EXTRA, false), fee = b.fee, nm = IND[k].toLowerCase();
    const cost = changeCost(S, k, co), ok = S.ind[k] !== 'charter' && b.ok && !changeBlock(S, k, co);
    return {
      who: I.name, k: co, title: `Charter offer: ${IND[k]}`,
      text: `${I.short} offers ${fee} cr for the exclusive ${nm} charter for ${CHARTER_YEARS} years, plus ${pct(b.share)}% of what it earns from it each year. A private offer: put out to tender from the Chancery, rivals would bid against it. ${I.run[k]}${k === 'lanes' && S.lanes.some((l) => l.o === 'state') ? ' Your state lanes would be sold to it at 25 cr each.' : ''}`,
      opts: [
        { l: 'Grant the charter', h: `+${fee} cr now · ${cost} authority · ${I.short} opinion +8`, ok, f: () => { if (!charterIndustry(S, k, co, OFFER_EXTRA, false)) coOp(S, co, 2); } },
        { l: 'Decline', h: `${I.short} opinion −4 · it won't ask again for a year, or for this industry for ${OFFER_PAUSE}`, f: () => { coOp(S, co, -4); S.flags[`declined_${co}_${k}`] = S.flags[`declined_${co}`] = S.day; } },
      ], d: 1,
    };
  },
  renew: (S, p) => {
    const k = p.k as IndKey, ch = S.charters[k], nm = IND[k].toLowerCase();
    if (!ch) return { who: 'Your ministers', k: 'col', title: `The ${nm} charter`, text: 'This charter has already ended.', opts: [{ l: 'Close', h: 'No change', f: () => {} }], d: 0 };
    const co = ch.co, I = CO[co], R = challengers(S, k, co), ok = R.filter((b) => b.ok), top = R[0], ro = renewOffer(S, k), fee = ro.fee;
    const nl = k === 'lanes' ? S.lanes.filter((l) => l.o === co).length : 0;
    const give = (b: Bid) => ({ l: `Give it to ${CO[b.co].short}`, h: b.ok ? `+${b.fee} cr · ${pct(b.share)}% a year · ${I.short} −10 · ${CO[b.co].short} +8` : 'Not bidding', ok: b.ok, f: () => settleCharter(S, k, b.co) });
    const offers = ok.length ? ok.map((b) => `${CO[b.co].name} offers ${b.fee} cr and ${pct(b.share)}% to take it over. ${CO[b.co].run[k]}`).join(' ')
      : top ? `${CO[top.co].short} is not bidding: ${top.why}` : 'No other company works in this industry.';
    return {
      who: I.name, k: co, title: `Renewing the ${nm} charter`,
      text: `${I.name}'s ${nm} charter runs out in ${days(Math.max(0, ch.until - S.day))}. It asks to renew for ${CHARTER_YEARS} more years for ${fee} cr${ro.matched ? ', matching the best rival offer' : ''}, still paying you ${pct(ch.share)}% of its earnings. `
        + offers + ' Renewing, handing it over or opening the market costs no authority now, and angers the holder far less than ending a charter early.',
      // The first four options keep their places whoever bids; offers beyond the best one follow them.
      opts: [
        { l: 'Renew', ok: ro.ok, h: `+${fee} cr · ${I.short} opinion +4`, f: () => settleCharter(S, k, 'renew') },
        top ? give(top) : { l: 'Give it to another company', h: 'No one else works in this industry', ok: false, f: () => {} },
        { l: 'Open the market', h: `${I.short} opinion −6`, f: () => settleCharter(S, k, 'open') },
        { l: 'Take it into state hands', h: `${changeCost(S, k, 'state', true)} authority · ${nl ? `buy its ${nl} lanes for ${nl * 25} cr · ` : ''}${I.short} −10`, ok: avail(S) >= nl * 25 && !changeBlock(S, k, 'state', true), f: () => settleCharter(S, k, 'state') },
        ...ok.slice(1).map(give),
      ], d: ro.ok ? 0 : 2,
    };
  },
  precedence: (S) => {
    const v = sys(S, CO.ost.home), t = sys(S, 1);
    return {
      who: CO.ost.name, k: 'ost', title: 'The old precedence',
      text: `House Ostrevan asks your court to recognise its ancient precedence: a seat of honour above the human families, as under the old kings. ${t.name}'s settlers would take it as an insult.`,
      opts: [
        { l: 'Recognise it', h: `Ostrevan opinion +15, then +1 a year · ${v.name} goodwill +5 · ${t.name} −4`, f: () => { S.flags.precedence = 1; coOp(S, 'ost', 15); led(S, v, 'The centre honoured House Ostrevan', 5); if (!t.sec) led(S, t, 'The centre bowed to an old house', -4); } },
        { l: 'Refuse', h: `Ostrevan opinion −10 · ${v.name} goodwill −3`, f: () => { coOp(S, 'ost', -10); led(S, v, 'The centre refused House Ostrevan its precedence', -3); } },
      ], d: 1,
    };
  },
  bonds: (S, p) => {
    const b = S.bonds.find((x) => x.id === p.b);
    if (!b) return { who: 'Your treasury', k: 'col', title: 'Treasury bonds', text: 'These bonds have already been settled.', opts: [{ l: 'Close', h: 'No change', f: () => {} }], d: 0 };
    const amt = Math.round(b.amt), nr = bondRate(S), left = b.due - S.day;
    return {
      who: 'Your treasury', k: 'col', title: `${amt} cr of bonds fall due`,
      text: `Bonds you sold at ${pct(b.rate)}% fall due ${left > 0 ? `in ${days(left)}` : 'now'}. You can repay them from this year's budget, or roll them over: sell new bonds to pay the old, at today's rate of ${pct(nr)}%. Refusing to pay is a default: the debt is gone, but so are your credit and much of your authority.`,
      opts: [
        { l: `Repay ${amt} cr`, h: `−${amt} cr from the budget`, ok: avail(S) >= b.amt, f: () => { redeem(S, b.id); } },
        { l: `Roll over at ${pct(nr)}%`, h: `${BOND_YEARS} more years · interest ${Math.round(b.amt * nr)} cr a year (was ${Math.round(b.amt * b.rate)})`, f: () => rollOver(S, b.id) },
        { l: 'Refuse to pay', h: 'Authority −30 · every colony −5 · Meridian −10 · Ostrevan −15 · dear credit for years', f: () => defaultOn(S, b.id) },
      ], d: 1,
    };
  },
  loan: (S) => ({
    who: CO.mer.name, k: 'mer', title: 'A line of credit',
    text: `Meridian offers to lend 120 cr. Interest would run about ${pct(rateAt(S, S.debt + 120))}% a year, and it rises the more you owe.`,
    opts: [{ l: 'Borrow 120 cr', ok: S.co.mer.cash >= 120 && !creditFrozen(S), h: '+120 cr now · debt +120', f: () => borrow(S, 120) }, { l: 'Decline', h: 'No change', f: () => {} }], d: 1,
  }),
  aid: (S, p) => {
    const c = sys(S, p.c!), why = AID_REASON[c.id] ?? 'a failed harvest';
    return {
      who: c.name, k: 'col', title: `${c.name} asks for help`, text: `${c.name} asks for 45 cr to deal with ${why}.`,
      opts: [
        { l: 'Send 45 cr', h: '−45 cr · goodwill +12', ok: avail(S) >= 45, f: () => { S.spent += 45; led(S, c, `The centre helped with ${why}`, 12); } },
        { l: 'Refuse', h: 'Goodwill −6', f: () => led(S, c, `Refused help with ${why}`, -6) },
      ], d: 1,
    };
  },
  lane: (S, p) => {
    const c = sys(S, p.c!), o = sys(S, p.b!), l = S.lanes.find((x) => (x.a === c.id && x.b === o.id) || (x.a === o.id && x.b === c.id));
    const who = !l ? 'Its owner' : l.o === 'ind' ? 'Independent haulers' : l.o === 'state' ? 'The state' : CO[l.o as CoId].short;
    return {
      who: c.name, k: 'col', title: `${c.name} fears for its lane`,
      text: `${who} ${l && l.o === 'ind' ? 'are' : 'is'} letting the lane between ${c.name} and ${o.name} decay. ${l ? `It goes dark in ${Math.ceil(l.cond / 34)} years. ` : ''}${c.name} asks the state to take it over and keep it lit.`,
      opts: [
        { l: `Take it over (${TAKEOVER} cr)`, h: `−${TAKEOVER} cr · it becomes a state lane, part of your network upkeep · goodwill +4`, ok: !!l && l.o !== 'state' && avail(S) >= TAKEOVER, f: () => takeOver(S, c.id, o.id) },
        { l: 'Let it go', h: 'Goodwill −5 · the lane goes dark unless someone pays for it', f: () => led(S, c, 'The centre let our lane go dark', -5) },
      ], d: 1,
    };
  },
  exempt: (S, p) => {
    const c = sys(S, p.c!), o = p.o!, n = lc(o), ch = negChance(S, c);
    return {
      who: c.name, k: 'col', title: `${c.name} wants out of the ${n}`,
      text: `${c.name} petitions to be released from the ${n}, which its compact never granted you.`,
      opts: [
        { l: 'Release them', h: 'Goodwill +5 · lose that revenue', f: () => grantExemption(S, c, o) },
        { l: 'Offer 40 cr to write it into the compact', h: `${pct(ch)}% chance · if refused, goodwill −4`, ok: avail(S) >= 40, f: () => {
          if (rand(S) < ch) { S.spent += 40; c.compact[o] = true; led(S, c, `Accepted the ${n} for 40 cr`, 2); note(S, `${c.name} wrote the ${n} into its compact.`, 'good'); }
          else { led(S, c, `Rejected terms on the ${n}`, -4); note(S, `${c.name} rejected your terms on the ${n}.`, 'bad'); }
        } },
        { l: 'Refuse', h: 'Goodwill −3', f: () => led(S, c, `Kept the ${n} on us against our protest`, -3) },
      ], d: 2,
    };
  },
  offer: (S, p) => {
    const c = sys(S, p.c!), o = p.o!, n = lc(o);
    return {
      who: c.name, k: 'col', title: `${c.name} offers more`,
      text: `With broad support for closer ties, ${c.name}'s assembly offers to write the ${n} into its compact.`,
      opts: [
        { l: 'Accept', h: `The ${n} becomes legitimate there`, f: () => { c.compact[o] = true; led(S, c, `Wrote the ${n} into the compact`, 1); } },
        { l: 'Decline graciously', h: 'Goodwill +2', f: () => led(S, c, 'The centre chose not to ask more of us', 2) },
      ], d: 0,
    };
  },
  repudiate: (S, p) => {
    const c = sys(S, p.c!), o = p.o!, n = lc(o);
    return {
      who: c.name, k: 'col', title: `${c.name} repudiates the ${n}`,
      text: `${c.name}'s assembly votes to strike the ${n} from its compact, saying the centre has broken faith.`,
      opts: [
        { l: 'Accept the vote', h: 'Compact shrinks · goodwill +5', f: () => { c.compact[o] = false; led(S, c, `Struck the ${n} from the compact`, 5); } },
        { l: 'Refuse to recognise it', h: '−20 authority · goodwill −8', ok: S.auth >= 20, f: () => { S.auth -= 20; led(S, c, `The centre overrode our vote on the ${n}`, -8); } },
      ], d: 0,
    };
  },
  tollhike: (S) => ({
    who: CO.mer.name, k: 'mer', title: 'Meridian raises its tolls',
    text: `Meridian has raised tolls on its lanes to ${S.co.mer.toll}%. Trade along them will slow.`,
    opts: [
      { l: 'Accept it', h: 'No change', f: () => {} },
      { l: 'Lean on them', h: '−10 authority · toll −5 · Meridian opinion −8', ok: S.auth >= 10, f: () => { S.auth -= 10; S.co.mer.toll -= 5; coOp(S, 'mer', -8); } },
    ], d: 0,
  }),
  warlobby: (S, p) => {
    const co = p.co!, id = p.realm!, name = EMPIRES[id].short, why = declarationBlock(S, id);
    return {
      who: CO[co].name, k: co, title: `The arms lobby urges war on ${name}`,
      text: `${CO[co].short}'s arms works want orders. Relations with ${name} are ${Math.round(S.neighbours[id].relations)}, and ${CO[co].short}, which does no business there, urges you to challenge it. It will pay the 60 cr of mobilisation; you find the 20 authority.`,
      opts: [
        { l: `Challenge ${name}`, ok: !why && S.auth >= 20, h: `20 authority · ${CO[co].short} pays 60 cr · ${CO[co].short} opinion +5`, f: () => { S.budget += 60; S.co[co].cash -= 60; declare(S, id); coOp(S, co, 5); } },
        { l: 'Decline', h: `${CO[co].short} opinion −3`, f: () => coOp(S, co, -3) },
      ], d: 1,
    };
  },
  lobby: (S) => ({
    who: CO.mer.name, k: 'mer', title: 'A naval build-up',
    text: 'Meridian lobbies for more warships and offers two hulls at 42 cr each, for a limited time.',
    opts: [
      { l: 'Buy two', h: '−84 cr · two warships at 80% quality', ok: avail(S) >= 84, f: () => { S.spent += 84; S.co.mer.cash += 40; S.fleet.ships.push(0.8, 0.8); coOp(S, 'mer', 3); } },
      { l: 'Decline', h: 'Meridian opinion −6', f: () => coOp(S, 'mer', -6) },
    ], d: 1,
  }),
  freeport: (S) => {
    const c = sys(S, 2);
    return {
      who: `Governor ${c.gov.name}`, k: 'col', title: 'A free port at Kessa Ring',
      text: `${c.gov.name} proposes that Kessa Ring become a free port, with no duties collected there. Meridian backs the plan.`,
      opts: [
        { l: 'Approve', h: 'No duties from Kessa · goodwill +8 · Meridian +6', f: () => { c.free = true; led(S, c, 'Made a free port', 8); coOp(S, 'mer', 6); } },
        { l: 'Reject', h: 'Goodwill −5 · Meridian −3', f: () => { led(S, c, 'The free port was rejected', -5); coOp(S, 'mer', -3); } },
      ], d: 1,
    };
  },
  debtcall: (S) => {
    const x = Math.round(S.debt / 3), ks = (Object.keys(S.ind) as IndKey[]).filter((k) => S.ind[k] !== 'charter');
    return {
      who: CO.mer.name, k: 'mer', title: 'Meridian calls in its loans',
      text: `Meridian demands repayment of a third of your debt: ${x} cr. It hints that a charter would do instead.`,
      opts: [
        { l: `Pay ${x} cr`, h: `−${x} cr · debt −${x}`, ok: avail(S) >= x, f: () => { S.spent += x; S.debt -= x; S.co.mer.cash += x; } },
        ...(ks.length ? [{ l: `Hand over the ${IND[ks[0]].toLowerCase()} charter`, ok: x > 0 && S.co.mer.cash >= networkPrice(S, ks[0]), h: `Debt −${x} · ${IND[ks[0]].toLowerCase()} becomes Meridian's`, f: () => { award(S, ks[0], 'mer', 0); S.debt -= x; coOp(S, 'mer', 5); note(S, `Meridian took the ${IND[ks[0]].toLowerCase()} charter in place of repayment.`); } }] : []),
        { l: 'Refuse', h: '−20 authority · interest +3% · Meridian −10', f: () => { S.auth = Math.max(0, S.auth - 20); S.co.mer.prem += 0.03; coOp(S, 'mer', -10); } },
      ], d: -1,
    };
  },
  tongue: (S) => {
    const v = sys(S, 3);
    return {
      who: 'Antari assembly', k: 'col', title: 'The Antari tongue',
      text: "The Antari assembly asks that the Antari tongue be heard in imperial courts. Tarrow's majority thinks it an indulgence.",
      opts: [
        { l: 'Grant it', h: 'Velan Reach goodwill +10 · Tarrow −3', f: () => { S.flags.tongue = 1; led(S, v, 'Our tongue is heard in imperial courts', 10); if (!sys(S, 1).sec) led(S, sys(S, 1), 'The centre indulged the Antar', -3); } },
        { l: 'Refuse', h: 'Velan Reach goodwill −6', f: () => led(S, v, 'Our tongue was refused in imperial courts', -6) },
      ], d: 1,
    };
  },
  patrol: (S, p) => {
    const c = sys(S, p.c!), here = fleetAt(S) === c.id;
    return {
      who: c.name, k: 'col', title: `${c.name} demands a patrol`,
      text: `Pirates raided ${c.name}. Its assembly demands that the navy come and stay.`,
      opts: [
        { l: 'Send the fleet', h: here ? 'The fleet is already there' : `Arrives in ${days(fleetEta(S, c.id))} · goodwill +3`, ok: !here, f: () => { moveFleet(S, c.id); led(S, c, 'The navy is on its way', 3); } },
        { l: 'Refuse', h: 'Goodwill −4', f: () => led(S, c, 'Refused a patrol after the raid', -4) },
      ], d: 1,
    };
  },
  tariffcut: (S) => {
    const strong = coPower(S, 'mer') >= 90;
    return {
      who: CO.mer.name, k: 'mer', title: 'The board wants lower tariffs',
      text: `With its charters and works behind it, Meridian's board demands you cut the tariff from ${S.tariff}% to 6%.${strong ? ' It hints that its papers in Kessa Ring could turn on you.' : ''}`,
      opts: [
        { l: 'Cut the tariff to 6%', h: 'Lose duty revenue · Meridian opinion +8', f: () => { S.tariff = 6; coOp(S, 'mer', 8); } },
        { l: 'Refuse', h: strong ? 'Meridian −12 · Kessa Ring goodwill −6' : 'Meridian opinion −12', f: () => { S.flags.tariffNext = S.day + 4 * YEAR; coOp(S, 'mer', -12); const k = sys(S, 2); if (strong && !k.sec) led(S, k, "Meridian's papers turned on the centre", -6); } },
      ], d: 1,
    };
  },
  hearing: (S) => ({
    who: CO.mer.name, k: 'mer', title: 'The board breaks ranks',
    text: 'After your refusal, Meridian directors propose an observer without a vote. The alternative is a credit freeze and backing for opposition governors at Kessa and in Meridian towns.',
    opts: [
      { l: 'Admit an observer for four years', h: 'Authority −5 a year for four years · Meridian +8', f: () => {
        S.flags.observerUntil = S.day + 4 * YEAR;
        coOp(S, 'mer', 8);
        note(S, 'Meridian accepted a four-year observer post.');
      } },
      { l: 'Stand firm', h: 'No new credit from Meridian for three years · local goodwill −2 a year for four years', f: () => {
        S.flags.squeezeUntil = S.day + 3 * YEAR;
        S.flags.oppositionUntil = S.day + 4 * YEAR;
        note(S, 'Meridian froze new credit for three years and funded the opposition for four.', 'bad');
      } },
    ], d: 1,
  }),
  council: (S) => {
    const strong = coPower(S, 'mer') >= 140;
    return {
      who: CO.mer.name, k: 'mer', title: 'A seat at the table',
      text: 'Meridian now carries much of the cluster on its books. It asks for a permanent seat on your governing council.',
      opts: [
        { l: 'Give Meridian a seat', h: 'Meridian opinion +20 · the Chancery turns against you (support −5 a year) · taking an industry from a company costs 20 more', f: () => { S.flags.council = 1; coOp(S, 'mer', 20); note(S, 'Meridian now sits on your governing council.', 'bad'); } },
        { l: 'Refuse', h: strong ? 'Meridian −15 · every colony −3' : 'Meridian opinion −15', f: () => {
          S.flags.hearing = S.day + YEAR;
          S.flags.councilNext = S.day + 8 * YEAR;
          note(S, 'Meridian will convene its directors in a year to decide how to respond.');
          coOp(S, 'mer', -15); if (strong) for (const c of live(S)) led(S, c, "Meridian's papers turned on the centre", -3); } },
      ], d: 1,
    };
  },
};

export function addPetition(S: G, type: string, p: PetitionParams = {}) {
  if (S.pets.some((x) => x.type === type && x.p.realm === p.realm && x.p.k === p.k && x.p.c === p.c && x.p.co === p.co && x.p.b === p.b)) return;
  const id = S.pid++;
  S.pets.push({ id, type, p, due: S.day + PETITION_DAYS });
  const v = PETITIONS[type](S, p);
  emit(S, 'petition', `${v.who}: ${v.title}`, id);
}

export function seekAccession(S: G, id: number) {
  if (!S.sys[id]?.unaligned) return 'Only an unaligned settlement can join.';
  addPetition(S, 'accession', { c: id });
  return 'The assembly has sent its terms to your desk.';
}

export function answer(S: G, id: number, i: number) {
  const P = S.pets.find((x) => x.id === id);
  if (!P) return;
  const o = PETITIONS[P.type](S, P.p).opts[i];
  if (!o || o.ok === false) return;
  o.f();
  S.pets = S.pets.filter((x) => x !== P);
}

/** Take the default (cautious) option on petitions past their deadline. */
export function expirePetitions(S: G) {
  for (const P of [...S.pets]) {
    if (S.day < P.due) continue;
    const v = PETITIONS[P.type](S, P.p);
    let i = v.d < 0 ? v.opts.length - 1 : v.d;
    if (v.opts[i].ok === false) i = v.opts.findIndex((o) => o.ok !== false);
    v.opts[i].f();
    S.pets = S.pets.filter((x) => x !== P);
    note(S, `Left unanswered: “${v.title}” was taken as “${v.opts[i].l}”.`);
  }
}

/** Called monthly: maybe put a new petition on the desk. Averages ~2 a year. */
export function maybePetition(S: G) {
  if (S.flags.hearing && S.day >= S.flags.hearing) {
    delete S.flags.hearing;
    if (!S.flags.council) addPetition(S, 'hearing');
    return;
  }
  if (rand(S) > 0.17) return;
  const C: [string, PetitionParams, number][] = [], m = S.co.mer;
  const nonCh = (Object.keys(S.ind) as IndKey[]).filter((k) => S.ind[k] !== 'charter' && (S.cooldown[k] ?? 0) <= S.day);
  for (const co of active(S)) {
    const c = S.co[co];
    const open = nonCh.filter((k) => !noBusiness(S, co, k) && S.day - (S.flags[`declined_${co}_${k}`] ?? -1e9) >= OFFER_PAUSE * YEAR); // a refused company waits before asking again
    const recent = S.day - (S.flags[`declined_${co}`] ?? -1e9) < YEAR;
    if (open.length && !recent && c.op >= 30 && c.cash >= CO[co].fee + OFFER_EXTRA) C.push(['charter', { k: open[pickIndex(S, open.length)], co }, co === 'mer' ? 1.6 : 1]);
  }
  if (!creditFrozen(S) && m.cash >= 150 && m.op >= 25 && (avail(S) < 60 || rand(S) < 0.2)) C.push(['loan', {}, 1.2]);
  for (const c of live(S)) {
    if (c.gw < 62) C.push(['aid', { c: c.id }, 0.9]);
    for (const o of IMPOSABLE) if (c.imp[o] && !c.compact[o]) C.push(['exempt', { c: c.id, o }, 1.2]);
    if (c.gw >= 70 && c.consent >= 60) { const o = (['duty', 'levy', 'head', 'mono', 'courts', 'aid', 'appoint', 'creed'] as Obl[]).find((o) => !c.compact[o] && mayImpose(c, o)); if (o) C.push(['offer', { c: c.id, o }, 1.6]); }
    if (c.gw < 30) { const o = (['creed', 'mono', 'levy', 'head', 'duty', 'courts', 'aid', 'appoint'] as Obl[]).find((o) => c.compact[o]); if (o) C.push(['repudiate', { c: c.id, o }, 2]); }
    if (c.lastRaid >= 0 && S.day - c.lastRaid < 60) C.push(['patrol', { c: c.id }, 3]);
    if (wantsHomeRule(c)) C.push(['autonomy', { c: c.id }, 0.8]);
    if (wantsShelter(S, c)) C.push(['shelter', { c: c.id }, 2]);
  }
  if (holder(S, 'arms') === 'mer' && m.op >= 30) C.push(['lobby', {}, 1]);
  const ah = holder(S, 'arms');
  if (ah && !S.war && S.auth >= 20) {
    const t = RIVALS.filter((id) => id !== 'choirs' && !tradesIn(ah, id) && S.neighbours[id].relations <= WAR_WARN && !declarationBlock(S, id));
    if (t.length) C.push(['warlobby', { co: ah, realm: t[pickIndex(S, t.length)] }, 1.2]);
  }
  const k = sys(S, 2);
  if (!k.sec && !k.free && k.gov.trait === 'mercantile' && S.day > 3 * YEAR) C.push(['freeport', {}, 0.6]);
  if (S.debt > 0 && lev(S) > 1.4 && m.op < 40) C.push(['debtcall', {}, 3]);
  const v = sys(S, 3);
  if (!v.sec && !S.flags.tongue && v.gw < 60) C.push(['tongue', {}, 0.7]);
  const pw = coPower(S, 'mer');
  if (pw >= 70 && S.tariff > 6 && S.day >= (S.flags.tariffNext ?? 0)) C.push(['tariffcut', {}, 1.3]);
  if (pw >= 110 && !S.flags.council && !S.flags.hearing && S.day >= (S.flags.councilNext ?? 0)) C.push(['council', {}, 2.5]);
  if (!v.sec && !S.flags.precedence && coPower(S, 'ost') >= 60) C.push(['precedence', {}, 1.5]);
  const cand = C.filter(([t]) => !S.pets.some((x) => x.type === t));
  if (!cand.length) return;
  const tot = cand.reduce((a, x) => a + x[2], 0);
  let r = rand(S) * tot, i = 0;
  while (i < cand.length - 1 && r > cand[i][2]) { r -= cand[i][2]; i++; }
  addPetition(S, cand[i][0], cand[i][1]);
}
