// Scripted players used by the balance check and tests. Each bot acts once a
// month of game time. They are deliberately simple: the point is to catch a
// single strategy becoming dominant, not to play well. Like the player, they act only through commands (run).
import { fullness, met, target, type AskKind, thrives, settlersBlock, SETTLERS, type Settlers, type Sys, integrateBlock, armsTerms, declare, econ, fleetAt, forces, invadeBlock, mayImpose, relPress,
  avail, openWorld, totalDebt, gateBlock, GATE_COST, BOND_BLOCK, bondRoom, chartersOf, colonyCost, OST_LOAN, ostRefusal, PROG, voyage, active, deliverBlock, deliverCost, deliverers, deliveryEff, reviewBlock, REVIEW_AUTH, type ProgKey, newGame, advance, rivals, challenger, run, score, YEAR, EMPIRES, RIVALS, foreignColonies, outlook, type Rival, type CoId, type GameState, type IndKey, type Petition, type Trait, type Rung,
} from '../src/sim';

export type Bot = (S: GameState) => void;

/** Establish a program once there is authority to spare. */
const program = (S: GameState, p: ProgKey) => { if (!S.progs[p] && S.auth >= PROG[p].est + 20) run(S, { type: 'establish', p }); };
/** Hand a program to the company that does that work best, once there is authority to spare. */
const contract = (S: GameState, p: ProgKey) => {
  const P = S.progs[p];
  if (!P || P.run !== 'bureau' || S.auth < deliverCost(p) + 20) return;
  const best = deliverers(S, p).filter((by) => by !== 'bureau' && by !== 'grants' && !deliverBlock(S, p, by)).sort((a, b) => deliveryEff(p, b) - deliveryEff(p, a))[0];
  if (best && deliveryEff(p, best) >= 0.85) run(S, { type: 'deliver', p, by: best });
};
/** Review every program's bureau when it may, keeping some authority in hand. */
const reviews = (S: GameState) => { for (const p of Object.keys(S.progs) as ProgKey[]) if (S.auth >= REVIEW_AUTH + 20 && !reviewBlock(S, p) && S.progs[p]!.over >= 9) run(S, { type: 'review', p }); };
/**
 * Found colonies on unsettled worlds, up to `max`, one expedition at a time. Raises the money from the reserve,
 * then treasury bonds, then House Ostrevan, then Meridian.
 */
/** Who a bot sends: the Adapted where they thrive; otherwise Antari volunteers if `antari` and House Ostrevan will send them; otherwise humans. */
const settlersFor = (S: GameState, s: Sys, antari: boolean): Settlers =>
  thrives(s.wt, { race: 'human', vars: ['adapted'], share: 1 }) ? 'adapted' : antari && !settlersBlock(S, 'antari') ? 'antari' : 'human';
