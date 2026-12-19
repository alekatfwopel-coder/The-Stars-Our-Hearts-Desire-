// The clock. advance() moves the world forward in whole days. Slow processes
// (goodwill, growth, pirate strength, money) change a little every day; Meridian
// and petitions act monthly; the budget rolls over yearly.
import { openOffices, investYear } from './companies';
import { BANK_GROW, BOND_YEARS, CO, CO_COLONY_CASH, FOUNDING, CO_COLONY_COST, FLEET_SPEED, SETTLER_CHANCE, FRONTIER, FRONTIER_POP, PETITION_DAYS, PROG_CREEP, RENEW_NOTICE, YEAR, AUTH_MAX } from './data';
import { addLane, avgProd, atMaw, imposed, pirateBase, raidsPerYear, armsFactor, clamp, coOp, coPress, consentPress, cols, dist, econ, emit, fleetAt, fleetStr, holder, innov, laneOf, led, lev, militia, note, pirPress, pressures, progE, score, sumP, sys, voyage, yearOf, active } from './core';
import { expirePetitions, addPetition, maybePetition } from './petitions';
import { bondRate, creditDaily, rollOver } from './credit';
import { garrisonAt } from './conquest';
import { battleStep, borderThreat } from './war';
import { foreignYear } from './diplomacy';
import { overflow, settleSpending } from './overflow';
import { arrivals, bestGate, gateBlock, GATE_COST, launch, mayLight } from './gateways';
import { RIVALS, pactThreshold } from './neighbours';
import { governorTerms, localProjects } from './governors';
import { demandsMonth, demandsYear } from './demands';
import { openWorld } from './claims';
import { bestRelight, laneYear, RELIGHT_COST } from './lanes';
import { creditFrozen, land } from './actions';
import { authPress, politicsYear } from './government';
import { migrationYear } from './migration';
import { CREED_REBELS, courtsYear, emergencyAid } from './obligations';
import { fit, roomFactor } from './worlds';
import { mintYear } from './mint';
import { beaconLit, breed } from './antar';
import { COMMS } from './comms';
import { FUEL } from './fuel';
import { pickIndex, rand } from './rng';
import type { Econ, GameState as G, IndKey } from './types';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Advance the game by `days` (may be fractional; the remainder carries over). */
export function advance(S: G, days: number) {
  if (S.over) return;
  S.frac += days;
  while (S.frac >= 1 && !S.over) { S.frac -= 1; dailyStep(S); }
}

export function dailyStep(S: G) {
  const dt = 1 / YEAR;
  S.day += 1;
  S.acc.tariffDays[S.tariff] = (S.acc.tariffDays[S.tariff] ?? 0) + 1;
  const E = econ(S);
  S.acc.rev += E.revT * dt;
  S.acc.cost += (E.costT - E.cost.advance) * dt;
  creditDaily(S, dt);
  arrivals(S, (S, s, kit, who) => { land(S, s, kit, who); if (s.unaligned) addPetition(S, 'accession', { c: s.id }); });
  for (const co of active(S)) {
    S.co[co].cash += (Object.values(E.ci[co]).reduce((a, b) => a + b, 0) - E.paid[co] - E.tax[co]) * dt;
    coOp(S, co, sumP(coPress(S, co)) * dt);
  }
  const cap = sys(S, 0);
  cap.pop *= 1 + 0.008 * roomFactor(cap) * dt;
  cap.prod += (0.005 * innov(S) + 0.006 * progE(S, 'industry')) * dt;
  colonyStep(S, E, dt);
  pirateStep(S, E, dt);
  fleetStep(S);
  battleStep(S);
  for (const s of S.sys) if (s.raided > 0) s.raided = Math.max(0, s.raided - dt * 2);
  expirePetitions(S);
  if (S.day % 30 === 0) monthly(S, E);
  if (S.day % YEAR === 0) yearEnd(S);
}

