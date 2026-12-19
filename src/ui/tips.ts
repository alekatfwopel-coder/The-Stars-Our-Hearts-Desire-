// Tooltip content. Every tooltip is named by a key on the element it explains (data-tip="..."):
//   t:<term>   a glossary entry, e.g. t:goodwill
//   world:<id>, gw:<id>, op:<co>, weight:<co>, sys:<id>, ind:<k>, neg:<id>, gov:<id>, rev:<k>, cost:<k>,
//   grp:<id>-<n> (a people on a world), bloc:<id>, leader, emp:<empire>, prog:<k>, deliver:<k>-<who>, review:<k>, auth, budget, reserve, debt, mer-debt, credit, pir, fleet   live breakdowns from the simulation
// Terms inside a tooltip are themselves tooltips, so the player can follow an explanation as deep as they like.
// Pure functions of the state, like view.ts; the behaviour (hover, lock, nesting) lives in tooltip.ts.
import {
  WORLDS, fit, roomFactor, SETTLERS, DEMAND_CHANCE, DEMAND_GAP, DEMAND_YEARS, DEMAND_SUPPORT, DEMAND_AUTH, askNow, askText, demandOf, met, GOV_TERM_MIN, GOV_TERM_MAX, PICK_GW, PICK_CONSENT, PICK_OP, PICK_CHANCERY, PICK_GIFT, crowdPress, seekers, CROWD_AT, CROWD_K, CROWD_MAX, PULL_FROM, PULL_MAX, PULL_GAP, PULL_GW, ARRIVAL, INVEST_RESERVE, INVEST_OP, FLIGHT_OP, INVEST_PROD, FLIGHT_SHARE, surplus, investWhere, investTargets, reserveOf, COTAX_MAX, COTAX_FREE, active, avoided, avoidPress, taxable, econ, AUTH_COST, AUTH_MAX, CHARTER_YEARS, PROG, PROG_CREEP, PROG_OVER, PROG_RAMP, CONTRACT_MARGIN, CONTRACT_OP, GRANT_OVER, GRANT_EFF, REVIEW_AUTH, REVIEW_YEARS, REVIEW_MEMORY, abolishCost, fundingAt, progE, progFunding, progMaturity, progMult, progOver, deliverBlock, deliverCost, deliveryEff, deliveryName, reviewBlock, isCo, type Delivery, CO, COS, IND, IND_INFO, LOCK_YEARS, MODE_LABEL, OBL, PETITION_DAYS, TRAIT, armsTerms, authPress,
  avail, bid, changeCost, coPress, consentPress, consentParts, consentTarget, AGE_POP, AGE_YEARS, AGE_FAR, AGE_FAR_K, AGE_MAX, AGE_FLOOR, AGE_GW_K, FAR_FROM, FAR_K, FAR_MAX, PROSPER_K, PROSPER_MAX, OVERFLOW, patrolReport, fleetStr, hullStr, imposed, lev, levyStr, mercStr, militia, negChance, negPress, pirPress,
  powerPress, pressures, rate, score, standing, ratePress, sumP, sys, FOUNDER, BOND_BLOCK, BOND_YEARS, COLONISTS, COLONY_COST, colonyCost, COLONY_SUPPORT, COLONY_SUPPORT_YEARS, voyage, DEFAULT_YEARS, OST_LOAN, OST_MIN_OP, OST_YEARS, bondRate, creditPress, debtService, ostRate, totalDebt,
  ARMS_WAR, WAR_WARN, WEARY_BASE, WEARY_YEAR, WEARY_MAX, FUEL, FUEL_COST, TRIBUTE, TRIBUTE_GARRISON, CONQUERED_GW, GARRISON_COST, GARRISON_STR, HELD_GRUDGE, REACH, RULE_FADE, RULE_GRIEF, TAKEN_GRUDGE, ESCORT_COST, ESCORT_OP, ESCORT_QUIT, LEVY_FAR, LEVY_HOME, LEVY_NEAR, forces, type ForceKind,
  upkeep, laneTolls, yearsLeft, LANE_UPKEEP, DECAY, HAUL_TRADE, RELIGHT_COST,
  COMMS, COMMS_COST, MINT, MINT_COST,
  EMIG, EMIG_COST, LEAN_K, LEAVE_BELOW, LEAVE_MAX,
  RUNGS, INTEGRATE_COST, INTEGRATE_GW, INTEGRATE_CONSENT,
  BLOCS, GOV_TYPES, COUP_BELOW, COUP_CHANCE, REFORM_COST, REVOLT_BELOW, TERM, age, blocAuth, blocPress, deathChance, reignYears, type BlocId,
  RACES, VARIANTS, groupName, groupSize, mood, moodPress,
  BRANCHES, HOME_OF, abroadPress, branchIncome,
  RETALIATE, foreignTariff, tariffFactor, tariffOnYou, tariffParts,
  PAIRS, TIE_BREAK, TIE_PACT, borders, tie, tieBase, tieIncome, tiePress,
  EMPIRES, midName, foreignColonies, foreignWorld, outlook, relPress, POLICY, YEAR, GATE_COST, KIT_COST, KIT_SUPPORT_YEARS, OWNER_NAME,
  type CoId, type EmpId, type Econ, type GameState, type IndKey, type Pressure, type ProgKey, type Rival,
} from '../sim';
import { esc } from './view';

