// Petitions: requests from colonies and Meridian that wait on the player's desk.
// A petition is stored as {type, params}; its text and options are rebuilt from
// the current state each time, so they always show live numbers.
import { AID_REASON, IND, OBL, PETITION_DAYS, YEAR } from './data';
import { avail, emit, fleetAt, fleetEta, lev, led, live, merOp, merPower, negChance, note, rateAt, sys } from './core';
import { borrow, moveFleet, setIndustry } from './actions';
import { rand, pickIndex } from './rng';
import type { GameState as G, IndKey, Obl, PetitionParams } from './types';

export interface Option { l: string; h: string; ok?: boolean; f: () => void }
export interface PetitionView { who: string; k: 'mer' | 'col'; title: string; text: string; opts: Option[]; d: number }

const pct = (v: number) => Math.round(v * 100);
const lc = (o: Obl) => OBL[o].toLowerCase();
const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

export const PETITIONS: Record<string, (S: G, p: PetitionParams) => PetitionView> = {
  charter: (S, p) => {
    const k = p.k as IndKey;
    return {
      who: 'Meridian Combine', k: 'mer', title: `Charter offer: ${IND[k]}`,
      text: `Meridian offers 60 cr for the exclusive ${IND[k].toLowerCase()} charter, plus a quarter of what it earns from it each year.${k === 'lanes' && S.lanes.some((l) => l.o === 'state') ? ' Your state lanes would be sold to it at 25 cr each.' : ''}`,
      opts: [
        { l: 'Grant the charter', h: '+60 cr now · Meridian opinion +8', ok: S.ind[k] !== 'charter', f: () => { S.budget += 60; S.mer.cash -= 60; setIndustry(S, k, 'charter', true); merOp(S, 8); note(S, `You granted Meridian the ${IND[k].toLowerCase()} charter.`); } },
        { l: 'Decline', h: 'Meridian opinion −4', f: () => merOp(S, -4) },
      ], d: 1,
    };
  },
  loan: (S) => ({
    who: 'Meridian Combine', k: 'mer', title: 'A line of credit',
    text: `Meridian offers to lend 120 cr. Interest would run about ${pct(rateAt(S, S.debt + 120))}% a year, and it rises the more you owe.`,
    opts: [{ l: 'Borrow 120 cr', h: '+120 cr now · debt +120', f: () => borrow(S, 120) }, { l: 'Decline', h: 'No change', f: () => {} }], d: 1,
  }),
  aid: (S, p) => {
    const c = sys(S, p.c!), why = AID_REASON[c.id];
    return {
      who: c.name, k: 'col', title: `${c.name} asks for help`, text: `${c.name} asks for 45 cr to deal with ${why}.`,
      opts: [
        { l: 'Send 45 cr', h: '−45 cr · goodwill +12', ok: avail(S) >= 45, f: () => { S.spent += 45; led(S, c, `The centre helped with ${why}`, 12); } },
        { l: 'Refuse', h: 'Goodwill −6', f: () => led(S, c, `Refused help with ${why}`, -6) },
      ], d: 1,
    };
  },
  exempt: (S, p) => {
    const c = sys(S, p.c!), o = p.o!, n = lc(o), ch = negChance(S, c);
    return {
      who: c.name, k: 'col', title: `${c.name} wants out of the ${n}`,
      text: `${c.name} petitions to be released from the ${n}, which its compact never granted you.`,
      opts: [
        { l: 'Release them', h: 'Goodwill +5 · lose that revenue', f: () => { if (o === 'head' || o === 'levy') c.imp[o] = false; led(S, c, `Released from the ${n}`, 5); } },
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
      text: `Grateful for past help, ${c.name}'s assembly offers to write the ${n} into its compact.`,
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
        { l: 'Refuse to recognise it', h: '−2 authority · goodwill −8', ok: S.auth >= 2, f: () => { S.auth -= 2; led(S, c, `The centre overrode our vote on the ${n}`, -8); } },
      ], d: 0,
    };
  },
  tollhike: (S) => ({
    who: 'Meridian Combine', k: 'mer', title: 'Meridian raises its tolls',
    text: `Meridian has raised tolls on its lanes to ${S.mer.toll}%. Trade along them will slow.`,
    opts: [
      { l: 'Accept it', h: 'No change', f: () => {} },
      { l: 'Lean on them', h: '−1 authority · toll −5 · Meridian opinion −8', ok: S.auth >= 1, f: () => { S.auth--; S.mer.toll -= 5; merOp(S, -8); } },
    ], d: 0,
  }),
  lobby: (S) => ({
    who: 'Meridian Combine', k: 'mer', title: 'A naval build-up',
    text: 'Meridian lobbies for more warships and offers two hulls at 42 cr each, for a limited time.',
    opts: [
      { l: 'Buy two', h: '−84 cr · two warships at 80% quality', ok: avail(S) >= 84, f: () => { S.spent += 84; S.mer.cash += 40; S.fleet.ships.push(0.8, 0.8); merOp(S, 3); } },
      { l: 'Decline', h: 'Meridian opinion −6', f: () => merOp(S, -6) },
    ], d: 1,
  }),
  freeport: (S) => {
    const c = sys(S, 2);
    return {
      who: `Governor ${c.gov.name}`, k: 'col', title: 'A free port at Kessa Ring',
      text: `${c.gov.name} proposes that Kessa Ring become a free port, with no duties collected there. Meridian backs the plan.`,
      opts: [
        { l: 'Approve', h: 'No duties from Kessa · goodwill +8 · Meridian +6', f: () => { c.free = true; led(S, c, 'Made a free port', 8); merOp(S, 6); } },
        { l: 'Reject', h: 'Goodwill −5 · Meridian −3', f: () => { led(S, c, 'The free port was rejected', -5); merOp(S, -3); } },
      ], d: 1,
    };
  },
  debtcall: (S) => {
    const x = Math.round(S.debt / 3), ks = (Object.keys(S.ind) as IndKey[]).filter((k) => S.ind[k] !== 'charter');
    return {
      who: 'Meridian Combine', k: 'mer', title: 'Meridian calls in its loans',
      text: `Meridian demands repayment of a third of your debt: ${x} cr. It hints that a charter would do instead.`,
      opts: [
        { l: `Pay ${x} cr`, h: `−${x} cr · debt −${x}`, ok: avail(S) >= x, f: () => { S.spent += x; S.debt -= x; S.mer.cash += x; } },
        ...(ks.length ? [{ l: `Hand over the ${IND[ks[0]].toLowerCase()} charter`, h: `Debt −${x} · ${IND[ks[0]].toLowerCase()} becomes Meridian's`, f: () => { setIndustry(S, ks[0], 'charter', true); S.debt -= x; merOp(S, 5); } }] : []),
        { l: 'Refuse', h: '−2 authority · interest +3% · Meridian −10', f: () => { S.auth = Math.max(0, S.auth - 2); S.mer.prem += 0.03; merOp(S, -10); } },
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
    const strong = merPower(S) >= 90;
    return {
      who: 'Meridian Combine', k: 'mer', title: 'The board wants lower tariffs',
      text: `With its charters and works behind it, Meridian's board demands you cut the tariff from ${S.tariff}% to 6%.${strong ? ' It hints that its papers in Kessa Ring could turn on you.' : ''}`,
      opts: [
        { l: 'Cut the tariff to 6%', h: 'Lose duty revenue · Meridian opinion +8', f: () => { S.tariff = 6; merOp(S, 8); } },
        { l: 'Refuse', h: strong ? 'Meridian −12 · Kessa Ring goodwill −6' : 'Meridian opinion −12', f: () => { merOp(S, -12); const k = sys(S, 2); if (strong && !k.sec) led(S, k, "Meridian's papers turned on the centre", -6); } },
      ], d: 1,
    };
  },
  council: (S) => {
    const strong = merPower(S) >= 140;
    return {
      who: 'Meridian Combine', k: 'mer', title: 'A seat at the table',
      text: 'Meridian now carries much of the cluster on its books. It asks for a permanent seat on your governing council.',
      opts: [
        { l: 'Give Meridian a seat', h: 'Meridian opinion +20 · you gain 1 less authority a year · nationalising costs 5', f: () => { S.flags.council = 1; merOp(S, 20); note(S, 'Meridian now sits on your governing council.', 'bad'); } },
        { l: 'Refuse', h: strong ? 'Meridian −15 · every colony −3' : 'Meridian opinion −15', f: () => { merOp(S, -15); if (strong) for (const c of live(S)) led(S, c, "Meridian's papers turned on the centre", -3); } },
      ], d: 1,
    };
  },
};

export function addPetition(S: G, type: string, p: PetitionParams = {}) {
  if (S.pets.some((x) => x.type === type)) return;
  S.pets.push({ id: S.pid++, type, p, due: S.day + PETITION_DAYS });
  const v = PETITIONS[type](S, p);
  emit(S, 'petition', `${v.who}: ${v.title}`);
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
  if (rand(S) > 0.17) return;
  const C: [string, PetitionParams, number][] = [], m = S.mer;
  const nonCh = (Object.keys(S.ind) as IndKey[]).filter((k) => S.ind[k] !== 'charter');
  if (nonCh.length && m.op >= 30 && m.cash >= 60) C.push(['charter', { k: nonCh[pickIndex(S, nonCh.length)] }, 1.6]);
  if (m.cash >= 150 && m.op >= 25 && (avail(S) < 60 || rand(S) < 0.2)) C.push(['loan', {}, 1.2]);
  for (const c of live(S)) {
    if (c.gw < 62) C.push(['aid', { c: c.id }, 0.9]);
    for (const o of ['head', 'levy'] as const) if (c.imp[o] && !c.compact[o]) C.push(['exempt', { c: c.id, o }, 1.2]);
    if (c.gw >= 70) { const o = (['duty', 'levy', 'head', 'mono'] as Obl[]).find((o) => !c.compact[o]); if (o) C.push(['offer', { c: c.id, o }, 1.6]); }
    if (c.gw < 30) { const o = (['mono', 'levy', 'head', 'duty'] as Obl[]).find((o) => c.compact[o]); if (o) C.push(['repudiate', { c: c.id, o }, 2]); }
    if (c.lastRaid >= 0 && S.day - c.lastRaid < 60) C.push(['patrol', { c: c.id }, 3]);
  }
  if (S.ind.arms === 'charter' && m.op >= 30) C.push(['lobby', {}, 1]);
  const k = sys(S, 2);
  if (!k.sec && !k.free && k.gov.trait === 'mercantile' && S.day > 3 * YEAR) C.push(['freeport', {}, 0.6]);
  if (S.debt > 0 && lev(S) > 1.4 && m.op < 40) C.push(['debtcall', {}, 3]);
  const v = sys(S, 3);
  if (!v.sec && !S.flags.tongue && v.gw < 60) C.push(['tongue', {}, 0.7]);
  const pw = merPower(S);
  if (pw >= 70 && S.tariff > 6) C.push(['tariffcut', {}, 1.3]);
  if (pw >= 110 && !S.flags.council) C.push(['council', {}, 2.5]);
  const cand = C.filter(([t]) => !S.pets.some((x) => x.type === t));
  if (!cand.length) return;
  const tot = cand.reduce((a, x) => a + x[2], 0);
  let r = rand(S) * tot, i = 0;
  while (i < cand.length - 1 && r > cand[i][2]) { r -= cand[i][2]; i++; }
  addPetition(S, cand[i][0], cand[i][1]);
}