function colonyStep(S: G, E: Econ, dt: number) {
  const bank = BANK_GROW * progE(S, 'bank'), mean = bank ? avgProd(S) : 0;
  const rebF = (S.ind.ships === 'open' ? 1.3 : 1) * (S.ind.arms === 'open' ? 1.4 : armsFactor(S)); // how easily rebels arm
  for (const c of S.sys) {
    if (c.k !== 'col') continue;
    const o = E.out[c.id] || 1;
    const rf = roomFactor(c); // a world filling up grows more slowly, and one over its room shrinks
    c.pop *= 1 + (rf < 0 ? 0.01 * rf : (0.01 + (c.sec ? 0 : (c.gw - 50) / 3000) + (c.found >= 0 ? FRONTIER * FOUNDING[c.by ?? 'state'].grow * Math.max(0, 1 - c.pop / FRONTIER_POP) : 0)) * breed(c) * fit(c) * rf) * dt; // young colonies grow fast; Antar breed slowly; harsh worlds slow all but the peoples made for them
    c.prod += (Math.min(0.015, (E.tv[c.id] / o) * 0.0015) * innov(S) + 0.012 * progE(S, 'industry') + (bank && !c.sec && !c.unaligned && c.prod < mean ? bank : 0)) * dt;
    if (c.sec || c.unaligned) continue;
    c.consent = clamp(c.consent + sumP(consentPress(S, c)) * dt, 0, 100);
    const d = sumP(pressures(S, c, E));
    c.trend = d;
    c.gw = clamp(c.gw + d * dt, 0, 100);
    if (c.gw < 30) c.rebels += ((30 - c.gw) / 10) * rebF * (c.rung === 'puppet' ? 0.5 : 1) * (imposed(S, c, 'creed') ? CREED_REBELS : 1) * COMMS[S.comms].rebels * FUEL[S.fuel].rebels * dt;
    else c.rebels = Math.max(0, c.rebels - 0.5 * dt);
    const guard = (fleetAt(S) === c.id ? fleetStr(S) : 0) + garrisonAt(c);
    if (c.gw <= 10 && c.rebels + militia(S, c) * 0.5 > guard + 3) {
      c.sec = true; c.owner = null;
      c.rebels = r1(c.rebels + militia(S, c));
      note(S, `${c.name} has declared independence.`, 'bad');
      emit(S, 'secession', `${c.name} has declared independence.`, c.id);
    } else if (c.gw < 25 && !c.warned) {
      c.warned = true;
      note(S, `Unrest in ${c.name}: rebels are arming.`, 'bad');
      emit(S, 'unrest', `Unrest in ${c.name}: rebels are arming.`, c.id);
    } else if (c.gw > 32) c.warned = false;
  }
}