/** Glossary: title, then text. Terms in the text are linked automatically (see lk). */
const TERMS: Record<string, [string, string]> = {
  nap: ['Non-aggression pact', 'A promise that neither side will challenge the other. It needs 45 relations and 5 authority, and adds half a point of relations a year. A government that distrusts you does not arm against you while it lasts. Either side may end it, but only after a year\'s notice: you by giving notice (−10 relations), a government when its relations with you fall below 20. Neighbouring governments sign pacts with each other at 45; a pact replaces the friction of a shared border.'],
  lane_access: ['Lane access', 'Lets a trade partner\'s merchants use your lanes. It needs a trade treaty and 50 relations, and adds half a point of relations a year. Their tolls go to whoever runs your lanes: your treasury under a state monopoly, the charter holder (who likes it) under a charter, the haulers under an open market. Leaving the trade treaty closes the lanes too.'],
  war: ['Border war', 'At 15 relations or less, a neighbour with four ships and 60 cr goes to war (the Khlalomn Choirs never start a war); you are warned from 25. It goes to war over its grievances: the standing causes that lower its relations with you, and the wrongs it remembers from the last ten years (a settled claim, a treaty or pact you left, lanes you closed, a war it lost). The nearest member port faces battle in a year, then every 180 days. Your share of combined strength is your chance of victory. Win twice or destroy its fleet and it sues for peace: you choose reparations (up to 150 cr), its tariff on your goods waived for ten years, or a generous peace (relations 50 and a non-aggression pact, and nothing for it to remember). The first two it remembers. Lose twice, or concede, and it exacts its terms: if your tariff was a grievance, your tariff is capped at 10% for five years; otherwise 40 cr a year for three years. You can make peace without terms while it is not winning and not favoured in the next battle. A truce follows for five years. Each force at the front has its own commander: the navy fights only where you send it, levied crews fight hardest at home, company fleets will not fight the company\'s customers, and mercenaries go over to the enemy if your treasury is in arrears.'],
  conquest: ['Conquest', `In wartime the navy can carry the war to a settled world of the enemy (not its capital) within ${REACH} of a world you hold. The next battle is then an assault there: the navy, its crews and your mercenaries against the enemy fleet and the world's own people, who defend it at a tenth of their millions. Company fleets guard your port and do not invade. Take it, and you hold it until the peace; win the war and the enemy may cede it. A ceded world keeps its people and joins with a compact that accepts nothing but your governor, though it pays tribute: the taxes it paid its old rulers. It starts at ${CONQUERED_GW} goodwill, resents foreign rule (−${RULE_GRIEF} a year, fading over ${RULE_FADE} years) and needs a garrison: ${GARRISON_COST} cr a year, holding ${GARRISON_STR} strength against rebels breaking away. Its former owner loses ${TAKEN_GRUDGE} relations once, and ${HELD_GRUDGE} more every year for as long as you hold it.`],
  escort: ['Company fleets', `In wartime you can hire a company\'s own fleet for ${ESCORT_COST} cr, until the peace. It is sized by the company\'s wealth: strength 2, plus 1 per 200 cr in its coffers, up to 5. It guards the front whether or not the navy is there. A company needs ${ESCORT_OP} opinion to sign, sails home below ${ESCORT_QUIT}, and never fights an empire where it trades: Meridian trades in the Free Ports, Vantor, the Marches and the Houses, House Ostrevan in the Houses, the Throne and the Free Ports.`],
  mercs: ['Mercenaries', 'For hire only on an open arms market: strength 3 for three years, for 70 cr. They fight at the front whether or not the navy is there, and alongside it against pirates. They are loyal to pay: if your treasury is in arrears (less than nothing available) when a battle comes, they fight for the enemy and the contract ends.'],
  relief: ['Emergency relief', 'A colony below 50 goodwill can receive up to 10 points of relief once every two years for 40 cr. This cannot raise goodwill above 50 or buy assembly consent.'],
  goodwill: ['Goodwill', 'How willing a colony is to go along with your government, from 0 to 100. It drifts back toward 50 on its own, and moves with everything in the colony\'s breakdown: obligations it never agreed to, monopolies, prosperity from trade, the navy. One-off events, like grants, raids and broken promises, are remembered and change it once. Below 30, rebels start to arm. At 10 or less, with rebels stronger than the fleet there, the colony breaks away. Colonies with high goodwill also grow faster.'],
  compact: ['Compact', 'The obligations a colony accepts that it owes you: any of trade duties, head tax, military levy and crown monopolies. You can impose obligations outside the compact, but the colony resents each one every year and pays only half of it (90% while the fleet is there). Negotiating can add an obligation to the compact for good, if the colony agrees; a colony may also vote to strike one out.'],
  authority: ['Authority', `Political capital, from 0 to ${AUTH_MAX}. You gain 10 at the end of each year for the ordinary business of government, and more or less from each power bloc as it supports or opposes you; the bloc the ruler favours counts half as much again. Meridian's observer and the Public information office move it too. It pays for moves that others would rather you didn't make: negotiating a compact (${AUTH_COST.negotiate}), recalling a governor (${AUTH_COST.recall}) or auditing one (${AUTH_COST.audit}), changing who runs an industry (0 to 80), and overriding some petitions. Anything above ${AUTH_MAX} is lost.`],
  blocs: ['Power blocs', `The groups at home whose backing your government rests on. Each bloc's support runs from 0 to 100 and moves every year for reasons you can see: what you do, and how the realm fares. Support above 50 adds to your authority each year and support below 50 takes from it (a point of authority for every 5 points of support). A bloc whose support falls below ${COUP_BELOW}, and that the ruler does not favour, may stage a palace coup and crown a ruler of its own.`],
  monarchy: ['Bureaucratic monarchy', `${GOV_TYPES.monarchy.desc} You govern in the monarch's name, so their favour matters: the bloc they favour counts half as much again toward your authority. A monarch past 60 may die in any year; the heir favours a bloc of their own, the blocs' support moves a third of the way back to neutral, and you lose a quarter of your authority while the court settles.`],
  assembly: ['Constitutional assembly', `${GOV_TYPES.assembly.desc} Every ${TERM} years an election gives the ministry to the bloc with the most support, give or take the campaign; a winner with strong support brings a mandate of up to 15 authority. A bloc whose support falls below ${COUP_BELOW} votes the ministry down once it has been in office two years: an early election, and 10 authority lost.`],
  reform: ['Constitutional reform', `Changing your kind of government by consent, for ${REFORM_COST} authority and not in wartime. A monarch can grant a constitution, which sets up an assembly; the Chancery loses 15 support, since it loses its hold on the state. An assembly can vote the crown its old powers back, but only with the old families behind it (support 60 or more). Blocs new to the government start at 50 support.`],
  revolution: ['Revolution', `When the blocs of your government average less than ${REVOLT_BELOW} support at a year's close, there is an even chance it falls: a monarchy is forced to accept an assembly, or an assembly is dissolved and a monarch crowned. Every bloc starts again at 50, and your authority falls to 20 at most.`],
  emigration: ['Emigration', `A sector like the industries, run three ways. Each year, a people whose mood is below ${LEAVE_BELOW} starts to leave its world: up to ${Math.round(LEAVE_MAX * 100)}% of it a year, more the unhappier it is. Your policy decides where they may go, and whether newcomers come. Changing it costs ${EMIG_COST} authority. Moving people takes output from the world they leave and adds it where they settle.`],
  migration: ['Migration', `Unhappy peoples move to your contented worlds (goodwill at least 10 higher than their own), to the frontier, or out of the realm, as the emigration policy allows. People on crowded worlds also leave to seek room, content or not. A people's mood also moves its world's goodwill: its own grievances or contentment (what it feels beyond the world's goodwill, apart from being a small minority) count ${LEAN_K} goodwill a year for every point, times its share of the people.`],
  comms: ['Communications', `The faster-than-light relays that carry news between your worlds: a sector like the industries, run three ways. State relays mean censorship and surveillance; company relays leave it to Meridian; free relays let anyone send news, rebels too. Changing who runs them costs ${COMMS_COST} authority.`],
  comms_censor: [COMMS.censor.name, COMMS.censor.desc],
  fuel: ['Fuel', `The depots that fuel warships: a sector like the industries, run three ways. State depots make campaigns cheap and starve rebels and pirates, but ration every colony; company depots leave it to Meridian, which won't fuel a war against its customers cheaply; open fuel is cheap for everyone, pirates and rebels too. Changing who runs them costs ${FUEL_COST} authority.`],
  fuel_state: [FUEL.state.name, FUEL.state.desc], fuel_company: [FUEL.company.name, FUEL.company.desc], fuel_open: [FUEL.open.name, FUEL.open.desc],
  weariness: ['War weariness', `Every colony tires of war: −${WEARY_BASE} goodwill a year while one lasts, −${WEARY_YEAR} more for each full year it has gone on and for each defeat, up to −${WEARY_MAX}.`],
  armslobby: ['The arms lobby', `The company holding the arms charter profits from war: its opinion of you rises ${ARMS_WAR} a year while one lasts, and when relations with an empire where it does no business fall to ${WAR_WARN} or below, it urges you to challenge it and offers to pay for the mobilisation.`],
  comms_company: [COMMS.company.name, COMMS.company.desc],
  comms_free: [COMMS.free.name, COMMS.free.desc],
  mint: ['Mint and credit', `Who issues money and lends it: a sector like the industries, run three ways. A state mint lets you print money; a chartered bank (Meridian, as at the start) lends on its credit line; private banks compete to lend. Changing it costs ${MINT_COST} authority. Every other empire runs its own mint one of these ways, and it shapes how that government pays its way.`],
  mint_state: [MINT.state.name, MINT.state.desc],
  mint_charter: [MINT.charter.name, MINT.charter.desc],
  mint_open: [MINT.open.name, MINT.open.desc],
  inflation: ['Inflation', 'Prices rising, percent a year, from money printed by a state mint: every 10 cr adds a point, and half of it is gone each year. Each point costs every colony a tenth of a point of goodwill a year, adds a quarter point to the rate on bonds, loans and Meridian\'s credit, and costs the merchants a fifth of a point of support a year. In another empire, it cuts the government\'s taxes by its rate.'],
  emig_closed: [EMIG.closed.name, EMIG.closed.desc],
  emig_recruit: [EMIG.recruit.name, EMIG.recruit.desc],
  emig_free: [EMIG.free.name, EMIG.free.desc],
  ladder: ['The ladder of autonomy', `How far each colony governs itself. From the most governed to the least: core province, chartered colony, autonomous colony, protectorate; and to one side, the puppet. Each rung sets part of the compact, says who appoints the governor and leans goodwill one way or the other. Colonies move on the ladder in four ways: they ask for home rule (a petition you can grant or refuse); in danger, a colony that governs itself may ask to be taken in; you can integrate a willing colony one rung closer (goodwill ${INTEGRATE_GW} and consent ${INTEGRATE_CONSENT} or more, ${INTEGRATE_COST} authority) or grant home rule unasked; and a colony retaken by force becomes a puppet.`],
  rung_core: [RUNGS.core.name, RUNGS.core.desc + ' Goodwill −1 a year.'],
  rung_chartered: [RUNGS.chartered.name, RUNGS.chartered.desc],
  rung_autonomous: [RUNGS.autonomous.name, RUNGS.autonomous.desc + ' Goodwill +2 a year.'],
  rung_protectorate: [RUNGS.protectorate.name, RUNGS.protectorate.desc + ' Goodwill +3 a year.'],
  rung_puppet: [RUNGS.puppet.name, RUNGS.puppet.desc + ' Goodwill −2 a year. Integrating a puppet gives it its own government back, as a chartered colony.'],
  budget: ['Budget', 'What you can spend this year. Each new year\'s budget is what your revenue actually brought in, minus running costs: fleet upkeep, lane administration, state shipyards and arsenals, interest, and repaying advances. Money left unspent at the end of the year goes to the service you choose in the Treasury. When it runs out, spending comes from the reserve. If costs exceed revenue, the gap is drawn from the reserve, and then borrowed from Meridian.'],
  reserve: ['Reserve', 'Savings carried from year to year. It keeps everything put into it: unspent budget, if you send it there, and whatever another service could not use. Once this year\'s budget runs out, spending comes from the reserve automatically.'],
  overflow: ['Unspent budget', 'Money left in the budget when the year closes flows into a service you choose: colonial relief (the default), the navy, paying down debt, extra funding for programs, or the reserve. Whatever the service can\'t use goes to the reserve. Spend the budget, or choose where it goes; it is never simply lost.'],
  advance: ['Advance', 'Money taken early from next year\'s budget, 60 cr at a time and up to 120 a year. It costs 30% extra: an advance of 60 takes 78 out of next year.'],
  debt: ['Debt', 'Everything the state owes. You can borrow from three lenders, each with its own price: Meridian\'s credit line (flexible, but it buys Meridian leverage over you), House Ostrevan\'s long loans (fixed instalments, only while Ostrevan thinks well of you) and treasury bonds sold to your own people (cheap while your credit is good, but the whole sum falls due at once). Every 4 cr of debt at the end of the game costs a point of score.'],
  standing: ['Standing', `How well the cluster is governed, as one number: its output counted twice, the colonies' average goodwill three times, less a point for every 4 cr of debt and 60 for every colony lost. When the game ends, your standing is your score. Money in the reserve doesn't count; what it builds does.`],
  credit: ['Credit', `How lenders see you, as the rate new treasury bonds would pay: a base of 4%, more the more you owe against your revenue, less if you keep a reserve or have plenty of authority, and much more for ${DEFAULT_YEARS} years after a default. House Ostrevan charges a point more, less if it likes you. Meridian prices its credit line on its own.`],
  ostloan: ['House Ostrevan\'s loans', `House Ostrevan lends ${OST_LOAN} cr at a time at a fixed rate, repaid in equal yearly instalments over ${OST_YEARS} years: no lump to refinance, and nothing to repay early. It lends only while its opinion of you is ${OST_MIN_OP} or more, and never after a default. What you pay it makes it richer, and so heavier.`],
  bonds: ['Treasury bonds', `Debt sold to your own people in blocks of ${BOND_BLOCK} cr: about a year\'s revenue of new bonds each year at most. Each pays a fixed rate, set by your credit on the day you sell it, and the whole sum falls due ${BOND_YEARS} years later. Then you repay it from the budget, roll it over into new bonds at whatever your credit is by then, or refuse to pay, which is a default. No company gains leverage from bonds.`],
  default: ['Default', `Refusing to pay a debt when it falls due. The debt is gone, but authority falls by 30, every colony loses goodwill, the companies think less of you, House Ostrevan stops lending, and your credit is ruined for ${DEFAULT_YEARS} years.`],
  meridebt: ['Debt to Meridian', 'Money borrowed from Meridian, 100 cr at a time. Each year you pay interest on it: a base of 6%, more the more you owe against your revenue, and a penalty if you have refused to repay when asked. Debt gives Meridian leverage over you. If it grows past 300 cr and four times your revenue, Meridian takes over the treasury and the game ends.'],
  leverage: ['Leverage', 'What you owe Meridian, measured against a year of your revenue. With leverage above 1.4 and a cool opinion of you, Meridian may call in its loans; above 1.2, if it holds the lane charter, it raises its tolls.'],
  charter: ['Charter', `An exclusive right to run an industry for ${CHARTER_YEARS} years, sold to a company. It pays a fee up front and a share of what it earns from the industry every year. To colonies a charter is still a monopoly, but they resent it half as much as a state monopoly. When a charter runs out you can renew it, give it to the other company or open the market, without spending authority. Ending one early costs authority and angers the holder.`],
  monopoly: ['State monopoly', 'Only the state runs the industry. You keep its income and pay its running costs. Colonies whose compact doesn\'t include crown monopolies resent every monopoly, and the companies resent being shut out. Monopolies are hard to change: turning an open market into a monopoly costs 40 to 60 authority, and giving one up costs 20.'],
  open: ['Open market', `Anyone may run the industry: both companies and independent haulers. You earn nothing directly from it, but trade and growth are fastest and colonies don't resent it. Rebels and pirates arm more easily. Making an open market a monopoly again costs 40 to 60 authority. After any change an industry stays as it is for ${LOCK_YEARS} years.`],
  opinion: ['Opinion', 'What a company thinks of you, from 0 to 100. It drifts back toward 50 (House Ostrevan more slowly: it remembers) and moves with charters, tariffs and monopolies. Below 25 a company turns cold: it funds your opposition and stops bidding for charters. Meridian below 20 is hostile, and runs contraband yards and sells arms to the pirates. Above 70 a company is friendly.'],
  weight: ['Political weight', 'How much a company counts in the cluster: 25 for each charter it holds, a tenth of its cash, 4 for each lane it owns and 6 for each works it runs at an outpost. The heavier a company, the bolder its demands: Meridian starts asking for things at 70 and wants a seat on your council at 110; House Ostrevan asks for its ancient precedence at 60. Above 60, a company also expects more of you every year (rising expectations).'],
  tariff: ['Tariff', 'A duty on trade passing through your colonies, from 0 to 30%. Colonies whose compact doesn\'t include trade duties resent it, more the higher it is, and free ports don\'t pay it. Mercantile governors and both companies dislike any tariff above 12%. Foreign governments and the merchant bloc weigh each rate by the days it was charged. Projections assume today’s rate continues until year end.'],
  invest: ['Company investment', `Each year a company keeps a working reserve of ${INVEST_RESERVE} cr (more while it may found a colony) and puts half of what it holds above that to work. From opinion ${INVEST_OP} it invests in your three busiest worlds: each cr adds ${INVEST_PROD} to their output per million. Between ${FLIGHT_OP} and ${INVEST_OP} it pays the money to its shareholders. Below ${FLIGHT_OP} it moves the money abroad, and ${Math.round(FLIGHT_SHARE * 100)}% of it reaches the treasuries of the empires where it trades.`],
  cotax: ['Profits tax', `A tax on what the companies earn in your realm, after their charter fees, from 0 to ${COTAX_MAX}%. Their trade abroad is taxed abroad. Every point costs their opinion of you (a twentieth of the rate a year, times how much each company minds), and above ${COTAX_FREE}% the merchant interest turns against you, while the Chancery likes a tax it can collect. Heavy companies keep part of it from the taxman, and a company that distrusts you hides more.`],
  toll: ['Toll', 'What haulers pay to use a lane, as a share of the trade they carry. You set the toll on state lanes; companies set their own, and independent lanes charge 5%. Higher tolls earn more per hauler but slow the trade along that lane.'],
  dark: ['The Old Trunk', 'The Hegemony\'s great highway, from the Antari Houses through Hearth to the Khlalomn Choirs, drawn dashed on the map. It went dark in the Sundering: ships can\'t use it, but its old gateways can be relit. When a gateway burns at both ends of a stretch, that stretch wakes for free, however long. Each dark stretch restored gives +3 relations with the Throne and +2 with the Houses while at peace. Antari mood rises by 1, up to +5 in total. It is the only old lane left; every other lane grows from new gateways.'],
  lane: ['Hyperlane', 'A permanent route between two systems. Trade flows along lanes, and ships travel more than twice as fast on them. Lanes grow from gateways: a new gateway links to the nearest lit one. Whoever lit it owns the lane and collects its tolls. An outpost can only be developed once a lane reaches it.'],
  gate: ['Gateway', `A hyperlane gateway. A ship carries one to a world; when it arrives, the gateway is lit and linked to the nearest lit gateway, so the network grows like a railroad, one station at a time. A gateway costs ${GATE_COST} cr on its own ship, or rides in a colony ship's third slot. Under a state monopoly only you light gateways; under a charter only the holder; under an open market anyone may, and companies and independent haulers send their own ships where the link pays. Every capital starts with a gateway; Hearth\'s one working lane runs to Tarrow.`],
  rebels: ['Rebels', 'Armed opposition in a colony. They gather while goodwill is below 30, faster when ships and arms are easy to get (open markets), and melt away once it recovers. When goodwill is 10 or less, and the rebels plus half the militia outnumber the fleet there by more than 3, the colony declares independence.'],
  militia: ['Militia', 'Colonists armed through the arms trade: a tenth of the population under an open arms market, 4% under a charter, none under state arsenals. Militias drive off pirates, but join the rebels if the colony breaks away.'],
  governor: ['Governor', 'Each colony has a governor with a character: loyalist, mercantile, autonomist or corrupt. A corrupt governor passes for a pragmatic one until audited. Recalling a governor appoints a new one of a different character.'],
  pirates: ['Pirates', 'Raiders based at the Maw. They grow every year, faster when arms leak to them and as the cluster\'s trade grows. Above strength 2 they raid rich targets close to the Maw, about one raid every two years, cutting output and goodwill there. A blockade slows growth but raiders can escape to temporary camps. An assault can break them.'],
  fleet: ['The navy', 'Your strength at arms: warships (their quality depends on who runs arms), crews levied from colonies that pay the military levy, and mercenaries. Where the fleet is parked, a colony pays 90% of obligations outside its compact, pirates are driven off, and rebels can\'t break away while they are weaker than it. Each warship costs 5 cr a year.'],
  duty: ['Trade duties', 'The tariff, collected on trade through a colony. A colony whose compact includes trade duties pays them without complaint; otherwise it resents them every year, more the higher the tariff.'],
  head: ['Head tax', 'A tax on each colonist, imposed colony by colony. Resented every year unless it is in the colony\'s compact.'],
  levy: ['Military levy', `Crews for your navy, raised colony by colony: 5% of the population counts toward fleet strength. Resented every year unless it is in the colony\'s compact. In a war, a world\'s levy defends its own port half as fiercely again (×${LEVY_HOME}) even without the navy; crews from other worlds fight aboard the navy, at half heart (×${LEVY_FAR}) if their home is farther than ${LEVY_NEAR} from the front, and their worlds resent being sent so far.`],
  mono: ['Crown monopolies', 'A colony\'s acceptance of state monopolies and charters. Without it, a colony resents each state monopoly every year, and each charter half as much, and smuggles around shipyard fees.'],
  creed: ['The official creed', 'Your creed and tongue taught in a colony\'s schools, imposed colony by colony. Where it is taught, rebels arm at three-quarters pace, and each colony taught it gives you 1 authority a year (5 at most). Outside the compact it costs 2 goodwill a year, and the Antar take it hard.'],
  courts: ['Appeals to your courts', 'A colony\'s people may take their cases to your courts at Hearth, imposed colony by colony. Appeals expose a skimming governor by the end of the year. Outside the compact it costs 1 goodwill a year.'],
  aid: ['Emergency aid', 'A promise to help the treasury in a crisis, made only by agreement. In a year your costs outrun your revenue, each colony that owes it sends up to half a credit per million people before you draw on the reserve or borrow, and remembers it.'],
  appoint: ['Your governor', 'Whether you appoint the colony\'s governor, and so may audit or recall them. Made only by agreement; an autonomous colony or protectorate chooses its own.'],
  remits: ['Remittances', 'What a colony sends you each year: the trade duties, shipyard fees, arms sales and head tax collected there, minus whatever a corrupt governor keeps.'],
  outpost: ['Outpost', 'An unclaimed system with a resource. Once a lane reaches it, a company with the cash develops works there; you can found a state outpost first, which pays you 12 cr a year. Its output trades through the cluster and pays duties.'],
  petition: ['Petitions', `Requests waiting on your desk. Each option shows what it will do. A petition waits ${PETITION_DAYS} days; if you haven't answered by then, the cautious option is taken for you.`],
  meridian: ['Meridian Combine', `${CO.mer.desc} It lends to you, bids for charters, builds lanes and works, and turns to smuggling and arming pirates when shut out.`],
  ostrevan: ['House Ostrevan', `${CO.ost.desc} Its fortunes are tied to Velan Reach, which prospers when the house holds your charters.`],
  sable: ['Sable Exchange', `${CO.sab.desc} It bids for the shipbuilding and hyperlane charters. ${ARRIVAL.sab!.why}`],
  corvane: ['Corvane Fabricators', `${CO.cor.desc} It bids for the arms and shipbuilding charters. ${ARRIVAL.cor!.why}`],
  lantern: ['Grey Lantern Company', `${CO.lan.desc} It bids only for the arms charter, and its fleet is the strongest you can hire in a war (${CO.lan.fleet}× the usual). ${ARRIVAL.lan!.why}`],
  antari: ['The Antar', 'The people who ruled this sector before humans came, long-lived and proud of it. Now they are a minority across the cluster and the majority only at Velan Reach, where anything imposed on them is felt half again as strongly.'],
  expect: ['Rising expectations', `People judge you against what they have grown used to. As a colony's people grow richer than they were when you took office (output per head, not more people), it loses goodwill every year: 2 a year at 1.5 times richer, 3.5 a year at twice as rich, and each further doubling adds the same again. Companies are the same: a company heavier than 60 in political weight loses opinion of you every year, more the heavier it gets and the more it cares. What kept them happy early on will not be enough later.`],
  colony: ['Founding a colony', `Who may found colonies depends on how colonization is run (state, charter or open); this is what it costs the state. Colonies cost an absurd amount to found: a colony ship with ${COLONY_COST} cr of colonists and supplies, far more than a year's budget, and ${COLONY_SUPPORT} cr a year of support for their first ${COLONY_SUPPORT_YEARS} years. It has two more slots: construction materials (+${KIT_COST} cr: half as many colonists again, and only ${KIT_SUPPORT_YEARS} years of support) and a gateway (+${GATE_COST} cr), which links the colony to the nearest gateway by a lane. You will have to borrow or save for years. The expedition takes months to outfit and fly. Then ${COLONISTS} million colonists land, loyal and grateful, with a compact that accepts trade duties, the military levy and crown monopolies. A young colony grows fast. Without a gateway it has no lane, and ships and trade reach it slowly. It repays you over decades through its trade and taxes, if it stays loyal. A company founds colonies with its own money, as company towns that pay it a share of their output; free settlers found them on their own. A charter attracts 200 cr of outside capital per Meridian expedition or 300 cr for Ostrevan. Charter holders put founding before lane building. Company towns follow their founder’s opinion. Free settlements join only on negotiated terms.`],
  program: ['Programs', `Institutions the state funds: relief, industrialisation, research, a naval academy and more. Establishing one costs authority; abolishing one costs three times as much, and whoever it served resents it. Each program has a budget for its work, with diminishing returns: the first credits do the most. A new program takes two years to reach full strength. A state bureau runs it at first, and the bureaucracy's cost grows by itself every year, whatever the program achieves, until you review it. Some programs can be handed to a company under contract or to the colonies on grants instead.`],
  world: ['Worlds', `Every world has a type and a room: how many millions it can hold. People grow at the full pace until a world is half full, then more and more slowly, and not at all when it is full; a world over its room shrinks. Harsh worlds (cold, arid, volcanic, tidally locked, habitats and domes) slow everyone's growth except the peoples made for them: the Adapted on hard ground, the Voidborn in habitats and domes and on ocean rafts. The founding worlds fill up over a long reign; the frontier has room. Crowded worlds resent it and send people to worlds with room.`],
  age: ['Coming of age', `A colony's assembly settles toward a consent set by its tradition (70; 55 for an Antari colony; 45 for free settlers), and it expects less of itself as it comes of age: 1 less for every million people over ${AGE_POP}, for every ${AGE_YEARS} years under your rule, and for every ${AGE_FAR_K} beyond ${AGE_FAR} from Hearth, each at most ${AGE_MAX}, and never below ${AGE_FLOOR}. Below 35 consent a colony asks for home rule. A colony come of age also wants more say: while it is chartered it loses a point of goodwill a year for every ${AGE_GW_K} points it has come of age, half as much again as a core province, and nothing once it governs itself.`],
  prosperity: ['Prosperity from trade', `A colony whose trade is large beside its own output is glad of it: a point of goodwill a year for every ${PROSPER_K} of trade per unit of output, up to ${PROSPER_MAX}. Lanes, ports and open markets all raise it.`],
  far: ['Far from Hearth', `Beyond ${FAR_FROM} from Hearth a colony feels the centre less: it loses a point of goodwill a year for every ${FAR_K} farther, up to ${FAR_MAX}. Distance also counts toward a colony coming of age.`],
  term: ['Governors\' terms', `A governor serves ${GOV_TERM_MIN} to ${GOV_TERM_MAX} years. When the term ends, a colony whose governor you appoint sends you three candidates of different kinds, and you can keep the governor for another term instead (their local backing grows), unless an audit caught them skimming. The assembly's choice, an autonomist, pleases the colony: goodwill +${PICK_GW} and consent +${PICK_CONSENT}. A merchant is the companies' choice: its backer's opinion +${PICK_OP}. A loyalist is a crown servant: Chancery support +${PICK_CHANCERY}. A pragmatic candidate offers ${PICK_GIFT} cr toward the costs of office. A governor who leaves with local backing is missed. If you do not answer, the governor stays. A colony that chooses its own governor elects one: a contented colony re-elects its governor half the time; otherwise it leans autonomist the less it consents to you.`],
  demands: ['Bloc demands', `Now and then a bloc of your government asks for something specific: the navy a bigger fleet; the Chancery a new program or another state monopoly; the old families an end to head taxes or debts cut by almost a third; the merchants a lower tariff or another industry opened or chartered; the colonial deputies colonial relief or home rule for another colony. A bloc with nothing pending asks with a ${Math.round(DEMAND_CHANCE * 100)}% chance each year, a point more for every point of its support below 50, and waits ${DEMAND_GAP} years between demands. You have ${DEMAND_YEARS} years. Meet it and its support rises ${DEMAND_SUPPORT} and your authority ${DEMAND_AUTH}; let the deadline pass and both fall as far.`],
  settlers: ['Settlers', `Who sails on a colony ship you send: humans, the Adapted, or Antari volunteers from House Ostrevan. Each people grows at its own pace on each kind of world. Companies and free settlers bring their own people.`],
  settlers_human: [SETTLERS.human.name, SETTLERS.human.desc], settlers_adapted: [SETTLERS.adapted.name, SETTLERS.adapted.desc], settlers_antari: [SETTLERS.antari.name, SETTLERS.antari.desc],
  crowding: ['Crowding', `A colony more than ${Math.round(CROWD_AT * 100)}% full resents the crush: it loses ${CROWD_K / 100} goodwill a year for every point it is fuller than that, up to ${CROWD_MAX}. And from ${Math.round(PULL_FROM * 100)}% full, any world of yours, Hearth too, sends people away each year to seek room, however content they are: up to ${PULL_MAX * 100}% of its people a year when it is full, more if it is over. They go to your worlds at least ${Math.round(PULL_GAP * 100)} points emptier, with goodwill of at least ${PULL_GW}, shared out by the room each has left. Under state control they move on permits, half as many; under company recruitment the companies ship them all to your newest colony; under free movement a quarter of them leave the realm instead.`],
  delivery: ['Who runs a program', `A state bureau does the work as well as anyone, but its overhead grows ${Math.round(PROG_CREEP * 100)}% a year by itself; a review cuts it back for ${REVIEW_AUTH} authority, and the Chancery resents each review for ${REVIEW_MEMORY} years. A company under contract keeps ${Math.round(CONTRACT_MARGIN * 100)}% of the work funding as its margin, which never grows, and does the work better or worse than a bureau according to its trade. It takes a contract only while its opinion of you is at least ${CONTRACT_OP}, and it likes the business. The colonies, on grants, need only a ${GRANT_OVER} cr office at Hearth and are glad to run their own affairs, but achieve ${Math.round(GRANT_EFF * 100)}% of the effect. Each program handed out takes work from the Chancery and pleases the merchants or the colonial deputies. Reorganising costs half the authority it took to establish the program, and sets it back to half of how far it had grown.`],
  maw: ['The Maw', 'The pirates\' haven, at the cluster\'s edge. Blockade strength equals fleet strength divided by pirate strength, up to 100%. At full strength it cuts raids 85% and growth 60%. After 360 days it falls to one fifth. Each further unsupplied year costs a ship. Member ports restore four days of stores and repair four days of wear per day.'],
  decay: ['Lane upkeep and decay', `Every lane needs upkeep from its owner. Your lanes are paid for as network upkeep, from the budget, unless you stop maintaining one or the treasury cannot pay its suppliers at the year's close. A company pays ${LANE_UPKEEP} cr a year for each of its lanes, and lets a lane go when its tolls don't cover that. Independent haulers keep a lane up only while it carries at least ${HAUL_TRADE} trade a year. An unpaid lane loses ${DECAY} condition a year and goes dark at nothing, as the Hegemony's lanes did; a lane paid for again recovers. A dark lane between two lit gateways can be relit for ${RELIGHT_COST} cr by whoever may light gateways.`],
  peoples: ['Peoples', 'Every world\'s population is made of groups: a race, sometimes with a way of life (a variant), and a share of the people. Each group has a mood: today it follows the world\'s goodwill, with a lean of its own (the Antar resent a head tax or a levy, the Voidborn high tolls). A people\'s own grievances or contentment move its world\'s goodwill, and an unhappy people migrates.'],
  loyalist: ['Loyalist', TRAIT.loyalist[1]],
  mercantile: ['Mercantile', TRAIT.mercantile[1]],
  autonomist: ['Autonomist', TRAIT.autonomist[1]],
  corrupt: ['Corrupt', TRAIT.corrupt[1] + ' Only an audit reveals it.'],
};