const settle = (S: GameState, max: number, claims = false, pick?: (s: Sys) => Settlers) => {
  const founded = S.sys.filter((s) => s.found >= 0 && s.by === 'state').length;
  if (founded >= max || S.voyages.some((v) => v.by === 'state' && v.cargo.col)) return;
  const to = S.sys.filter((s) => (claims ? openWorld(S, s) : s.k === 'wild' && s.found < 0)).sort((a, b) => voyage(S, a.id) - voyage(S, b.id))[0];
  if (!to) return;
  const who = pick?.(to) ?? 'human', need = () => colonyCost(S) + SETTLERS[who].extra + GATE_COST - avail(S);
  if (Math.floor(S.reserve) + bondRoom(S) + (ostRefusal(S) ? 0 : OST_LOAN) + 300 < need()) return;
  while (need() > 0 && S.reserve >= 1) run(S, { type: 'draw' });
  while (need() > 0 && bondRoom(S) >= BOND_BLOCK) run(S, { type: 'bonds' });
  if (need() > 0 && !ostRefusal(S)) run(S, { type: 'ostLoan' });
  for (let i = 0; i < 3 && need() > 0; i++) run(S, { type: 'loan' });
  run(S, { type: 'colonize', id: to.id, who });
};
/** Open these markets as soon as there is the authority, keep them open (decline charter offers), and otherwise answer yes. */
const opener = (S: GameState, ks: IndKey[]) => {
  meetDemands(S, ['ships', 'tariff', 'open', 'homerule', 'head', 'relief', 'debt']);
  for (const k of ks) if (S.ind[k] !== 'open') run(S, { type: 'industry', k, mode: 'open' });
  answerAll(S, (t) => (t === 'charter' ? 1 : t === 'renew' ? 2 : (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 6) ? 1 : 0), 'autonomist');
  if (avail(S) >= 42 && S.fleet.ships.length < 6) run(S, { type: 'commission' });
};
const lowest = (S: GameState) => S.sys.filter((s) => s.k === 'col' && !s.sec && !s.unaligned).sort((a, b) => a.gw - b.gw)[0];
/** Meet the blocs' demands that fit the bot's strategy, when it can afford to; ignore the rest. */
const meetDemands = (S: GameState, will: AskKind[]) => {
  for (const d of S.demands) {
    if (!will.includes(d.k) || met(S, d)) continue;
    const ks = Object.keys(S.ind) as IndKey[], cols = S.sys.filter((c) => c.k === 'col' && !c.sec && !c.unaligned && c.owner === S.player);
    if (d.k === 'ships' && avail(S) >= 70) run(S, { type: 'commission' });
    if (d.k === 'program') { const p = (Object.keys(PROG) as ProgKey[]).filter((k) => !S.progs[k]).sort((a, b) => PROG[a].est - PROG[b].est)[0]; if (p && S.auth >= PROG[p].est + 10) run(S, { type: 'establish', p }); }
    if (d.k === 'relief' && S.auth >= PROG.welfare.est + 10) run(S, { type: 'establish', p: 'welfare' });
    if (d.k === 'monopoly') { const k = ks.find((x) => S.ind[x] !== 'state'); if (k) run(S, { type: 'industry', k, mode: 'state' }); }
    if (d.k === 'open') { const k = ks.find((x) => S.ind[x] === 'state'); if (k) run(S, { type: 'industry', k, mode: 'open' }); }
    if (d.k === 'head') for (const c of cols) if (c.imp.head) run(S, { type: 'impose', id: c.id, o: 'head' });
    if (d.k === 'debt' && avail(S) >= 40) run(S, { type: 'repay' });
    if (d.k === 'tariff') run(S, { type: 'rate', which: 'tariff', v: target(d.k, d.at) });
    if (d.k === 'homerule') { const c = cols.filter((x) => x.rung === 'chartered').sort((a, b) => a.gw - b.gw)[0]; if (c) run(S, { type: 'loosen', id: c.id }); }
  }
};
/** Answer every petition. When a governor's term ends, a bot with a preferred kind of governor appoints that candidate
 *  if there is one, and otherwise keeps the governor (the first option). */
const answerAll = (S: GameState, pick: (type: string, P: Petition) => number, gov?: Trait) => {
  for (const P of [...S.pets]) {
    const i = P.type === 'term' ? (gov ? (P.p.cands ?? []).findIndex((x) => x.trait === gov) + 1 : 0) : pick(P.type, P);
    run(S, { type: 'answer', id: P.id, i });
  }
};