function pirateStep(S: G, E: Econ, dt: number) {
  const P = S.pir, grow = sumP(pirPress(S, E));
  const maw = pirateBase(S);
  const F = S.fleet, port = S.sys[fleetAt(S)];
  if (port?.k === 'cap' || (port?.k === 'col' && !port.sec && !port.unaligned)) {
    F.stores = Math.min(YEAR, F.stores + 4);
    F.wear = Math.max(0, F.wear - 4);
  } else if (atMaw(S) && F.ships.length) {
    if (F.stores > 0) {
      if (--F.stores === 0) {
        note(S, 'The blockade fleet needs supplies. Return to Hearth or a member colony.', 'bad');
        emit(S, 'info', 'Blockade stores exhausted.', F.at);
      }
    } else if (++F.wear >= YEAR) {
      F.wear = 0; F.ships.pop();
      note(S, 'A warship was abandoned after a year without supplies at the Maw.', 'bad');
    }
  }
  if (P.refuge !== null && (S.day >= P.until || (fleetAt(S) === P.refuge && F.ships.length))) {
    note(S, `The pirates abandoned their camp at ${sys(S, P.refuge).name} and returned to the Maw.`);
    P.refuge = null;
  }
  P.str += grow * dt;
  if (P.str < 2 || rand(S) > raidsPerYear(S) * dt) return;
  if (atMaw(S) && P.refuge === null && F.ships.length) {
    const camps = S.sys.filter(s => s.k === 'site' && s.dev !== 'state');
    if (camps.length) {
      const site = camps[pickIndex(S, camps.length)];
      P.refuge = site.id; P.until = S.day + 2 * YEAR;
      note(S, `Raiders slipped through the blockade to ${site.name}. Send the fleet there or wait two years.`, 'bad');
      emit(S, 'info', `Raiders escaped to ${site.name}.`, site.id);
      return;
    }
  }
  const T = S.sys.filter((s) => (s.k === 'col' && !s.sec && !s.unaligned) || (s.k === 'site' && s.dev));
  if (!T.length) return;
  const w = T.map((s) => E.out[s.id] / (Math.max(30, dist(s, maw)) / 200) ** 2), tot = w.reduce((a, b) => a + b, 0);
  let r = rand(S) * tot, i = 0;
  while (i < T.length - 1 && r > w[i]) { r -= w[i]; i++; }
  const s = T[i], raid = P.str * 0.5, here = fleetAt(S) === s.id, def = (here ? fleetStr(S) : 0) + (s.k === 'col' ? militia(S, s) : 0);
  if (def >= raid) {
    P.str = Math.max(1, P.str - 0.6);
    if (s.k === 'col') led(S, s, here ? 'The navy drove off pirate raiders' : 'Our militia drove off pirate raiders', here ? 5 : 2);
    note(S, `Pirates struck at ${s.name} and were driven off.`, 'good');
    return;
  }
  const sev = Math.min(0.4, 0.1 + raid / 40);
  s.raided = sev; s.lastRaid = S.day;
  if (here && S.fleet.ships.length) { S.fleet.ships.pop(); note(S, `The fleet at ${s.name} lost a warship to raiders.`, 'bad'); }
  if (s.k === 'col') led(S, s, 'Pirates raided us and the centre did not stop them', -Math.round(Math.min(12, 5 + raid / 4)));
  else if (s.dev && s.dev !== 'state') coOp(S, s.dev, -4);
  const t = `Pirates raided ${s.name} in strength ${r1(raid)}. Output there falls ${Math.round(sev * 100)}%.`;
  note(S, t, 'bad');
  emit(S, 'raid', t, s.id);
}

function fleetStep(S: G) {
  const F = S.fleet;
  let left = 1; // days of travel this step
  while (left > 0 && F.path.length) {
    const next = F.path[0], t = sys(S, next);
    const speed = (laneOf(S, F.at, next) ? FLEET_SPEED.lane : FLEET_SPEED.off) / YEAR;
    const d = dist(F, t), need = d / speed;
    if (need <= left) {
      F.x = t.x; F.y = t.y; F.at = next; F.path.shift(); left -= need;
      if (!F.path.length) { note(S, `The fleet reached ${t.name}.`); emit(S, 'info', `The fleet reached ${t.name}.`, t.id); }
    } else {
      F.x += ((t.x - F.x) * left) / need; F.y += ((t.y - F.y) * left) / need; left = 0;
    }
  }
}

/** Under a colonization charter the holder founds colonies; under an open market both companies may, and free settlers come on their own. */
function foundings(S: G) {
  const free = () => S.sys.filter((s) => openWorld(S, s)), m = S.ind.colonies;
  if (m === 'state' || !free().length) return;
  for (const co of active(S)) {
    const may = (m === 'open' && CO[co].wants.includes('colonies')) || holder(S, 'colonies') === co, C = S.co[co];
    // Exclusive settlement rights attract outside investment. The house pools family capital.
    const backing = m === 'charter' ? CO[co].backing : 0;
    if (!may || C.cash < CO_COLONY_CASH - backing || S.voyages.some((v) => v.by === co && v.cargo.col) || rand(S) > 0.3) continue;
    const w = free().sort((a, b) => voyage(S, a.id) - voyage(S, b.id))[0];
    if (!w) return;
    const gate = !gateBlock(S, w.id, co); // a company that may light gateways sends one with its colonists
    C.cash -= CO_COLONY_COST - backing; launch(S, co, CO[co].home, w.id, { col: true, kit: false, gate });
    note(S, `${CO[co].name} is sending colonists${gate ? ' and a gateway' : ''} to ${w.name} for ${CO_COLONY_COST - backing} cr${backing ? ` plus ${backing} cr from investors` : ''}.`);
  }
  if (m === 'open' && S.day >= YEAR && free().length && rand(S) < SETTLER_CHANCE) {
    const f = free(), w = f[pickIndex(S, f.length)];
    launch(S, 'ind', 0, w.id, { col: true, kit: false, gate: false });
    note(S, `Free settlers have set out for ${w.name}, on their own, without a gateway.`);
  }
}