/** Words in running text that link to a glossary entry. Longer phrases come first so they win. */
const LINKS: [RegExp, string][] = [
  [/crown monopol(?:y|ies)/i, 'mono'], [/state monopol(?:y|ies)/i, 'monopoly'], [/open markets?/i, 'open'], [/trade duties/i, 'duty'],
  [/profits tax/i, 'cotax'], [/company investment/i, 'invest'], [/head tax/i, 'head'], [/military levy|levied crews|levies|levy/i, 'levy'], [/political weight/i, 'weight'], [/meridian(?: combine)?/i, 'meridian'],
  [/(?:house )?ostrevan/i, 'ostrevan'], [/sable exchange/i, 'sable'], [/corvane(?: fabricators)?/i, 'corvane'], [/grey lantern(?: company)?/i, 'lantern'], [/the maw/i, 'maw'], [/peoples|population groups?/i, 'peoples'], [/antar(?:i)?/i, 'antari'], [/goodwill/i, 'goodwill'], [/compacts?/i, 'compact'],
  [/authority/i, 'authority'], [/power blocs?|blocs?/i, 'blocs'], [/bureaucratic monarchy/i, 'monarchy'], [/constitutional assembly/i, 'assembly'], [/constitutional reform/i, 'reform'], [/revolutions?/i, 'revolution'], [/ladder of autonomy|home rule/i, 'ladder'], [/official creed/i, 'creed'], [/emergency aid/i, 'aid'], [/appeals to your courts|your courts/i, 'courts'], [/emigration/i, 'emigration'], [/relays|communications/i, 'comms'], [/fuel depots?|depots|fuel/i, 'fuel'], [/war weariness/i, 'weariness'], [/arms lobby/i, 'armslobby'], [/mint and credit|state mint|chartered bank|private banks/i, 'mint'], [/inflation/i, 'inflation'], [/censorship/i, 'comms_censor'], [/migrat(?:ion|e|es|ing)/i, 'migration'], [/core provinces?/i, 'rung_core'], [/chartered colon(?:y|ies)/i, 'rung_chartered'], [/autonomous colon(?:y|ies)/i, 'rung_autonomous'], [/protectorates?/i, 'rung_protectorate'], [/puppets?/i, 'rung_puppet'], [/budget/i, 'budget'], [/reserve/i, 'reserve'], [/advances?/i, 'advance'], [/leverage/i, 'leverage'],
  [/charters?/i, 'charter'], [/monopol(?:y|ies)/i, 'monopoly'], [/opinion/i, 'opinion'], [/tariffs?/i, 'tariff'], [/tolls?/i, 'toll'], [/non-aggression pacts?/i, 'nap'], [/lane access/i, 'lane_access'],
  [/upkeep|decay(?:s|ing)?|goes dark|gone dark/i, 'decay'], [/old trunk|dark lanes?|old lanes?/i, 'dark'], [/hyperlanes?|lanes?/i, 'lane'], [/gateways?/i, 'gate'], [/rebels?/i, 'rebels'], [/militias?/i, 'militia'], [/governors?/i, 'governor'], [/pirates?|raiders?/i, 'pirates'],
  [/company fleets?/i, 'escort'], [/conquest|conquered worlds?|taken in war/i, 'conquest'], [/mercenar(?:y|ies)/i, 'mercs'], [/the navy|the fleet|warships?/i, 'fleet'], [/remittances|remits/i, 'remits'], [/outposts?/i, 'outpost'], [/petitions?/i, 'petition'],
  [/treasury bonds?|bonds?/i, 'bonds'], [/credit/i, 'credit'], [/standing/i, 'standing'], [/default(?:ed|s)?/i, 'default'], [/interest|debts?/i, 'debt'], [/programs?/i, 'program'], [/found(?:ing)? a colony|new colon(?:y|ies)|young colon(?:y|ies)/i, 'colony'], [/rising expectations|grown used to its weight/i, 'expect'], [/bureaucracy/i, 'program'], [/room for \d+ million|overcrowded|habitats?\b/i, 'world'], [/crowd(?:ed|ing)|seek(?:ing)? room/i, 'crowding'], [/full term|another term|terms? (?:ends?|ended)/i, 'term'], [/bloc demands?|its demand/i, 'demands'], [/comes? of age|coming of age/i, 'age'], [/far from Hearth/i, 'far'], [/prosperity from trade/i, 'prosperity'], [/who runs a program|under contract|on grants/i, 'delivery'], [/loyalist/i, 'loyalist'], [/mercantile/i, 'mercantile'], [/autonomist/i, 'autonomist'], [/corrupt/i, 'corrupt'],
];
const LINK_RE = new RegExp(`\\b(?:${LINKS.map(([r]) => `(${r.source})`).join('|')})\\b`, 'gi');