export const BOTS: Record<string, Bot> = {
  /** Does nothing. Should lose. */
  passive: () => {},

  /** Says yes to everything, buys some ships, props up the unhappiest colony, funds colonial relief. Ends up chartering. */
  charterer: (S) => {
    meetDemands(S, ['ships', 'program', 'relief', 'head', 'debt', 'tariff', 'homerule']);
    program(S, 'welfare');
    contract(S, 'welfare'); // and hands it to a company to run
    if (S.emig !== 'recruit' && S.auth >= 30) run(S, { type: 'emigration', to: 'recruit' });
    answerAll(S, (t) => (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 8) ? 1 : 0, 'mercantile');
    const low = lowest(S);
    if (low && low.gw < 45 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 8) run(S, { type: 'commission' });
  },

  /** Keeps every monopoly, builds its own lanes, refuses Meridian, hunts pirates, funds industrialisation. */
  statist: (S) => {
    meetDemands(S, ['ships', 'monopoly']);
    program(S, 'industry');
    if (S.progs.industry && S.lastRev > 350) program(S, 'revenue'); // then, once there is revenue worth guarding, a revenue service
    reviews(S); // and keeps its bureaus lean
    if (S.cotax !== 20) run(S, { type: 'rate', which: 'cotax', v: 20 }); // and taxes the companies' profits, which the Chancery likes to collect
    if (S.comms !== 'censor' && S.auth >= 40) run(S, { type: 'comms', to: 'censor' }); // runs the relays itself
    if (S.mint !== 'state' && S.comms === 'censor' && S.auth >= 40) run(S, { type: 'mint', to: 'state' }); // and the mint
    if (S.fuel !== 'state' && S.mint === 'state' && S.auth >= 40) run(S, { type: 'fuel', to: 'state' }); // and the fuel depots
    if (S.mint === 'state' && S.budget - S.spent < 30 && S.infl < 4) run(S, { type: 'print' }); // printing a little when the year's budget runs low
    // Refuses home rule, unless the colony is close to rebelling: a hard line, not a blind one.
    answerAll(S, (t, P) => (t === 'autonomy' ? (S.sys[P.p.c!].gw < 35 ? 0 : 1) : ['charter', 'loan', 'freeport', 'council', 'tariffcut', 'precedence'].includes(t) ? 1 : 0), 'loyalist');
    // Lights its own gateways, one ship at a time: the colonies first, then the resource sites.
    const next = [2, 3, 5, 7, 6, 8].find((id) => !gateBlock(S, id));
    if (next !== undefined && !S.voyages.some((v) => v.by === 'state' && !v.cargo.col) && avail(S) >= GATE_COST) run(S, { type: 'gateway', id: next });
    const low = lowest(S);
    if (low && low.gw < 40 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 9) run(S, { type: 'commission' });
    const willing = S.sys.find((c) => c.k === 'col' && !c.sec && !c.unaligned && !integrateBlock(S, c)); // brings willing colonies closer in
    if (willing && S.auth >= 50) run(S, { type: 'integrate', id: willing.id });
    const brink = S.sys.find((c) => c.k === 'col' && !c.sec && !c.unaligned && c.gw < 20 && c.rung === 'chartered'); // rather home rule than secession
    if (brink) run(S, { type: 'loosen', id: brink.id });
    const F = S.fleet;
    if (!F.path.length) {
      if (F.at === 9) { if (S.pir.str >= 2) run(S, { type: 'assault' }); else run(S, { type: 'fleet', to: 0 }); }
      else if (F.ships.length >= 7 && S.pir.str > 4) run(S, { type: 'fleet', to: 9 });
    }
  },

  /**
   * Opens every market as soon as it has the authority, keeps them open (declines charter offers), and otherwise answers
   * yes. Once every market is open, grants a constitution: the merchants and the colonies' deputies back an open realm.
   */
  liberal: (S) => {
    opener(S, ['ships', 'arms', 'lanes', 'colonies']);
    if (S.emig !== 'free' && Object.values(S.ind).every((m) => m === 'open')) run(S, { type: 'emigration', to: 'free' }); // and lets people move freely
    if (S.comms !== 'free' && S.emig === 'free' && S.auth >= 30) run(S, { type: 'comms', to: 'free' }); // and the news
    if (S.mint !== 'open' && S.comms === 'free' && S.auth >= 30) run(S, { type: 'mint', to: 'open' }); // and the banks
    if (S.fuel !== 'open' && S.mint === 'open' && S.regime.type === 'assembly' && S.auth >= 30) run(S, { type: 'fuel', to: 'open' }); // and, once the assembly sits, fuel
    if (S.regime.type === 'monarchy' && Object.values(S.ind).every((m) => m === 'open') && S.auth >= 60) run(S, { type: 'reform' });
    if (S.cotax !== 10) run(S, { type: 'rate', which: 'cotax', v: 10 }); // the open economy pays its way through a modest profits tax
    if (S.regime.type === 'assembly') { program(S, 'trade'); contract(S, 'trade'); } // once the assembly sits, a board of trade run by whichever company does it best
  },

  /** Opens the trade markets like the liberal, keeps colonization in state hands, and borrows to found two colonies as early as it can. */
  settler: (S) => {
    opener(S, ['ships', 'arms', 'lanes']);
    program(S, 'settlement'); // a settlement office makes its expeditions cheaper
    settle(S, 2, false, (s) => settlersFor(S, s, true)); // the Adapted for hard ground, Antari volunteers elsewhere when Ostrevan will send them
  },

  /**
   * Grows as fast as it can: opens every market, colonization too, so companies and free settlers found colonies
   * alongside its own; founds colonies on the frontier and then on other empires' claims within reach, while its debts
   * stay below a year's revenue; puts unspent budget toward debt; and invites free settlements to join.
   */
  expander: (S) => {
    opener(S, ['ships', 'arms', 'lanes', 'colonies']);
    if (S.emig !== 'recruit' && S.auth >= 30) run(S, { type: 'emigration', to: 'recruit' }); // companies ship the unhappy to the frontier
    if (S.overflow !== 'debt') run(S, { type: 'overflow', to: 'debt' });
    if (totalDebt(S) < S.lastRev) settle(S, 99, true, (s) => settlersFor(S, s, true)); // the Adapted for hard ground, Antari volunteers elsewhere when Ostrevan will send them
    const free = S.sys.find((s) => s.unaligned && !s.sec); // and invites free settlements to join
    if (free && !S.pets.some((p) => p.type === 'accession')) run(S, { type: 'accession', id: free.id });
    const low = lowest(S);
    if (low && low.gw < 40 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    program(S, 'bank'); // a development bank for the colonies that fall behind, run by the colonies themselves
    if (S.progs.bank?.run === 'bureau' && S.auth >= 35) run(S, { type: 'deliver', p: 'bank', by: 'grants' });
  },

  /**
   * Plays the two companies against each other: splits the charters between them, gives a charter that comes up
   * for renewal to the rival when the holder has more than its share, and refuses Meridian's political demands.
   */
  broker: (S) => {
    meetDemands(S, ['ships', 'debt', 'tariff', 'program']);
    const n = (co: CoId) => chartersOf(S, co).length;
    answerAll(S, (t, P) => {
      const fewest = (co: CoId) => Math.min(...rivals(co).map(n));
      if (t === 'charter') return n(P.p.co ?? 'mer') <= fewest(P.p.co ?? 'mer') ? 0 : 1;
      if (t === 'renew') {
        const k = P.p.k as IndKey, co = S.charters[k]?.co;
        return co && n(co) > fewest(co) && challenger(S, k, co)?.ok ? 1 : 0;
      }
      if (t === 'council' || t === 'tariffcut') return 1;
      return (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 8) ? 1 : 0;
    }, 'mercantile');
    if (S.ind.ships === 'state') run(S, { type: 'charter', k: 'ships', co: 'mer' });
    if (S.ind.arms === 'state') run(S, { type: 'charter', k: 'arms', co: 'ost' });
    const low = lowest(S);
    if (low && low.gw < 45 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 8) run(S, { type: 'commission' });
  },

  /** Squeezes everyone: high tariff, head tax and levy everywhere, refuses relief. Should lose or score badly. */
  greedy: (S) => {
    if (S.tariff !== 25) run(S, { type: 'rate', which: 'tariff', v: 25 });
    if (S.overflow !== 'reserve') run(S, { type: 'overflow', to: 'reserve' }); // no relief, even from leftovers
    for (const c of S.sys) if (c.k === 'col' && !c.sec && !c.unaligned) for (const o of ['head', 'levy'] as const) if (!c.imp[o]) run(S, { type: 'impose', id: c.id, o });
    answerAll(S, (t) => (t === 'exempt' ? 2 : t === 'repudiate' ? 1 : t === 'aid' ? 1 : 0));
  },
};

export function playGame(bot: Bot, seed: number) {
  const S = newGame(seed);
  // Moves on the ladder of autonomy, seen month by month: toward home rule (down) and toward the core (up).
  const rung: Record<number, Rung> = {}, ladder = { down: 0, up: 0 };
  // Phase 6: every war, its stated cause, and whether it ended in a peace.
  const wars = { started: 0, caused: 0, ended: 0, peace: 0, causes: [] as string[] };
  let inWar = false;
  // Finance and programs: the most cash any company held at a year's end after the first five years, and what the profits tax raised against all revenue.
  const fin = { hoard: 0, cotax: 0, rev: 0 };
  // Politics, colonies and population: colony goodwill month by month (and how often it is below 30), leader changes,
  // bloc demands raised, met and failed, governors' terms ended (and whether the governor stayed), the fullest any of
  // your worlds became, people who moved seeking room, and the people grown in your realm.
  const pol = { gw: 0, months: 0, low: 0, leaders: 0, raised: 0, met: 0, failed: 0, terms: 0, kept: 0, full: 0, room: 0, pop0: 0, pop: 0, settlers: {} as Partial<Record<Settlers, number>> };
  const own = () => S.sys.filter((c) => c.owner === S.player && !c.sec);
  pol.pop0 = own().reduce((a, c) => a + c.pop, 0);
  const govs: Record<number, { name: string; term: number }> = {};
  const sailed = new Set<number>();
  let leader = S.regime.leader.name, seen = S.day;
  while (!S.over) {
    bot(S);
    for (const v of S.voyages) if (v.by === 'state' && v.cargo.col && !sailed.has(v.id)) { sailed.add(v.id); const w = v.cargo.who ?? 'human'; pol.settlers[w] = (pol.settlers[w] ?? 0) + 1; }
    advance(S, 30);
    S.events.length = 0;
    const E = econ(S);
    fin.cotax += E.rev.cotax; fin.rev += E.revT;
    if (S.day % YEAR === 0 && S.day > 5 * YEAR) fin.hoard = Math.max(fin.hoard, ...active(S).map((co) => S.co[co].cash));
    if (S.war && !inWar) { wars.started++; if (S.war.cause[0]) { wars.caused++; wars.causes.push(S.war.cause[0]); } }
    if (!S.war && inWar) { wars.ended++; if (S.log.some((l) => S.day - l.day <= 30 && /^Peace with|sues for peace/.test(l.t))) wars.peace++; }
    inWar = !!S.war;
    for (const c of S.sys) if (c.k === 'col' && !c.sec && !c.unaligned) {
      const was = rung[c.id];
      if (was && was !== c.rung) ladder[RANK[c.rung] > RANK[was] ? 'down' : 'up']++;
      rung[c.id] = c.rung;
      pol.gw += c.gw; pol.months++; if (c.gw < 30) pol.low++;
      const g = govs[c.id];
      if (g && c.gov.term > g.term) { pol.terms++; if (c.gov.name === g.name) pol.kept++; }
      govs[c.id] = { name: c.gov.name, term: c.gov.term };
    }
    if (S.regime.leader.name !== leader) { pol.leaders++; leader = S.regime.leader.name; }
    for (const l of S.log) {
      if (l.day <= seen) break;
      if (/^(The )?[\w ]+ demands?: /.test(l.t)) pol.raised++;
      else if (/ got what .* demanded/.test(l.t)) pol.met++;
      else if (/^You did not meet .* demand/.test(l.t)) pol.failed++;
    }
    seen = S.day;
    for (const c of own()) pol.full = Math.max(pol.full, fullness(c));
    if (S.day % YEAR === 0) pol.room += S.migr.room;
  }
  pol.pop = own().reduce((a, c) => a + c.pop, 0);

  const progs = (Object.keys(S.progs) as ProgKey[]).map((k) => ({ k, run: S.progs[k]!.run }));
  return { result: S.over!.t, ...score(S), years: Math.round(S.day / YEAR), worlds: S.sys.filter((s) => s.owner === S.player).length, colonies: S.ind.colonies, gov: S.regime.type, ladder, wars, fin: { ...fin, progs }, pol };
}
/**
 * Phase 5: a century of the other empires, while a viable bot (the settler) governs yours. For each empire: worlds and
 * people at the start and the end, its fleet against the patrol it wants, the lowest its cash fell, and the policies it chose.
 */
export function playCentury(seed: number) {
  const S = newGame(seed);
  S.years = 100;
  const size = (id: Rival) => { const W = foreignColonies(S, id); return { worlds: W.length, pop: W.reduce((a, w) => a + w.pop, 0) }; };
  const start = Object.fromEntries(RIVALS.map((id) => [id, size(id)])) as Record<Rival, { worlds: number; pop: number }>;
  const low = Object.fromEntries(RIVALS.map((id) => [id, Infinity])) as Record<Rival, number>;
  const policies = Object.fromEntries(RIVALS.map((id) => [id, new Set<string>()])) as Record<Rival, Set<string>>;
  const settled = Object.fromEntries(RIVALS.map((id) => [id, 0])) as Record<Rival, number>; // year ends in a row with all its claims settled
  while (!S.over) {
    BOTS.settler(S); advance(S, 30); S.events.length = 0;
    for (const id of RIVALS) { low[id] = Math.min(low[id], S.neighbours[id].cash); policies[id].add(S.neighbours[id].policy); }
    if (S.day % YEAR === 0) for (const id of RIVALS) settled[id] = S.neighbours[id].decision.includes('All its claims are settled') ? settled[id] + 1 : 0;
  }
  return {
    S, years: Math.round(S.day / YEAR),
    empires: RIVALS.map((id) => {
      const end = size(id), g = S.neighbours[id];
      return { id, ships: EMPIRES[id].ind.ships, mint: EMPIRES[id].ind.mint, start: start[id], end, fleet: g.ships, patrol: outlook(id).patrol, low: low[id], policies: [...policies[id]], relations: g.relations, decision: g.decision, settled: settled[id] };
    }),
  };
}

/** Rungs from the most governed to the least; a puppet counts as most governed. */
const RANK: Record<Rung, number> = { puppet: 0, core: 0, chartered: 1, autonomous: 2, protectorate: 3 };

/**
 * Phase 6: the ways of raising forces for a war, each given the same war chest. After six years of the settler's
 * government, an angry neighbour goes to war. The defender sends the navy to the front, as anyone would, and then
 * raises forces its own way: more warships, levies on every colony that will bear one, company fleets, or mercenaries.
 * The scenario opens the arms market so that mercenaries are for hire. Returns the odds at the first battle, whether
 * the war was won, what was spent and what it did to goodwill, or null if that neighbour can't go to war.
 */
export const WAYS = ['none', 'navy', 'levies', 'company', 'mercs'] as const;
export type Way = (typeof WAYS)[number];
export const WAR_CHEST = 140;
export function warStart(seed: number) {
  const S = newGame(seed);
  while (S.day < 6 * YEAR) { BOTS.settler(S); advance(S, 30); S.events.length = 0; }
  return JSON.stringify(S);
}
export function playWar(start: string, way: Way, enemy: Rival) {
  const S = JSON.parse(start) as GameState, g = S.neighbours[enemy];
  S.ind.arms = 'open'; delete S.charters.arms; S.reserve += WAR_CHEST;
  Object.assign(g, { relations: 10, treaty: false, nap: false, ships: Math.max(g.ships, 6), cash: Math.max(g.cash, 100) });
  delete S.flags['peace_' + enemy]; delete S.flags['napEnd_' + enemy];
  if (declare(S, enemy, true) || !S.war) return null;
  const before = avail(S), gw = () => { const L = S.sys.filter((c) => c.k === 'col' && !c.sec && !c.unaligned); return L.reduce((a, c) => a + c.gw, 0) / Math.max(1, L.length); }, gw0 = gw();
  run(S, { type: 'fleet', to: S.war.front });
  if (way === 'navy') while (before - avail(S) + armsTerms(S).c <= WAR_CHEST && avail(S) >= armsTerms(S).c) run(S, { type: 'commission' });
  if (way === 'levies') for (const c of S.sys) if (c.k === 'col' && !c.sec && !c.unaligned && !c.imp.levy && mayImpose(c, 'levy')) run(S, { type: 'impose', id: c.id, o: 'levy' });
  if (way === 'company') for (const co of ['mer', 'ost'] as CoId[]) run(S, { type: 'escort', co });
  if (way === 'mercs') run(S, { type: 'mercs' });
  const cost = before - avail(S);
  advance(S, S.war.battle - S.day - 1);
  const odds = S.war ? forces(S, S.war).odds : 0;
  for (let i = 0; i < 6 * 12 && S.war && !S.over; i++) advance(S, 30);
  return { odds, won: S.log.some((l) => /sues for peace/.test(l.t)), cost, gw: gw() - gw0 };
}

/**
 * Phase 6: a conquest and twenty years of holding it. After six years of the settler's government a war breaks out;
 * the navy, with mercenaries enough to win, takes the nearest enemy world it can reach and the beaten enemy cedes
 * it. Then the realm is left alone for twenty years, the garrison kept. Returns what the world paid (tribute and
 * duties), what its garrison cost, whether its old owner went to war to take it back, and whether it broke away.
 */
export function playConquest(seed: number) {
  const S = JSON.parse(warStart(seed)) as GameState;
  for (const id of RIVALS) {
    const g = S.neighbours[id];
    Object.assign(g, { treaty: false, nap: false });
    delete S.flags['peace_' + id]; delete S.flags['napEnd_' + id];
    if (declare(S, id, true) || !S.war) continue;
    const t = S.sys.filter((s) => s.k === 'foreign' && s.owner === id && s.pop > 0 && !invadeBlock(S, s.id))[0];
    if (t) break;
    S.war = null;
  }
  const w = S.war, t = w && S.sys.find((s) => s.k === 'foreign' && s.owner === w.enemy && s.pop > 0 && !invadeBlock(S, s.id));
  if (!w || !t) return null;
  const enemy = w.enemy;
  run(S, { type: 'fleet', to: t.id });
  while (S.war && fleetAt(S) !== t.id) advance(S, 10);
  S.mercs = { str: 100, until: S.day + 2 * YEAR }; // enough to win: the scenario is about holding the world, not taking it
  if (S.war) S.war.battle = Math.max(S.day + 1, S.war.battle);
  while (S.war) { advance(S, 10); if (S.war && S.war.held.includes(t.id)) S.neighbours[enemy].ships = 0; }
  const P = S.pets.find((p) => p.type === 'peace' && p.p.ids?.includes(t.id));
  if (!P) return null;
  run(S, { type: 'answer', id: P.id, i: 3 });
  run(S, { type: 'fleet', to: 0 });
  S.mercs = { str: 0, until: 0 };
  const c = S.sys[t.id];
  let paid = 0, garrison = 0, revenge = false, grudge = 0;
  for (let m = 0; m < 20 * 12 && !S.over; m++) {
    advance(S, 30); S.events.length = 0;
    const E = econ(S);
    if (!c.sec) { paid += (E.rm[c.id] ?? 0) / 12; garrison += E.cost.garrison / 12; }
    const war = S.war as GameState['war'];
    if (war?.enemy === enemy && war.cause.some((x) => x.includes(c.name))) revenge = true;
    if (!c.sec && relPress(S, S.neighbours[enemy]).some((p) => p.t.startsWith(`You hold ${c.name}`))) grudge++;
  }
  return { world: c.name, enemy, pop: Math.round(c.pop * 10) / 10, gw: Math.round(c.gw), paid: Math.round(paid), garrison: Math.round(garrison), revenge, lost: c.sec, grudgeYears: Math.round(grudge / 12) };
}