function monthly(S: G, E: Econ) {
  const m = S.co.mer;
  // Companies light gateways when the market is open, or when they hold the lane charter: one ship at a time each.
  for (const co of active(S)) {
    const C = S.co[co];
    if (CO[co].wants.includes('lanes') && mayLight(S, co) && S.day % CO[co].laneEvery === 0 && !S.voyages.some((v) => v.by === co && v.cargo.gate && !v.cargo.col)) {
      const c = bestGate(S, co, E);
      // A colonization charter holder saves for its next expedition once it is halfway there; until then it keeps building.
      const need = CO_COLONY_CASH - CO[co].backing;
      const saving = holder(S, 'colonies') === co && S.sys.some(s => openWorld(S, s)) && C.cash >= need / 2;
      const r = !saving && C.cash >= RELIGHT_COST + 30 ? bestRelight(S, co, E) : null;
      if (r) {
        C.cash -= RELIGHT_COST; addLane(S, { a: r.a, b: r.b, o: co });
        note(S, `${CO[co].short} relit the dark lane between ${sys(S, r.a).name} and ${sys(S, r.b).name}. ${beaconLit(S)}`);
      } else if (c && !saving && C.cash >= GATE_COST + 30) {
        C.cash -= GATE_COST; launch(S, co, CO[co].home, c.id, { col: false, kit: false, gate: true }, 30);
        note(S, `${CO[co].short} sent a gateway ship to ${sys(S, c.id).name}, to link it to ${sys(S, c.to).name}.`);
      }
    }
  }
  // A site reached by a lane gets developed: first by a company that owns a lane to it, otherwise by the richer one.
  const site = S.sys.find((s) => s.k === 'site' && !s.dev && S.lanes.some((l) => l.a === s.id || l.b === s.id));
  if (site) {
    const owns = (co: string) => (S.lanes.some((l) => l.o === co && (l.a === site.id || l.b === site.id)) ? 1 : 0);
    const co = active(S).sort((a, b) => owns(b) - owns(a) || S.co[b].cash - S.co[a].cash).find((c) => S.co[c].cash >= 80);
    if (co) { S.co[co].cash -= 80; site.dev = co; note(S, `${CO[co].short} opened ${site.res.toLowerCase()} works at ${site.name}.`); }
  }
  foundings(S);
  openOffices(S);
  // Charters coming to an end go on the desk.
  for (const k of Object.keys(S.charters) as IndKey[]) if (S.charters[k]!.until - S.day <= RENEW_NOTICE) addPetition(S, 'renew', { k });
  for (const b of [...S.bonds]) {
    if (b.due <= S.day && !S.pets.some((x) => x.type === 'bonds' && x.p.b === b.id)) rollOver(S, b.id); // overdue and unanswered: rolled over
    else if (b.due - S.day <= PETITION_DAYS) addPetition(S, 'bonds', { b: b.id });
  }
  if (holder(S, 'lanes') === 'mer' && S.day % 180 === 0 && m.toll < 35 && (m.op < 30 || lev(S) > 1.2) && S.lanes.some((l) => l.o === 'mer')) {
    m.toll += 5;
    addPetition(S, 'tollhike');
  }
  if (S.ind.lanes === 'open' && rand(S) < 0.5 / 12) {
 const r = bestRelight(S, 'ind', E), c = bestGate(S, 'ind', E);
    if (r) { addLane(S, { a: r.a, b: r.b, o: 'ind' }); note(S, `Independent haulers relit the dark lane between ${sys(S, r.a).name} and ${sys(S, r.b).name}. ${beaconLit(S)}`); }
    else if (c && !S.voyages.some((v) => v.by === 'ind' && v.cargo.gate)) { launch(S, 'ind', c.to, c.id, { col: false, kit: false, gate: true }, 30); note(S, `Independent haulers sent a gateway ship to ${sys(S, c.id).name}.`); }
  }
  governorTerms(S);
  demandsMonth(S);
  maybePetition(S);
}