/** Plain text to HTML, with the first mention of each glossary term linked to its tooltip. */
export function lk(text: string, skip?: string): string {
  const used = new Set<string>(skip ? [skip] : []);
  let out = '', last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const key = LINKS[m.slice(1).findIndex((g) => g !== undefined)][1];
    if (used.has(key)) continue;
    used.add(key);
    out += esc(text.slice(last, m.index)) + `<span class="tt" data-tip="t:${key}">${esc(m[0])}</span>`;
    last = m.index! + m[0].length;
  }
  return out + esc(text.slice(last));
}

const r0 = Math.round, r1 = (v: number) => Math.round(v * 10) / 10, pct = (v: number) => Math.round(v * 100);
/** Millions of people: tenths for a small world, whole millions for a big one. */
const mil = (v: number) => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v));
const sg = (v: number, f: (v: number) => number | string = r1) => (v < 0 ? '−' : '+') + f(Math.abs(v));
const row = (l: string, v: string, c = '') => `<div class="tr"><span>${l}</span><span class="${c}">${v}</span></div>`;
const rows = (L: Pressure[], f: (v: number) => string = (v) => sg(v) + ' a year') => L.map((x) => row(lk(x.t), f(x.v), x.v >= 0 ? 'pos' : 'neg')).join('');
/** Rows where a positive number is bad for you, like an interest rate. */
const rowsBad = (L: Pressure[], f: (v: number) => string) => L.map((x) => row(lk(x.t), f(x.v), x.v > 0 ? 'neg' : 'pos')).join('');
const total = (l: string, v: string) => `<div class="tr tot"><span>${l}</span><span>${v}</span></div>`;
const more = (...keys: string[]) => `<p class="tmore">See also: ${keys.map((k) => `<span class="tt" data-tip="t:${k}">${TERMS[k][0]}</span>`).join(' · ')}</p>`;

export interface Tip { title: string; body: string }

/** The tooltip for a key, or null if it means nothing (any more). */
export function tip(S: GameState, E: Econ, key: string): Tip | null {
  const [kind, arg] = key.split(':') as [string, string | undefined];
  switch (kind) {
    case 't': {
      const T = TERMS[arg!];
      return T ? { title: T[0], body: `<p>${lk(T[1], arg)}</p>` } : null;
    }
    case 'gw': {
      const c = sys(S, +arg!);
      if (c.k !== 'col') return null;
      if (c.sec) return { title: `${c.name} is independent`, body: `<p>${lk(`It broke away from your government. Rebels hold it with strength ${r1(c.rebels)}; the fleet can try to restore it by force.`)}</p>` };
      const P = pressures(S, c, E);
      return {
        title: `${c.name}: goodwill ${r0(c.gw)}`,
        body: rows(P) + total('Change per year', sg(sumP(P)))
          + `<p>${lk(c.gw < 30 ? 'Below 30: rebels are arming. At 10 or less they can take the colony out of your government.' : 'Above 30, rebels melt away. Remembered events (grants, raids, refusals) are not listed here: they changed goodwill once, when they happened.')}</p>${more('goodwill', 'compact')}`,
      };
    }
    case 'grp': {
      const [id, n] = (arg ?? '').split('-').map(Number), s = S.sys.find((x) => x.id === id), x = s?.groups[n];
      if (!s || !x) return null;
      const about = `<p>${lk(RACES[x.race].desc)}</p>${x.vars.map((v) => `<p><b>${VARIANTS[v].name}.</b> ${lk(VARIANTS[v].desc)}</p>`).join('')}${more('peoples', 'migration')}`;
      if (s.k === 'foreign') return { title: `${groupName(x)} on ${s.name}`, body: row('People', `about ${mil(groupSize(s, x))} million, ${Math.round(x.share * 100)}% of the world`) + about };
      const P = moodPress(S, s, x);
      return {
        title: `${groupName(x)} on ${s.name}: mood ${mood(S, s, x)}`,
        body: row('People', `${mil(groupSize(s, x))} million, ${Math.round(x.share * 100)}% of the world`) + rows(P, (v) => sg(v, r0)) + total('Mood', `${mood(S, s, x)}/100`)
          + (mood(S, s, x) < LEAVE_BELOW ? `<p>${lk(`Below ${LEAVE_BELOW}, so some of them are leaving each year; where they go depends on your emigration policy.`)}</p>` : '')
          + about,
      };
    }
    case 'bloc': {
      const b = arg as BlocId, R = S.regime, P = blocPress(S, b), v = Math.round(R.blocs[b]), fav = R.leader.lean === b;
      const a = Math.round(blocAuth(R.blocs[b]) * (fav ? 1.5 : 1));
      return {
        title: `${BLOCS[b].name}: support ${v}`,
        body: rows(P) + total('Change per year', sg(sumP(P)))
          + row(lk('Authority from it each year'), sg(a), a >= 0 ? 'pos' : 'neg')
          + ((q) => (q ? row(lk(`Its demand: ${askText(q).toLowerCase()}${askNow(S, q) ? ` (${askNow(S, q)})` : ''}`), met(S, q) ? 'met' : `by year ${Math.floor(q.due / YEAR) + 1}`, met(S, q) ? 'pos' : 'neg') : ''))(demandOf(S, b))
          + `<p>${lk(BLOCS[b].desc)}</p>`
          + `<p>${lk(fav ? `The ${GOV_TYPES[R.type].leader.toLowerCase()} favours it, so its support counts half as much again, and it will not move against them.` : v < COUP_BELOW ? `Its support is below ${COUP_BELOW}: each year there is a ${Math.round(COUP_CHANCE * 100)}% chance it stages a palace coup.` : `Below ${COUP_BELOW} support, it may stage a palace coup.`)}</p>${more('blocs')}`,
      };
    }
    case 'leader': {
      const R = S.regime, L = R.leader, T = GOV_TYPES[R.type], dc = deathChance(S);
      const body = R.type === 'monarchy'
        ? row('Age', `${age(S, L)}`) + row('Reigning', `${reignYears(S)} years`) + row('Favours', BLOCS[L.lean].name) + row('Chance of dying this year', dc ? `${Math.round(dc * 100)}%` : 'none before 60')
        : row('In office', `${reignYears(S)} years`) + row('Ministry formed by', BLOCS[L.lean].name) + row('Next election', `in ${Math.max(0, Math.ceil((R.election! - S.day) / YEAR))} years`);
      return { title: `${T.leader} ${L.name}`, body: body + `<p>${lk(T.desc)}</p>${more(R.type, 'blocs', 'reform')}` };
    }
    case 'op': {
      const co = arg as CoId, C = S.co[co], P = coPress(S, co);
      return { title: `${CO[co].name}: opinion ${r0(C.op)}`, body: rows(P) + total('Change per year', sg(sumP(P))) + more('opinion', CO[co].tip) };
    }
    case 'bid': {
      const [k, co] = (arg ?? '').split('-') as [IndKey, CoId], b = bid(S, k, co);
      return { title: `${CO[co].short}'s bid for the ${IND[k].toLowerCase()} charter: ${b.fee} cr`, body: rows(b.terms, (v) => `${r0(v)} cr`) + total('Its bid', `${b.fee} cr`)
        + `<p>${lk(`It would also pay you ${Math.round(b.share * 100)}% of what it earns from the charter each year: its usual ${Math.round(CO[co].share * 100)}%, a point more or less for every 10 opinion above or below 50, up to 5 points.`)}</p>` + more('charter') };
    }
    case 'weight': {
      const co = arg as CoId, P = powerPress(S, co);
      return { title: `${CO[co].short}'s political weight: ${r0(sumP(P))}`, body: rows(P, (v) => `${r0(v)}`) + more('weight') };
    }
    case 'auth': {
      const P = authPress(S);
      return { title: `Authority: ${S.auth} of ${AUTH_MAX}`, body: rows(P, (v) => sg(v, r0)) + total('At the end of the year', sg(sumP(P), r0)) + `<p>${lk(TERMS.authority[1], 'authority')}</p>` };
    }
    case 'budget':
      return {
        title: `Budget: ${avail(S)} cr left`,
        body: row('This year\'s budget', `${S.budget} cr`) + row('Spent so far', `${r0(S.spent)} cr`) + (S.adv ? row(lk('Advanced from next year'), `${S.adv} cr`) : '')
          + total('Left to spend', `${avail(S)} cr`) + row('Revenue at today\'s rates', `${r0(E.revT)} cr a year`, 'pos') + row('Costs at today\'s rates', `${r0(E.costT)} cr a year`, 'neg')
          + `<p>${lk(TERMS.budget[1], 'budget')}</p>`,
      };
    case 'lane': {
      const [a, b] = (arg ?? '').split('-').map(Number), l = S.lanes.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
      if (!l) return null;
      const u = upkeep(S, E, l), k = `${Math.min(a, b)}-${Math.max(a, b)}`;
      return {
        title: `Lane: ${sys(S, a).name} to ${sys(S, b).name}`,
        body: row('Owner', FOUNDER[l.o].replace(/^the /, 'The ').replace('free settlers', 'Independent haulers')) + row('Condition', `${l.cond}/100`) + row('Trade along it', `${r0(E.use[k] || 0)} a year`) + (l.o !== 'state' ? row('Tolls it earns', `${laneTolls(E, l).toFixed(1)} cr a year`) : '')
          + `<p>${lk(u.why)}${u.paid ? '' : ` ${lk(`It loses ${DECAY} condition a year and goes dark in ${yearsLeft(l)} ${yearsLeft(l) === 1 ? 'year' : 'years'}.`)}`}</p>${more('decay', 'lane')}`,
      };
    }
    case 'ship': {
      const v = S.voyages.find((x) => x.id === +arg!);
      if (!v) return null;
      const C = [v.cargo.col && 'colonists', v.cargo.kit && 'construction materials', v.cargo.gate && 'a gateway'].filter(Boolean).join(', ');
      return { title: `${OWNER_NAME[v.by]} ship to ${sys(S, v.to).name}`, body: row('Carrying', C) + row(S.day < v.leave ? 'Sets out in' : 'Arrives in', `${(S.day < v.leave ? v.leave : v.arrive) - S.day} days`) + (v.cargo.gate ? `<p>${lk('Its gateway will link to the nearest lit gateway when it arrives.')}</p>` : '') };
    }
    case 'reserve':
      return { title: `Reserve: ${r0(S.reserve)} cr`, body: row('Unspent budget goes to', OVERFLOW[S.overflow].name) + `<p>${lk(TERMS.reserve[1], 'reserve')}</p>` };
    case 'debt': {
      const ost = S.loans.reduce((a, L) => a + L.left, 0), b = S.bonds.reduce((a, x) => a + x.amt, 0);
      return {
        title: `Debt: ${r0(totalDebt(S))} cr`,
        body: row(lk('Owed to Meridian'), `${r0(S.debt)} cr`) + row(lk('Owed to House Ostrevan'), `${r0(ost)} cr`) + row(lk('Treasury bonds'), `${r0(b)} cr`)
          + total('What it costs a year', `${r0(debtService(S))} cr`) + `<p>${lk(TERMS.debt[1], 'debt')}</p>`,
      };
    }
    case 'standing': {
      const h = S.hist;
      return {
        title: `Standing: ${score(S).score}`,
        body: rows(standing(S), (v) => sg(v, r0)) + total('Standing', `${score(S).score}`)
          + (h.length ? row('At the end of last year', `${h[h.length - 1]}`) + (h.length > 1 ? row('Best year so far', `${Math.max(...h)}`) : '') : '')
          + `<p>${lk(TERMS.standing[1], 'standing')}</p>`,
      };
    }
    case 'credit':
      return {
        title: `Credit: new bonds would pay ${r1(bondRate(S) * 100)}%`,
        body: rowsBad(creditPress(S), (v) => `${v >= 0 ? '+' : '−'}${r1(Math.abs(v) * 100)}%`) + row(lk('House Ostrevan would charge'), `${r1(ostRate(S) * 100)}%`)
          + `<p>${lk(TERMS.credit[1], 'credit')}</p>`,
      };
    case 'mer-debt': {
      if (!S.debt) return { title: 'Nothing owed to Meridian', body: `<p>${lk(TERMS.meridebt[1], 'debt')}</p>` };
      return {
        title: `Owed to Meridian: ${r0(S.debt)} cr`,
        body: rowsBad(ratePress(S), (v) => `${r1(v * 100)}%`) + total('Interest rate', `${pct(rate(S))}% a year`)
          + row('Interest this year', `${r0(E.cost.interest)} cr`, 'neg') + row(lk('Leverage'), `${lev(S).toFixed(1)}×`) + `<p>${lk(TERMS.meridebt[1], 'debt')}</p>`,
      };
    }
    case 'cotax': {
      const E = econ(S), L = active(S).filter((co) => taxable(E, co) >= 0.5);
      return { title: `Profits tax at ${S.cotax}%: ${r0(E.rev.cotax)} cr a year`, body: L.map((co) => row(`${CO[co].short}: profits ${r0(taxable(E, co))} cr, ${pct(avoided(S, co))}% kept from you`, `${r1(E.tax[co])} cr`)).join('')
        + `<p>${lk(TERMS.cotax[1], 'cotax')}</p>` };
    }
    case 'invest': {
      const co = arg as CoId, x = surplus(S, co), how = investWhere(S, co);
      const next = { home: `invest it in your busiest worlds, ${investTargets(S, econ(S), co).map((w) => w.name).join(', ')}`, div: 'pay it to its shareholders', out: 'move it abroad' }[how];
      return { title: `What ${CO[co].short} does with its money`, body: row('Cash', `${r0(S.co[co].cash)} cr`) + row('Kept back to run its business', `${r0(reserveOf(S, co))} cr`)
        + row('To put to work at the year\'s end', `${r0(x)} cr`) + `<p>${lk(`At today's opinion (${r0(S.co[co].op)}) it would ${next}.`)}</p><p>${lk(TERMS.invest[1], 'invest')}</p>` };
    }
    case 'avoid': {
      const co = arg as CoId, P = avoidPress(S, co);
      return { title: `What ${CO[co].short} keeps from the taxman: ${pct(avoided(S, co))}%`, body: (P.length ? rows(P, (v) => `${pct(v)}%`) : '<p>Nothing: it pays all it owes.</p>') + more('cotax') };
    }
    case 'pir': {
      const P = pirPress(S, E);
      return {
        title: `Pirate strength: ${r1(S.pir.str)}`,
        body: rows(P, (v) => sg(v) + ' a year') + `<p>${patrolReport(S)}</p>`
          + `<p>${lk(S.pir.str < 2 ? 'Too weak to raid for now.' : `Raids strike with strength ${r1(S.pir.str * 0.5)}.`)}</p>${more('pirates', 'maw')}`,
      };
    }
    case 'force': {
      const k = arg as ForceKind, key = ({ navy: 'fleet', levy: 'levy', company: 'escort', mercs: 'mercs', militia: 'militia' } as const)[k];
      const mine = S.war ? forces(S, S.war).parts.filter((p) => p.k === k) : [];
      return { title: TERMS[key][0], body: mine.map((p) => row(esc(p.t), r1(p.v).toString())).join('') + `<p>${lk(TERMS[key][1], key)}</p>` };
    }
    case 'fleet':
      return {
        title: `The navy: strength ${r1(fleetStr(S))}`,
        body: row(lk(`Warships (${S.fleet.ships.length})`), r1(hullStr(S)).toString()) + row(lk('Levied crews'), r1(levyStr(S)).toString())
          + (mercStr(S) ? row('Mercenaries', `${mercStr(S)}`) : '') + `<p>${lk(`A new warship costs ${armsTerms(S).c} cr at ${pct(armsTerms(S).q)}% quality under the current arms policy.`)}</p>${more('fleet')}`,
      };
    case 'ind': {
      const k = arg as IndKey, m = S.ind[k], ch = S.charters[k];
      const opts = (['state', 'open'] as const).filter((x) => x !== m).map((x) => row(MODE_LABEL[x], `${changeCost(S, k, x)} authority`));
      return {
        title: `${IND[k]}: ${ch ? `chartered to ${CO[ch.co].short}` : MODE_LABEL[m].toLowerCase()}`,
        body: `<p>${lk(IND_INFO[k][m])}</p>` + opts.join('') + (m !== 'charter' ? row('Charter', `${changeCost(S, k, 'mer')} authority`) : '')
          + `<p>${lk(`After any change it stays as it is for ${LOCK_YEARS} years.`)}</p>`,
      };
    }
    case 'neg': {
      const c = sys(S, +arg!), P = negPress(S, c);
      return { title: `${c.name}: ${pct(negChance(S, c))}% chance to agree`, body: rows(P, (v) => sg(v * 100, r0) + '%') + '<p>Change in consent per year</p>' + rows(consentPress(S, c)) + `<p>${lk('What it settles toward, as it comes of age')}</p>` + rows(consentParts(S, c), (v) => (v > 0 ? String(r0(v)) : sg(v, r0))) + row('Settles toward', String(r0(consentTarget(S, c)))) + '<p>Grants ease hardship. The assembly judges how you respect its compact. Voluntary offers need 60 consent and 70 goodwill.</p>' + `<p>${lk(`Never below 5% or above 90%. Negotiating costs ${AUTH_COST.negotiate} authority whether or not it agrees, and a refusal is remembered.`)}</p>${more('compact')}` };
    }
    case 'gov': {
      const c = sys(S, +arg!), T = c.gov.known || c.gov.trait !== 'corrupt' ? TRAIT[c.gov.trait] : TRAIT.hidden;
      return { title: `Governor ${c.gov.name}: ${T[0].toLowerCase()}`, body: `<p>${lk(T[1])}</p>${c.gov.known ? '' : `<p>${lk('New accounts await audit. Any governor can skim a quarter of remittances.')}</p>`}<p>Every local project builds one point of support, up to three. Each point changes negotiation odds by four percentage points and adds two goodwill to the cost of recall. Removing a client costs five opinion with the patron.</p>${more('governor')}` };
    }
    case 'rev': case 'cost': {
      const v = kind === 'rev' ? E.rev[arg as keyof Econ['rev']] : E.cost[arg as keyof Econ['cost']];
      const t = (kind === 'rev' ? REV : COST)[arg!];
      return t ? { title: `${t[0]}: ${r0(v)} cr a year`, body: `<p>${lk(t[1])}</p>` } : null;
    }
    case 'prog': {
      const progFunding0 = (k: ProgKey) => fundingAt(k, PROG[k].scale);
      const k = arg as ProgKey, I = PROG[k], P = S.progs[k];
      if (!P) return { title: `${I.name} (not established)`, body: `<p>${lk(I.desc)}</p>` + row('Starting work funding', `${I.scale} cr a year: ${pct(progFunding0(k))}% of full effect`) + row('To establish', `${I.est} authority`) + row('To abolish later', `${abolishCost(k)} authority`) + more('program') };
      return {
        title: `${I.name}: ${pct(progE(S, k))}% strength`,
        body: `<p>${lk(I.desc)}</p>` + `<p><b>Now:</b> ${esc(I.effect(progE(S, k)))}.</p>` + row('Work funding', `${P.fund} cr a year`) + row('What that funding achieves', `${pct(progFunding(S, k))}%`)
          + row('Grown since it was established or last reorganised', `${pct(progMaturity(S, k))}%`) + total('Strength', `${pct(progE(S, k))}%`)
          + (progMult(S, k) !== 1 ? row(`Run by ${deliveryName(P.run)}`, `×${pct(progMult(S, k))}%`) : '')
          + (P.run === 'bureau' ? row(lk('Bureaucracy'), `${r1(P.over)} cr a year, +${pct(PROG_CREEP)}% every year`, 'neg') : row(P.run === 'grants' ? 'Grants office' : `${CO[P.run].short}'s margin`, `${r1(progOver(S, k))} cr a year, never growing`, 'neg'))
          + row('To abolish', `${abolishCost(k)} authority`)
          + `<p>${lk(`Doubling the work funding never doubles the effect: ${I.scale} cr a year brings it to 63%, twice that to 86%.`)}</p>${more('program')}`,
      };
    }
    case 'deliver': {
      const [k, by] = (arg ?? '').split('-') as [ProgKey, Delivery], I = PROG[k], P = S.progs[k];
      if (!I || !P) return null;
      const on = P.run === by, no = on ? undefined : deliverBlock(S, k, by), eff = deliveryEff(k, by);
      const over = by === 'bureau' ? (on ? `${r1(P.over)} cr a year, growing ${pct(PROG_CREEP)}% a year` : `${PROG_OVER} cr a year to start, growing ${pct(PROG_CREEP)}% a year`)
        : by === 'grants' ? `${GRANT_OVER} cr a year, never growing` : `${r1(CONTRACT_MARGIN * P.fund)} cr a year`;
      const how = isCo(by) ? `<p>${lk(`${CO[by].short} keeps ${pct(CONTRACT_MARGIN)}% of the work funding as its margin. It never grows, but it rises and falls with the funding.`)}</p>` : '';
      const politics = by === 'bureau' ? 'The Chancery counts it among its work (+1 support a year).'
        : by === 'grants' ? 'Every colony is glad to run it (+0.5 goodwill a year per program, up to 1.5), and so are the colonial deputies; the Chancery loses the work (−0.5).'
        : `${CO[by].short} likes the business (+1 opinion a year), and so do the merchants (+0.5); the Chancery loses the work (−0.5). Taking the contract away later annoys it (−5).`;
      return {
        title: `${I.name}, run by ${deliveryName(by)}${on ? ' (now)' : ''}`,
        body: row('Effect, against a state bureau', `${pct(eff)}%`) + row('Cost on top of the work', over) + how + `<p>${lk(politics)}</p>`
          + (on ? '' : row('To reorganise', `${deliverCost(k)} authority`) + `<p>${lk(`The program also drops back to half of how far it had grown (${pct(progMaturity(S, k) / 2)}%), and takes up to ${PROG_RAMP} years to grow again.`)}</p>`)
          + (no ? `<p class="neg">${esc(no)}</p>` : '') + more('delivery'),
      };
    }
    case 'review': {
      const k = arg as ProgKey, I = PROG[k], P = S.progs[k];
      if (!I || !P) return null;
      const no = reviewBlock(S, k);
      return {
        title: `Review ${I.name.toLowerCase()}'s bureau`,
        body: row('Its overhead now', `${r1(P.over)} cr a year`) + row('After a review', `${PROG_OVER} cr a year, growing again ${pct(PROG_CREEP)}% a year`) + row('Saving', `${r1(Math.max(0, P.over - PROG_OVER))} cr a year`, 'pos')
          + row('Cost', `${REVIEW_AUTH} authority`) + row(lk('The Chancery'), `−2 support a year for ${REVIEW_MEMORY} years`, 'neg')
          + `<p>${lk(`A bureau can be reviewed once every ${REVIEW_YEARS} years.`)}</p>` + (no ? `<p class="neg">${esc(no)}</p>` : '') + more('delivery'),
      };
    }
    case 'world': {
      const s = S.sys[+arg!];
      if (!s) return null;
      const I = WORLDS[s.wt], f = s.pop ? fit(s) : I.grow, rf = roomFactor(s), cr = crowdPress(s), sk = s.owner === S.player ? seekers(S, s) : 0;
      return {
        title: `${s.name}: ${I.name.toLowerCase()}`,
        body: `<p>${lk(I.desc)}</p>` + row('Room', `${s.room} million`) + (s.pop ? row('Now', `${r1(s.pop)} million, ${pct(s.pop / s.room)}% full`) : '')
          + row('How fast people grow here', `${pct(f)}% of the usual pace`) + (I.thrive.length ? row('Who thrives here', I.thrive.map((v) => VARIANTS[v].name).join(', ')) : '')
          + (s.pop ? row('Room left to grow', rf >= 1 ? 'Plenty: full pace' : rf > 0 ? `${pct(rf)}% of full pace` : 'None: it is overcrowded and shrinking', rf < 1 ? 'neg' : undefined) : '')
          + (cr && s.k === 'col' ? row('Crowding', `${r1(cr.v)} goodwill a year`, 'neg') : '')
          + (sk >= 0.005 ? row('Leaving each year to seek room', `${r1(sk)} million`) : '')
          + more('world'),
      };
    }
    case 'sys': return sysTip(S, E, +arg!);
    case 'emp': return empTip(S, arg as EmpId);
    case 'abroad': {
      const co = arg as CoId, B = BRANCHES[co];
      if (!B) return null;
      const P = abroadPress(S, co);
      return {
        title: `${CO[co].name} abroad`,
        body: `<p>${lk(B.why)}</p>` + B.where.map((id) => row(EMPIRES[id].short + (HOME_OF[co] === id ? ' (its home)' : ''), `${r1(branchIncome(S, co, id))} cr a year`)).join('')
          + (P.length ? `<p><b>How your dealings abroad move its opinion of you</b></p>${rows(P)}` : '')
          + `<p>${lk(`It earns 3 cr a year in each empire, 3 more where you have a trade treaty and 1 more where you open your lanes, less a high tariff and nothing while you are at war there. Each trade treaty there pleases it (+0.5 a year); a quarrel (relations below 25) annoys it (−1), and a war costs 3. What it thinks of you is heard abroad: a tenth of a point of relations a year for every 10 points of opinion above or below 50, twice that in its home.`)}</p>`,
      };
    }
    case 'ftar': {
      const g = S.neighbours[arg as Rival];
      if (!g) return null;
      const L = tariffParts(g), on = tariffOnYou(S, g);
      return {
        title: `${EMPIRES[g.id].short}'s tariff: ${foreignTariff(g)}%`,
        body: L.map((p) => row(lk(p.t), `${p.v > 0 && p !== L[0] ? '+' : ''}${p.v}%`)).join('') + total('Its tariff', `${foreignTariff(g)}%`)
          + (on > foreignTariff(g) ? row(`Raised against your ${S.tariff}% tariff`, `+${RETALIATE}%`, 'neg') + total('On your goods', `${on}%`) : '')
          + `<p>${lk(`Its duties bring it a quarter of its tariff in cr a year for every trading partner, plus one. A tariff costs trade: at ${on}% on your goods, a treaty with it earns ${Math.round(tariffFactor(on) * 100)}% of what it would at 10%. Above 15% it annoys its neighbours, those that live by trade most. It changes with its policy, and it rises by ${RETALIATE} against you while your own tariff is above 20%.`)}</p>`,
      };
    }
    case 'tie': {
      const [a, b] = arg!.split('-') as [Rival, Rival];
      if (!PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return null;
      const t = tie(S, a, b), P = tiePress(S, a, b), B = tieBase(a, b);
      return {
        title: `${EMPIRES[a].short} and ${EMPIRES[b].short}: ${r0(t.rel)} of 100`,
        body: rows(P) + total('Change per year', sg(sumP(P)))
          + row('Usual standing', `${B.v}`) + B.why.map((w) => `<p>${lk(w)}</p>`).join('')
          + (borders(a, b) ? '<p>They are neighbours. Neighbours who fall below 35 arm against each other.</p>' : '<p>Their worlds are far apart.</p>')
          + (t.pact ? row('Their trade treaty', `${tieIncome(S, a, b)} cr a year to each`) : '')
          + (t.nap ? '<p>They have a non-aggression pact.</p>' : '')
          + `<p>${lk(`Two governments sign a trade treaty at ${TIE_PACT} and let it lapse below ${TIE_BREAK}. Neighbours sign a non-aggression pact at 45. Your own trade with one of them pleases its treaty partners and annoys those it distrusts.`)}</p>`,
      };
    }
  }
  return null;
}

const REV: Record<string, [string, string]> = {
  customs: ['Treaty receipts', 'Each trade partner pays 6 plus a tenth of relations per year, scaled by its shipbuilding efficiency and by its tariff on your goods (a 10% tariff leaves it as it is, each point less adds 2%, each point more takes 2%). Relations below 40 end a pact. With state lanes, the tolls paid by foreign traders you let onto your lanes count here too. Antari traders add up to 5 cr a year to a treaty with an Antari realm, by how many Antar you have.'],
  core: ['Core taxes at Hearth', 'Taxes from the capital itself. They are always yours, and grow with Hearth\'s output.'],
  duty: ['Trade duties', 'The tariff on trade through colonies and outposts. Colonies only pay part of it when duties are outside their compact, and none at free ports.'],
  head: ['Head tax', 'Collected where you impose it, from each colonist.'],
  mono: ['Shipyard monopoly fees', 'Under a state shipbuilding monopoly, a fee on trade carried in your hulls. Colonies without crown monopolies in their compact smuggle around part of it.'],
  arms: ['State arms sales', 'Under state arsenals, arms sales to the colonies.'],
  tolls: ['State lane tolls', 'Tolls on the lanes you own, at the rate you set.'],
  ...Object.fromEntries(COS.map((co) => [`fees_${co}`, [`Charter fees from ${CO[co].name}`, `${CO[co].short}'s yearly share of what it earns from the charters it holds.`]])),
  cotax: ['Company profits tax', 'Your profits tax on what the companies earn in your realm, after their charter fees and what they keep from the taxman.'],
  outposts: ['State outposts', 'Each state outpost pays you 12 cr a year.'],
  tribute: ['Tribute', `A world taken in war pays the taxes it paid its old rulers: ${TRIBUTE} cr a year per million people, ${TRIBUTE_GARRISON * 100}% of it under a garrison and half without.`],
};
const COST: Record<string, [string, string]> = {
  campaign: ['Campaign', 'While a war lasts: 12 cr a year plus 4 per warship, and 3 more per warship while the navy is in enemy space, beyond its supply lines; all times what fuel costs (a quarter less from state depots or an open market, half as much again when Meridian\'s depots fuel a war against its customers).'],
  depots: ['State fuel depots', `Running the depots yourself costs ${FUEL.state.upkeep} cr a year.`],
  indemnity: ['Indemnities', 'Each lost war adds three years of payments at 40 cr per year.'],
  infrastructure: ['Frontier and port upkeep', 'Each colony beyond the first three adds to shared infrastructure costs (twice the extra count to the power 1.5). Ports also cost 1.5% of trade above 800 per year.'],
  supply: ['Blockade supply', 'Keeping a ship at the Maw costs 3 cr extra a year. Return to a member port to replenish stores.'],
  fleet: ['Fleet upkeep', 'Each warship costs 5 cr a year.'],
  lanes: ['Lane administration', 'Running state lanes. Each lane you run costs more than the last.'],
  yards: ['Running state shipyards', 'The cost of building every hull yourself under a state shipbuilding monopoly.'],
  arsenal: ['Running state arsenals', 'The cost of making arms yourself under state arsenals.'],
  interest: ['Interest to Meridian', 'What your debt costs each year, at the current interest rate.'],
  advance: ['Repaying advances', 'Advances cost 30% extra, taken out of next year\'s budget.'],
  ostrevan: ['Instalments to House Ostrevan', 'Each Ostrevan loan costs the same every year until it is paid off: interest plus part of the sum.'],
  bonds: ['Interest on treasury bonds', 'If Meridian cannot cover a deficit, suppliers take emergency bonds at five percentage points above market. Each bond pays its fixed rate every year until it falls due.'],
  garrison: ['Garrisons', `Each world you took in war costs ${GARRISON_COST} cr a year while you keep a garrison there.`],
  settlers: ['Supporting new colonies', `Each colony you found costs ${COLONY_SUPPORT} cr a year for its first ${COLONY_SUPPORT_YEARS} years.`],
  programs: ['Programs', 'What your programs cost: each one\'s bureaucracy, which grows every year, plus the funding you give its work.'],
};

/** Another empire, as far as you know it. */
/** A foreign government's view of you, why it moves, its policy and its outlook. */
function relBody(S: GameState, e: Rival) {
  const g = S.neighbours[e], rp = relPress(S, g), P = POLICY[g.policy];
  return row('Relations with you', `${Math.round(g.relations)} of 100`)
    + (rp.length ? rows(rp) : '<p>Frozen while you are at war with it.</p>')
    + row('Total', sg(sumP(rp)) + ' a year', sumP(rp) >= 0 ? 'pos' : 'neg')
    + (g.review > S.day ? `<p>Policy until year ${Math.floor(g.review / YEAR) + 1}: <b>${P.name}</b>. It ${P.does}.</p>` : '')
    + outlook(e).traits.map((t) => `<p>${lk(t)}</p>`).join('')
    + '<p>An embassy (60 cr, once every two years) adds 15. Each day counts toward the annual decision. Tariffs up to 12% add one a year, up to 20% cost one, higher rates cost three, before each government weighs them. A trade treaty needs 55 and ends below 40.</p>';
}

function empTip(S: GameState, e: EmpId): Tip | null {
  const I = EMPIRES[e];
  if (!I) return null;
  const W = foreignColonies(S, e);
  return {
    title: I.name,
    body: (e === 'hearth' ? '' : relBody(S, e as Rival)) + row('Government', esc(I.gov)) + row('Peoples', esc(I.peoples)) + (W.length ? row('Worlds settled', `${W.length}, about ${mil(W.reduce((a, r) => a + r.pop, 0))} million people`) : '')
      + (['ships', 'lanes', 'arms'] as const).map((k) => row(IND[k], MODE_LABEL[I.ind[k]])).join('') + row('Mint and credit', MINT[I.ind.mint].name) + `<p>${lk(I.desc)}</p>`,
  };
}

function sysTip(S: GameState, E: Econ, id: number): Tip | null {
  if (!S.sys[id] || S.sys[id].k === 'foreign') {
    const r = foreignWorld(S, id);
    if (!r) return null;
    if (!r.emp) return { title: `${r.name}, a free world`, body: row('Population', `about ${mil(r.pop)} million`) + `<p>${lk(r.desc ?? '')}</p>` };
    const I = EMPIRES[r.emp];
    if (!r.pop) return { title: `${r.name}: unsettled`, body: `<p>${lk(`Claimed by ${midName(r.emp)}, which has not settled it. Most of the region emptied in the Sundering.`)}</p><p class="tmore"><span class="tt" data-tip="emp:${r.emp}">About ${esc(midName(r.emp))}</span></p>` };
    return { title: `${r.name}, ${r.cap ? 'capital' : 'a world'} of ${midName(r.emp)}`, body: row('Population', `about ${mil(r.pop)} million`) + row('Government', esc(I.gov)) + (r.desc ? `<p>${lk(r.desc)}</p>` : '') + `<p class="tmore"><span class="tt" data-tip="emp:${r.emp}">About ${esc(midName(r.emp))}</span></p>` };
  }
  const s = sys(S, id);
  if (s.k === 'cap') return { title: `${s.name}, the capital`, body: row('Population', `${r1(s.pop)}m`) + row('Output', r0(E.out[0]).toString()) + row(lk('The navy'), r1(fleetStr(S)).toString()) + `<p>${lk(s.desc)}</p>` };
  if (s.k === 'haven') return tip(S, E, 'pir')!;
  if (s.k === 'site') {
    const who = s.dev === 'state' ? 'A state outpost' : s.dev ? `${CO[s.dev].name} works` : 'Undeveloped';
    return { title: `${s.name}: ${s.res.toLowerCase()}`, body: row('Run by', lk(who)) + (s.dev ? row('Output', r0(E.out[s.id]).toString()) : '') + more('outpost') };
  }
  if (s.k === 'wild') {
    if (s.found >= 0) return { title: `${s.name}: colonists on the way`, body: row('Sent by', FOUNDER[s.by ?? 'state']) + row('They land in', `${s.found - S.day} days`) + `<p>${lk(s.desc)}</p>` + more('colony') };
    return {
      title: `${s.name}: unsettled`,
      body: row('To found a colony', `${colonyCost(S)} cr`) + row('Then, for ' + COLONY_SUPPORT_YEARS + ' years', `${COLONY_SUPPORT} cr a year`) + row('Colonists land after', `${voyage(S, s.id)} days`)
        + row('How productive its people will be', `${s.prod}× a worker at Hearth`) + row(WORLDS[s.wt].name, `room for ${s.room} million`) + `<p>${lk(s.desc)}</p>` + more('colony'),
    };
  }
  if (s.unaligned) return { title: `${s.name} · free settlement`, body: '<p>Trades independently. Select the settlement to request terms for joining your realm.</p>' };
  if (s.sec) return tip(S, E, 'gw:' + id)!;
  const P = pressures(S, s, E).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 3);
  const owed = (['duty', 'head', 'levy', 'mono'] as const).filter((o) => imposed(S, s, o) && !s.compact[o]).map((o) => OBL[o].toLowerCase());
  return {
    title: `${s.name}: goodwill ${r0(s.gw)} (${sg(s.trend)} a year)`,
    body: rows(P) + row(lk('Remits to you'), `${r0(E.rm[s.id] || 0)} cr a year`) + (militia(S, s) ? row(lk('Militia'), r1(militia(S, s)).toString()) : '')
      + (s.rebels > 0.05 ? row(lk('Rebels'), r1(s.rebels).toString(), 'neg') : '')
      + `<p>${lk(owed.length ? `Paying outside its compact: ${owed.join(', ')}.` : 'Pays nothing outside its compact.')}</p><p class="tmore">Click to open. Hover <span class="tt" data-tip="gw:${id}">goodwill</span> for every cause.</p>`,
  };
}

/** Every glossary key, for tests. */
export const TERM_KEYS = Object.keys(TERMS);