function yearEnd(S: G) {
  investYear(S, econ(S)); // before the other governments' year, so money moved abroad is theirs to spend
  foreignYear(S);
  borderThreat(S);
  if (S.day % (4 * YEAR) === 0) {
    const partner = RIVALS.map(id => S.neighbours[id]).filter(g => !g.treaty && g.relations >= pactThreshold && !S.flags['asked_' + g.id])
      .sort((a, b) => b.relations - a.relations)[0];
    if (partner) {
      S.flags['asked_' + partner.id] = 1;
      addPetition(S, 'treaty', { realm: partner.id });
    }
  }
  localProjects(S);
  S.auth = clamp(S.auth + sumP(authPress(S)), 0, AUTH_MAX);
  politicsYear(S);
  demandsYear(S);
  migrationYear(S);
  courtsYear(S);
  mintYear(S);
  for (const P of Object.values(S.progs)) if (P!.run === 'bureau') P!.over *= 1 + PROG_CREEP; // bureaucratic creep: only a state bureau grows by itself
  settleSpending(S);
  for (const P of Object.values(S.progs)) delete P!.bonus; // last year's extra funding is spent
  const unspent = S.budget - S.spent;
  if (unspent > 0) { const t = overflow(S, unspent); if (t) note(S, t); }
  let nb = S.acc.rev - S.acc.cost - S.adv * 1.3;
  S.lastRev = S.acc.rev;
  if (nb < 0) nb += emergencyAid(S, -nb);
  if (nb < 0) { const d = Math.min(S.reserve, -nb); S.reserve -= d; nb += d; if (d > 0) note(S, `Costs exceeded revenue; ${Math.round(d)} cr drawn from the reserve.`, 'bad'); }
  if (nb < 0) {
    const loan = creditFrozen(S) ? 0 : Math.min(-nb, Math.max(0, S.co.mer.cash));
    if (loan) {
      S.debt += loan; S.co.mer.cash -= loan; nb += loan;
      note(S, `Emergency borrowing from Meridian: ${Math.round(loan)} cr.`, 'bad');
    }
    // Unpaid suppliers receive a claim on the treasury. No cash enters the budget.
    if (nb < 0) {
      const rate = bondRate(S) + 0.05;
      S.bonds.push({ id: S.pid++, amt: -nb, day: S.day, due: S.day + BOND_YEARS * YEAR, rate });
      S.flags.unpaid = Math.floor(S.day / YEAR); // the lane crews went unpaid too
      note(S, `Meridian could not cover the deficit. Suppliers took ${Math.round(-nb)} cr of emergency bonds at ${(100 * rate).toFixed(1)}% (market rate plus 5 points).`, 'bad');
      nb = 0;
    }
  }
  note(S, `Year ${yearOf(S) - 1} closed. Revenue ${Math.round(S.acc.rev)} cr, costs ${Math.round(S.acc.cost)} cr. New budget: ${Math.round(nb)} cr.`);
  S.budget = Math.round(nb); S.spent = 0; S.adv = 0; S.acc = { rev: 0, cost: 0, tariffDays: {} };
  laneYear(S);
  S.hist.push(score(S).score);
  checkOver(S);
  emit(S, 'year', `Year ${yearOf(S)} begins. Budget: ${S.budget} cr.`);
}

export function checkOver(S: G) {
  const sec = cols(S).filter((c) => c.sec).length, st = score(S);
  if (sec >= 2) S.over = { t: 'The cluster breaks apart', x: 'Two colonies have gone their own way. The Hearth government survives, but it no longer governs a cluster.', st };
  else if (S.debt > 300 && S.debt > 4 * S.lastRev) S.over = { t: 'Company rule', x: 'Your debts to Meridian now dwarf your revenue. Its board takes over the treasury "temporarily". You keep your title.', st };
  else if (S.day >= S.years * YEAR) S.over = { t: `${S.years} years governed`, x: `You held the cluster together for ${S.years} years. Here is the state you hand to your successor.`, st };
}
