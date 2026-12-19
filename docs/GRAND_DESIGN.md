# Grand design

The long-term plan for *The Stars Our Hearts Desire*: what the game is at its greatest ambition, the setting it happens in, the systems it needs, and the road from today's prototype to there.

This is a guide, not a contract. When we learn that a course was unwise, we change this document through a pull request and record why in the decision log at the end. Section 10 lists questions still open for the owner.

**How to use it**
- **Owner:** this is the picture to react to. Anything marked *proposal* is Claude's suggestion and waits for your yes, no or changes.
- **Agents (Claude Code and Codex):** before starting a feature, find its phase in the roadmap (section 8). Build what the current phase needs. Don't build ahead, but don't make choices that a later phase would have to undo; if you see such a conflict, say so in the PR. Name the phase in your PR description.
- **Precedence:** `AGENTS.md` (how we work) wins over `docs/DESIGN.md` (the pillars, which hold at every scale), which wins over this document (where we're going). `docs/FOUNDING_CONVERSATION.md` is history.

---

## 1. The game in one page

You are the government of one of the successor states of a fallen human hegemony. You share a region of about 80 star systems with seven other empires, four great races, ambitious companies, pirates and free worlds.

You don't run your economy. Companies, colonies, haulers and governors do, for their own reasons. You set the rules they play by: which industries are state monopolies, which are chartered to a company and which are open to anyone; what you tax and what your colonies will accept paying; whom you borrow from and what they get for it.

Over about two centuries of pausable real time you expand by colony ship and hyperlane, keep your colonies from drifting away, manage the companies you made powerful, survive your own politics, and deal with rival empires through trade, treaties and war. You win by becoming the new hegemon, by dominating the region's economy, or by standing tallest when the era ends.

**What makes it different from other 4X and grand strategy games**
1. **The actors aren't on your side.** Other games add AI governors and players switch them off because they're dumb. Here, independent actors pursuing their own interests are the game, and you can always see why they do what they do.
2. **Monopolies are the defining choice.** Every important industry can be run by the state, chartered to a company or left open. Each setting makes money, power and trouble in different ways, and no setting is always best.
3. **Legitimacy is negotiated.** Colonies, subject states and population groups each have their own idea of what they owe you. Asking for more than that costs you.

## 2. Decisions so far

| Question | Decision |
|---|---|
| Real time or turns? | Pausable real time. A year is one budget cycle. |
| Who do you play against? | AI empires. Multiplayer later; the deterministic simulation keeps that door open. |
| How big is the map? | A region of 40–80 systems. Every colony and company should matter. |
| Tone | Grounded space opera. FTL and hyperlanes exist, but politics, trade and institutions drive the story. Aliens are strange, with understandable interests. |
| Races | Four great races: humans (the greatest at the start), the Antar, the Khlalomn and the Haskari. Races have variants, and some variants, such as Integrated cyborgs, are shared across races. |
| Empires | At least eight on the designed map, for replayability; some with one race, some with several. They differ at the start mainly in their monopolies. |
| Why are humans greatest? | A splintered hegemony: humans displaced the Antar, the sector's ancient rulers, built the Hegemony, and saw it break into rival successor states. |
| How does a game end? | About two centuries. Several ways to win early, otherwise the best standing at the end. |
| How do you start? | A hand-made map of the fallen hegemony with pre-made empires first. Random maps and custom empires later. |
| Who commands the fleets? | It depends on whose ships they are. Your state navy obeys you; levies, company fleets and mercenaries follow their own commanders. |
| Who are you? | The state itself, across centuries. Leaders and governments change, and the type of government changes what you can do. |
| Is this connected to the owner's other projects? | No. It is a standalone game. |
| Platform | A browser game in TypeScript for now. A desktop version can wrap it later. |

## 3. Pillars at full scale

The seven pillars in `docs/DESIGN.md` hold at every scale: govern, don't run; monopolies are a choice with a price; legitimacy is negotiated; economic actors are political actors; governors have their own agendas; everything is legible; a budget, not a bank balance.

Four more come with scale *(proposal)*:

8. **The same rules for everyone.** AI empires, companies and the player act through the same actions in the same simulation. An AI empire with a state shipbuilding monopoly pays the same costs you would. This keeps the world fair and every actor's behaviour explainable.
9. **Growth adds actors, not clicks.** In most 4X games a bigger empire means more micromanagement. Here a bigger empire means more governors, companies and colonies to manage *as actors*. The number of decisions you face stays about the same; they get bigger.
10. **Everything remembers.** Colonies, companies, governors and empires keep ledgers of favours and grudges. The game also keeps a chronicle, so a finished game reads as a history.
11. **Always playable.** Every phase of the roadmap ends with a complete, balanced game, smaller than the final one. We never spend months on a version nobody can play.

---

## 4. The setting

### 4.1 Tone

Grounded space opera. Ships cross the void slowly on their own drives, or fast along hyperlanes that someone built and someone maintains. There are no superweapons that settle everything; there are fleets, fuel, debts, charters and grievances. Aliens are truly different, in biology and in how their societies work, and those differences show up in the rules, not only the flavour text.

### 4.2 History *(proposal; the races' names are the owner's, other names are placeholders)*

**The Antari age.** For longer than humans have kept records, the sector belonged to **the Antar**. Their realm was old, ceremonious and slow, ruled by great houses whose genealogies run back thousands of years. They lit the first beacons and drew the first lanes, and a few of those beacons still burn.

**The human conquest.** About four centuries before the game starts, human ships arrived. Humans bred faster, learned the Antari beacon craft, and in a century of wars, treaties and marriages of convenience displaced the Antar from rule. The Antar live three to four centuries, so their eldest still remember the first human ships from childhood. To them the conquest is not history; it is memory.

**The Hegemony.** For three centuries the human **Hegemony**, ruled from **Hearth**, held the sector together with a lane network grown from the Antari one. Its power rested on monopolies: the state built and kept the lanes, built the warships, and licensed every colony. The Antar lived inside it as a subject people spread across many worlds; one fragment of their realm survived as a client kingdom. The Khlalomn and the Haskari traded and fought across its borders.

**The Sundering.** The network was the Hegemony's strength and its undoing. The more lanes it ran, the more they cost to maintain, and the more the lane offices swelled with corruption, just as the game's own rule says. The Hegemony borrowed from the great banks and companies to pay for upkeep, then defaulted; one bank seized whole provinces as collateral. Unpaid beacons failed one by one. Regions went dark, and their governors, cut off from Hearth, began ruling in their own name. Historians call it the Sundering.

**The start.** The game begins about a generation later. Two fallen empires now have heirs: Hearth claims everything the Hegemony ruled, and the Antari Throne claims everything the Hegemony took. The former provinces are states of their own, the companies that lent the Hegemony money are richer than some of its successors, and many lanes are still dark. Relighting them is one of the great prizes of the age.

Why this setting fits the game:
- The Hegemony fell for the reasons the game's rules make monopolies costly, so the history teaches the systems.
- The human successor states differ mainly in how they answered "what killed the Hegemony?": some restored state control, some chartered companies, some opened everything, and one is a bank.
- Two fallen empires give two kinds of claims, two kinds of nostalgia and plenty of reasons for war. The Antar carry the weight of an order older than anyone else's.

### 4.3 The four great races *(proposal for the details)*

Each alien race leans toward one way of running things, and humans, the adaptable ones, can go any way. This is a tendency, not a law: a race's empire can choose against its nature, at a political cost.

| Race | What they are | Society | Leans toward | What they accept owing a ruler |
|---|---|---|---|---|
| **Humans** | Numerous, short-lived, fast-growing, endlessly adaptable. Built the Hegemony and still hold most of its worlds. | Every form: monarchies, republics, technocracies, company towns. | Nothing in particular. Their successor states chose differently. | Varies colony by colony. This is where the prototype's compacts come from. |
| **Antar** (an Antari, Antari houses) | Ancient and long-lived (three to four centuries), slow-breeding. Ruled the sector before humans and were displaced by them. Now a people spread across many worlds, minorities in most. | Great houses as old as nations, which are family and firm at once. Precedence, ceremony, and records kept for millennia. | **Charters.** Handing an industry to a great house is how the Antar have always governed. | Trade duties and chartered monopolies, yes. Head taxes, levies and interference in house affairs, no. Anything that honours their precedence counts for more than it costs. |
| **Khlalomn** | Colonial organisms. Individuals join **choirs** that think by slow consensus, carried by scent and touch. A choir needs physical presence, so distance splits it. | Each world's choir is total inside and sovereign outside. A Khlalomn empire is a league of choirs that must agree. | **The state**, within each choir. Across choirs, nothing is harder. | Everything, to their own choir. To anyone else, their own empire's centre included, only what the choir has agreed. |
| **Haskari** | Large, solitary, long-lived. Each family holds its land and answers to no one it hasn't sworn to. | Webs of personal oaths. Breaking an oath is the worst thing a Haskari can do. | **Open markets.** Free traders, prospectors and the best mercenaries in the sector. | Military service and fixed dues, by oath. Trade duties and monopolies, never. |

**Mechanical hooks** (small rules, so the races play differently, not only look different):
- **Antar** remember longer: their ledger entries fade at half speed. Honours (titles, council seats, recognition of old claims) are worth more to them than to anyone. Antari minorities form trading networks between empires. Ruins and dark beacons across the map are Antari, and relighting one matters to every Antari in the sector. *Built (#54), the same rules in your realm and in the two Antari empires:* an Antari world grows at half the pace of a human one, in proportion to its Antari share (so the Throne, all Antar, grows slowest); each honour you pay them (Ostrevan's precedence, their tongue in your courts) lifts every Antari mood by 4 and the Throne's view of you by half a point a year; a trade treaty earns both sides up to 5 cr a year more through Antari traders, one cr for every four million Antar in your realm, times the partner's Antari share; and every dark lane relit, by anyone, is an Antari beacon burning again: the Throne +3, the Houses +2, and every Antari in your realm +1 mood for good (5 at most). Ledgers don't fade yet, so there is nothing for them to remember longer.
- **Khlalomn** worlds are actors in their own right: each choir is colony, governor and company at once. You can't order a choir; you persuade it, which takes longer than with any other people, and once it agrees it carries the decision out completely. Colonies too far from their parent choir form choirs of their own; lanes and communications keep choirs in touch, so their unity depends on the network.
- **Haskari** treat compacts as oaths. Breaking one costs extra goodwill and is remembered on every Haskari world. Keeping faith for a long time earns trust the same way.
- **Humans** grow fastest and take up new ways of life most readily, so their empires are the most varied and the most internally divided.

**Why the Khlalomn belong in a game about centralization.** They look like the most centralized people in the game, but they are centralized only at the smallest scale. A choir is one mind, so it can't be divided; but two choirs are two minds, and no Khlalomn empire has ever been one choir. The higher you go, the less anyone can command anyone. The tension between centre and parts isn't missing from their game; it is at its sharpest:
- **Playing them** means holding together a league of absolutes. Every world is perfectly loyal to itself. You govern by persuading choirs, which is slow, and every colony you found is a future choir with a will of its own. Expansion and unity pull against each other harder than for anyone else.
- **Their private sector is the Strays**, Khlalomn who left their choirs and live as individuals. Opening markets lets the Strays trade, build and grow the economy, and every Stray is a Khlalomn the choirs have lost. The monopoly dial stays a real choice for them.
- **The network is their nervous system.** Lanes and communications decide whether distant choirs stay in touch or drift apart, which makes those two sectors more important to them than to anyone else.
- **As a minority in someone else's empire** they are the hardest people to govern: a choir can't be split, bought piece by piece or played off against itself. It bargains as one.

The owner has accepted this design. If they feel too collective in play, the agreed fallback is to make choirs smaller, one per city instead of one per world, so even a single Khlalomn world has several choirs that disagree.

### 4.4 Variants

A population group has a race and can have variants. Some variants belong to one race. Others are **shared**: ways of life that humans invented and other races took up. A group can have at most one shared variant and one of its race's own, so an Integrated, Unhoused Antari is possible.

**Shared variants** (any race):

| Variant | What sets it apart |
|---|---|
| **Integrated** | Cyborg. Long working lives, low birth rate. Depend on spare parts, so they care fiercely about who controls fabrication and arms. Integrated Khlalomn can't join a choir, so they are always Strays. |
| **Voidborn** | Born in habitats and ships; can't settle high-gravity worlds. Live by trade, and care most about lanes, tolls and free movement. |
| **Adapted** | Reshaped for harsh worlds, by human gene work or old Antari biocraft. Can settle marginal planets. Frontier people with strong local loyalties. |

**Variants of one race:**

| Race | Variant | What sets it apart |
|---|---|---|
| Humans | none of their own | Their variety comes from the shared variants, which they invented. |
| Antar | **Housed** | Members of a great house; act through it. |
| | **Unhoused** | Cut off from their houses. Individualists who drift to open markets, mercenary work and piracy. |
| Khlalomn | **Choired** | Part of a choir; act as one. |
| | **Strays** | Left or lost their choir and live as individuals, often among other races. Prized as negotiators and go-betweens. |
| Haskari | **Oathsworn** | Bound to their families' oaths. |
| | **Free companies** | Bands that sell their oaths for pay: the sector's mercenaries. |

What exists today: the prototype has one population number per colony and one Antari minority homeworld, Velan Reach, an old Antari seat inside the Restoration.

### 4.5 The empires at the start *(proposal for the designed map)*

Eight empires, for replayability, each distinguished above all by its monopolies. "Ships / lanes / arms" are the three industries that exist today; later sectors (section 5.1) get starting settings too. The empires differ in size as well, so some are harder starts than others.

| Empire | Peoples | Government | Ships / lanes / arms | Its situation |
|---|---|---|---|---|
| **The Hearth Restoration** | Humans; Antari and Adapted minorities | Bureaucratic monarchy: the Chancery | State / state / state | The old capital. Largest and most prestigious, claims the whole Hegemony, inherited its debts and its brittle compacts. The prototype's cluster belongs here. |
| **The Throne of Antar** | Antar only | Ancient monarchy with a council of elders | Charter / state / state | The last fragment of the Antari realm, a client kingdom under the Hegemony and free again. Small, poor and ancient; its beacons are the oldest still burning. Every Antari in the sector looks to it. A hard start. |
| **The Antari Houses** | Antar (Housed and Unhoused); human minorities | Council of great houses electing a speaker | Charter / charter / charter | Former Hegemony provinces where the great houses took over when Hearth fell. Rich, patient and practical; reveres the Throne and has no wish to obey it. |
| **The Kessa Free Ports** | Voidborn humans and Antari; Haskari traders | Merchant republic: an elected council of trading houses | Open / open / open | Small territory, enormous trade. Rich, poorly defended, full of smugglers. |
| **The Integrate** | Integrated humans and Integrated Antari | Technocracy: a council of engineers | State / charter / state | Defined by a way of life, not a race. Holds the parts and fabrication every cyborg in the sector depends on. Disciplined and short of people. |
| **The Vantor Concession** | Humans, Voidborn and Antari | Corporate board answering to shareholders | Open / state / charter | The provinces the Vantor Bank seized as collateral when the Hegemony defaulted. Efficient and rich; its colonies owe it what their contracts say and not a credit more. |
| **The Khlalomn Choirs** | Khlalomn only | A league of choirs; the centre is a choir of envoys | State / state / state | Outside the old Hegemony. Each world unshakeable, the whole slow to agree; every new colony may become a choir of its own. |
| **The Haskari Marches** | Haskari, Unhoused Antari, human outcasts | Confederation of oaths with a weak centre | Open / open / open | Loose, warlike, a haven for mercenaries and for those who fled the others. |

Two single-race empires and six mixed. Humans are the majority in four empires and present in six, so they are the greatest race at the start. With eight empires the designed map sits near the top of the 40–80 range, at about 80 systems.

### 4.6 Actors that aren't empires

- **Companies.** The **Meridian Combine** (from the prototype) is the biggest and works across borders: chartered in one empire, banned in another, lending to both. Others rise during the game: Antari houses, Integrate fabricators, Free Port trading houses, mercenary companies. Companies compete with each other for charters and with governments for influence.
- **Pirates.** Havens like **the Maw** grow with trade and with easy access to ships and arms.
- **Free worlds.** Independent systems, mostly behind dark lanes, that can be persuaded, bought or conquered.
- **Seceded colonies.** When a colony breaks away it becomes a small actor of its own, possibly an empire if it grows.

---

## 5. Systems at full ambition

For each system: what it is in the finished game, what exists today, and the phase that builds it (section 8).

### 5.1 Economy and the monopoly dial

Private actors produce, carry and sell; you tax, regulate and choose who may do what. Each sector has three settings: **state monopoly**, **charter** (to a named company, on terms) or **open market**.

| Sector | State monopoly | Charter | Open market | Status |
|---|---|---|---|---|
| Shipbuilding | Fees on every hull; dear ships, slow growth | A company builds and pays you a share | Cheap ships, fast growth, rebels get ships | Built |
| Hyperlanes | You build and toll; upkeep grows with the network | A company builds where it pays | Anyone builds and tolls | Built |
| Arms | Secure, costly, good quality | Cheaper, worse, and the maker lobbies for war | Cheap; militias, pirates and mercenaries arm | Built |
| Colonization | Loyal colonies at your own absurd cost | The holder founds company towns with its own money; they pay it a share, lean its way and owe you less | Companies and free settlers race for worlds; independent-minded colonies that cost you nothing | Built (first version) |
| Resource sites | State mines | Grants to companies | Prospectors | Partly built |
| Private force | Only state forces exist | Licensed military companies | Anyone may hire mercenaries | Partly built (mercenaries) |
| Communications (FTL relays) | Censorship and surveillance | A company sells information | News flows freely, including to rebels | Built (#47) |
| Mint and credit | You issue money; risk of inflation | A chartered bank lends to you and gains leverage | Private banks and currencies | Built (#53) |
| Fuel | You can strand a rebel fleet; widely resented | A company controls the depots | Cheap fuel for everyone | Built (#63) |
| Emigration | You control who leaves | Companies recruit and ship settlers | People move freely and vote with their feet | Built (#45) |

In the finished game a charter goes to a named company through bids, with terms (share, length, obligations). Charters expire and come up for renewal, and holders lobby, threaten or bribe to keep them. *Since #67, a charter that comes up for renewal is auctioned: every company that wants that industry bids a fee and a share, shaped by its opinion of you, and the holder may match the best rival.*

**Monopolies are hard to change.** Much of the game's texture comes from the different starting positions, not from flipping switches. Establishing a monopoly, state or chartered, takes great political effort. Abandoning one is easier, but it is a large sacrifice, because getting it back is so hard. Once changed, an industry stays as it is for years. The best moment to change course is when a charter runs out.

### 5.2 Companies

Several companies with their own cash, opinion of you, interests and political weight. They bid for charters, lend money, build lanes and sites, lobby, and, when shut out, turn to smuggling, arming pirates and funding your opposition. A company can operate in several empires, which makes it leverage for you and against you. *Today: five companies.*
- *The Meridian Combine and House Ostrevan are there from the start. Since #26, a refused Meridian bargains back: its directors return a year later and you choose between a four-year observer on your council (−5 authority a year) or a three-year freeze on new credit plus four years of opposition in Kessa Ring and its company towns.*
- *Three more open offices when your policies bring them (#66): the Sable Exchange (a trade treaty with the Free Ports, or open shipyards), Corvane Fabricators (a treaty with the Integrate, a research program, or a navy of six warships) and the Grey Lantern Company, Haskari mercenaries (open arms, or a war). Each wants different charters and runs them differently.*
- *Charters are auctioned when they come up for renewal (#67). Bids must cover the lanes they buy, and fees are paid in real cash.*
- *A profits tax, up to 40%, is levied on what companies earn in your realm (#68). They avoid part of it by their weight and their distrust, and the merchants resent it above 10%.*
- *Each year a company keeps a 250 cr reserve and puts half of the rest to work (#69): it invests in your busiest worlds if it likes you, pays its shareholders if it is wary, and moves the money abroad, partly into foreign treasuries, if it distrusts you.*
- *Companies can run some of your programs under contract (#70).*

### 5.3 Budget and money

A yearly budget; unspent money flows into a service you choose, as in Star Ruler 2: colonial relief (the default), the navy, paying down debt, extra funding for programs, or the reserve, which keeps it all and is spent automatically once the budget runs out (#35); you can draw on next year's budget at a loss; debt is always owed to someone (a company, a bank, another empire) who gains leverage over you; default is a political crisis. A mint and inflation, if you run a state mint (#53). *Today: all of this except other creditors and default. Since #26, a deficit beyond your available credit is paid to suppliers in bonds at the market rate plus five points, so overspending is never free.*

**Debt and credit.** Big things, colonies above all, cost far more than a year's budget, so the player must borrow, and choosing whom to owe is a political decision, not a bookkeeping one. Each lender has its own price:
- **Meridian's credit line.** Borrow and repay at any time, at a floating rate that rises the more you owe. Meridian gains leverage: it calls in debt when it is unhappy and takes charters in place of repayment. *Built.*
- **House Ostrevan's long loans.** A fixed rate and a fixed yearly instalment over many years. Cheaper than Meridian, but Ostrevan lends only when it thinks well of you, and a missed instalment is never forgotten.
- **Treasury bonds**, sold to your own people. A fixed rate set by your credit on the day you issue them, interest every year, and the whole sum due at maturity. No company gains leverage, but when the bonds come due you repay or roll them over at whatever your credit is then.

**Credit** is one number, with its causes shown like any other: what you owe against your revenue, your reserve, your authority, and any past default. It sets the rate on every new loan and bond. **Default**, failing to pay what is due, costs authority, ruins your credit for years and angers whoever you failed.

**Programs** are the other budget drain. They are institutions you fund: colonial relief, industrialisation, research, a naval academy, a frontier constabulary, a colonial civil service, a public information office, an office of Antari affairs, a revenue service, a colonial development bank, a settlement office and a board of trade. Establishing one costs authority; abolishing one costs much more, and whoever it served resents it. Each has a budget for its work with diminishing returns, and someone to run it. They pile up as small, permanent drains: a real bureaucratic creep. *Built (#12).*
- **Who runs a program** (#70). A state bureau does the work fully, but its overhead grows 6% a year by itself. A company under contract keeps 15% of the work funding as its margin, which never grows, and does the work better or worse by its trade; it takes a contract only while it thinks well of you. The colonies, on grants, need only a small office at Hearth and are glad to run their own affairs, but achieve three quarters of the effect. Handing a program over costs authority and half of how far it had grown, and takes work from the Chancery.
- **Reviews** (#70). A review cuts a bureau's overhead back to what a new one costs, for 10 authority, at most once every five years; the Chancery resents each review for three years.
- **Programs that work on the economy** (#71). The revenue service collects up to 15% more customs, duties, monopolies and head taxes, cuts company tax avoidance and governors' skimming, and exposes skimmers; it pays for itself only in a realm with real revenue. The development bank lifts colonies that fall behind. The settlement office makes your colony expeditions and young colonies cheaper. The board of trade makes trade more efficient.

**Taxes.** Customs, trade duties, crown monopolies, head taxes and, since #68, a tax on company profits. Each is collected through the colonies' compacts or from the companies, so each is also a political choice.

### 5.4 Colonies, compacts and populations

Each colony has a **compact**: what it accepts that it owes you. Demands inside it are cheap; outside it they cost goodwill and can start a rebellion. Compacts drift with gratitude and betrayal.

At full scale:
- **More obligations.** Trade duties, head tax, military levy, crown monopolies; and since #46: **the official creed** (imposed per colony: rebels arm at three-quarters pace, +1 authority a year per colony up to 5, −2 goodwill outside the compact, Antari moods −6), **appeals to your courts** (imposed per colony: expose a skimming governor within the year, −1 outside the compact), **emergency aid** (by agreement only: in a deficit year each colony that owes it sends up to 0.5 cr per million people before you draw the reserve or borrow) and **your governor** (by agreement only: whether you appoint, audit and recall the governor; autonomous colonies and protectorates don't). To add: garrisons.
- **Population groups.** Each world holds groups defined by race and variants, each with a size, a mood and its own wants. A world's goodwill comes from its groups. Groups migrate between worlds and empires. A group that is a minority everywhere but the majority on one world defends that world's compact hardest.

**Rising expectations.** A colony judges you against what it has grown used to: as it grows richer than it was, it wants more every year. A company grows harder to please as it grows heavier. What kept them content early on is not enough later, so the late game is tenser than the early one. *Built (#13).*

**Goodwill and consent are separate** (#25). Goodwill is how a colony feels about you; **consent** is what its assembly will agree to. Consent drifts toward the colony's traditions and falls when you overstep the compact, and an autonomist governor resists new powers. A colony offers to add an obligation to its compact only at 70 goodwill *and* 60 consent. **Emergency relief** (40 cr, once every two years) lifts goodwill toward 50 but never buys consent. Lifting an obligation stops its pressure but earns no thanks unless the colony asked for it (#23), so goodwill can't be farmed by imposing and lifting taxes.

*Today: compacts with four obligations, goodwill and consent with causes, a ledger, one minority homeworld, rising expectations, emergency relief, and a local aid request on every frontier world (#24). Population groups (#37): every world's people are made of groups (race, variants, share), and each group's mood shows the world's goodwill with a lean of its own (the Antar resent head taxes and levies and watch the Throne; the Voidborn mind tolls). Since #45, a people's own grievances or contentment (its mood beyond the world's goodwill, apart from being a small minority) move goodwill by 0.2 a year per point, times its share; and a people whose mood is below 40 migrates, up to 6% of it a year. The **emigration** sector decides where: *state control* (the default; only between your own worlds, at half pace, and no newcomers), *company recruitment* (to your youngest colony; both companies like it) or *free movement* (half leave the realm and grievances weigh half; newcomers, Voidborn and Unhoused Antar, arrive at worlds above 60 goodwill; Voidborn and Unhoused moods +5). Changing it costs 10 authority and locks it for 2 years. New obligations: see above (#46).*

**Worlds with character, crowding and coming of age** (#73–#75). Every world has a **type** (garden, temperate, ocean, cold, arid, volcanic, tidally locked, habitat, dome) and a **room**: how many millions it holds. People grow at the full pace until a world is half full, then more and more slowly, and not at all when it is full. A harsh world slows growth for everyone except the peoples made for it (the Adapted on cold, arid, volcanic and tidally locked worlds and in domes; the Voidborn in habitats, domes and on ocean worlds). Above 65% of its room a world is **crowded**: up to −3 goodwill a year. From half full, people leave a world to **seek room** elsewhere, up to 2% a year, wherever the emigration sector lets them (half as many under state control; to your newest colony under company recruitment; a quarter go abroad under free movement). A colony also **comes of age**: as it grows larger, older under your rule and farther from Hearth, the consent it settles toward falls, and while it is still a chartered colony it wants more say (up to −2 goodwill a year), so the ladder of autonomy is a question every long reign must answer. Distant colonies feel the centre less (up to −1 a year), and the gains from trade, company loyalty and Meridian's charters were lowered so that content colonies are earned.

### 5.5 Governors and subject states

Governors have traits (today: loyalist, mercantile, autonomist, corrupt) and ambitions: a career, local autonomy or a family fortune, and they remember how you treated them. *Built in a first version (#28):* every six years a stable governor opens a local project, paid by local subscriptions (+0.025 output per million) or by a company patron (60 cr for +0.06, a local ally for that company, and weight in the colony's votes). Project contracts can hide skimming; honest governors face the same audits. A governor's supporters change compact votes and what a recall costs.

Between a core province and a foreign ally sits a **ladder of autonomy**: core world, chartered colony, autonomous colony, protectorate, puppet state. Each rung is a compact template. Puppets resist less but still negotiate. Colonies climb and fall on the ladder through petitions, crises and force. *Built (#44):* every colony has a rung. **Core province**: its compact holds all four obligations; goodwill −1 a year (no home rule). **Chartered colony**: the usual standing, compact as negotiated. **Autonomous colony**: owes no head tax or levy and cannot be made to pay them, chooses its own governor (no audit or recall); goodwill +2. **Protectorate**: owes nothing and pays no duties, chooses its own governor, stays in the realm; goodwill +3. **Puppet**: a government you installed; compact accepts duties and monopolies, goodwill −2, rebels arm at half pace, +15% to negotiate. Moving: a colony that dislikes how closely it is governed asks for home rule (grant: one rung looser, goodwill +8, consent +10; refuse: goodwill −6, consent −10); a self-governing colony that is raided or on a war front asks to be taken in; you can integrate a willing colony (goodwill and consent 55 or more, 25 authority) or grant home rule unasked; a colony retaken by force becomes a puppet. Free settlements that join under home rule are autonomous colonies. Foreign protectorates and puppet states of other empires: phase 6.

**Governors' terms** (#76). A governor serves six to eight years. When a term ends, a colony that lets you appoint its governor asks you to reappoint them or choose one of three candidates of different kinds: a crown servant (Chancery support +3), a company's choice (its opinion +3), the local assembly's choice (goodwill +3, consent +5), or one who offers 20 cr toward the costs of office, who may be skimming. A governor caught skimming can't be reappointed, and one who leaves with local backing is missed. A self-governing colony elects its own. The founding governors' terms end in the first years of a reign.

### 5.6 Politics at home

You are the state, not a ruler. Each empire has a **government type** with its own **power blocs** (for example, the Chancery, the navy and the old families in the Restoration; trading houses and dock guilds in the Free Ports; the great houses and the elders at the Antari Throne). Blocs support or oppose you, and their support feeds your **authority**, the second currency you spend to push past what others think they owe you.

Leaders change through elections, successions or coups, and a new leader shifts what the blocs want. A revolution can even change your government type. The game goes on, because you are the state, not the person. *Today (Phase 4, PR #42): the Restoration is a **bureaucratic monarchy** with three blocs. **The Chancery** likes state monopolies and programs and dislikes charters, open markets and unrest it must police (and Meridian's council seat). **The navy** likes a strong fleet, victories and pirates kept down, and dislikes defeats, free-running pirates and mercenaries. **The old families** follow the goodwill of the three original colonies and dislike Antari honours, Ostrevan precedence and heavy debt. Each bloc's support (0 to 100) drifts back toward 50 by a fifth of the gap a year. Authority each year is +10 for the ordinary business of government plus (support − 50) / 5 from each bloc, half as much again for the bloc the monarch favours, plus Meridian's observer and propaganda as before. The monarch ages; past 60 they may die each year ((age − 55)%), and the heir favours a bloc of their own. A bloc below 15 support that the monarch doesn't favour has a 40% chance a year of a palace coup. PR #43 adds the second type, the **constitutional assembly**: its blocs are the merchant interest (open markets and charters, low tariffs, no defaults), the colonial deputies (every colony's goodwill; against head taxes and levies) and the old families; the Chancery serves the ministry rather than sitting in it. Every 5 years an election gives the ministry to the bloc with the most support, give or take the campaign (+0–20), with a mandate of up to 15 authority. A bloc below 15 brings down a ministry at least two years old: an early election and −10 authority. Colonies gain +1 goodwill a year from sitting in the assembly (+2 in #43, halved in #48 so that an assembly is not simply better). **Reform** (60 authority, not at war) grants a constitution, or restores the crown if the old families are at 60 or more. **Revolution:** when a government's blocs average below 25 at a year's close, there is an even chance it falls to the other type, with blocs reset to 50 and authority cut to 20 at most. A monarchy rewards running the state yourself; an assembly rewards an open economy and content colonies.*

**Bloc demands** (#77). Now and then, more often when it is unhappy, a bloc of your government asks for something specific with a two-year deadline: the navy for more warships, the Chancery for a monopoly or a program, the merchants for lower tariffs or an open market, the colonial deputies for relief or home rule, the old families for lower head taxes or less debt. Meet it and the bloc's support rises by 6 and your authority by 5; fail and both fall as far. A bloc waits at least three years between demands. This gives politics a pulse and authority something to answer to.

### 5.7 Expansion: colony ships and hyperlanes

The owner's original idea:
- **Colony ships have cargo slots:** colonists, building materials, and hyperlane beacon kits.
- Ships can fly anywhere within range off-lane, slowly. Lanes are much faster.
- A colony ship that stops somewhere can found a colony, set a beacon, or both. Beacons drawn between systems make lanes, so the network grows like a railroad.
- Lanes need upkeep. Unpaid lanes decay and go dark, the way the Hegemony's did. Dark lanes from the Sundering can be relit.
- Running a big network costs more per lane, which is why the state can't easily own everything.
- Who founded a colony shapes its compact: state colonies start loyal, company colonies start as company towns, free colonies start proud.
- **Colonization costs an absurd amount.** Founding a colony costs several years of the whole budget, plus support while it finds its feet, so no empire can pay for one from its revenue. You must borrow (section 5.3), and the colony repays you over decades, if it stays loyal. This makes debt and credit part of every expansion decision.

**Free settlers and company expeditions** (#27). Under an open market, free settlers who land don't become your taxpayers automatically. They trade as neighbours, may leave (2% a month), and join only if you agree terms: a duty-paying port for 120 cr, or home rule with no obligations at first. A chartered company saves for its own expeditions before spending on lanes, with private backers covering part of the cost (200 cr for Meridian, 300 cr for Ostrevan). A state expedition still costs 800 cr plus support.

**Gateways (#36), as the owner described them.** A colony ship has three slots: colonists, construction materials and a hyperlane gateway. A ship can also carry a gateway alone. When it arrives, the gateway is lit and linked to the nearest lit gateway, so the network grows like a railroad, one station at a time, and its shape follows geography. Construction materials make a stronger colony: half as many colonists again, and half the years of support. Every capital starts with a gateway; empires start with none to two working lanes, Hearth with one (to Tarrow). Who may light gateways follows the hyperlane sector: only you under a state monopoly, only the holder under a charter, anyone under an open market. Companies and independent haulers send their own gateway ships, visible on the map, to wherever a link pays.

*Today: gateways, tolls, network upkeep, ships moving on and off lanes, and the Old Trunk (#21), the one old lane left: the Hegemony's dark highway across the region, which wakes, for free, wherever gateways burn at both ends of a stretch. (A dense dark network was tried and dropped: empires would only retrace it.) Still to come: ships you redirect in flight, and neighbours lighting their own gateways.*

**Lane upkeep and decay (#39).** Every lane has a condition. The state pays for its lanes as network upkeep, unless you stop maintaining one or the treasury can't pay its suppliers at the year's close. A company pays 6 cr a year a lane from its cash and lets a lane go when its tolls don't cover that; independent haulers keep a lane up only while it carries enough trade. An unpaid lane loses a third of its condition a year and goes dark; a colony whose lane a company is letting go asks you to take it over. A dark lane between two lit gateways can be relit for 60 cr by whoever may light gateways, and companies and haulers relight the ones that pay.

**Other empires' empty claims (#40).** Every empire claims far more than it has settled. A colony ship (yours, a company's or free settlers') may settle an unsettled claim within 400 of a world you hold; none is in reach at the start, so the frontier comes first, and each new colony brings more claims within reach. The claimant loses 15 relations with you, whoever's colonists landed, and neighbours stay off a claim your colonists are flying to. A settled claim joins your realm like any colony: trade, lanes, the navy. With the frontier and the claims it opens, a realm can grow past twenty worlds.

**Choose your colonists** (#78). A state colony ship carries the settlers you choose: **humans**; the **Adapted** (20 cr more), who grow at the full pace on harsh worlds; or **Antari volunteers** from House Ostrevan (15 cr less, only while its opinion of you is 50 or more; Ostrevan +4, the old families −3), who breed slowly and make an Antari colony. The colony ship card shows how fast each would grow on that world, so a world's type now shapes who you send there.

### 5.8 Military

Who commands depends on whose ships they are:
- **State navy:** obeys you directly. Its quality depends on your arms setting.
- **Colonial levies:** crews and ships under colonial captains. They defend home eagerly and fight far away reluctantly.
- **Company fleets:** protect company interests. You can hire them; they may refuse to fight their own customers.
- **Mercenaries:** loyal to their pay. Late pay, and they may switch sides.

Fleets need fuel and supply along lanes. Battles resolve automatically and produce readable reports. Conquered worlds arrive with hostile compacts and long grudges, so conquest is a burden as well as a prize. An arms industry in private hands lobbies for war, because war means contracts.

*Today (first versions of phase 6):*
- *One state fleet, mercenaries, pirates, levies as strength.*
- *Supply at the Maw (#29). A blockade holds the pirates only as far as the fleet outmatches them, and some raiders can still slip out to a resource site for two years. Each ship there costs 3 cr a year more; after a year of stores the blockade weakens to a fifth, and a further year costs a ship. Member ports repair and resupply.*
- *Limited border wars (#30–31). You can challenge a neighbour over a member port (60 cr, 20 authority); a neighbour at 15 relations or less, with four ships and 60 cr, can challenge you. One front, first side to two victories. Your chance in each battle is your share of the strength there (navy plus the port's militia). A treaty prevents war. Victory brings up to 150 cr; defeat costs 40 cr a year for three years; peace lasts five years. No occupation or annexation yet.*

*Still to come: levies, company fleets and mercenaries with their own commanders, fuel, occupation, conquered compacts, war weariness, the arms lobby.*

### 5.9 Rival empires and diplomacy

AI empires run on the same rules as you. Treaties: trade pacts and tariffs, lane access and tolls, non-aggression, alliances, vassalage, and **federation**, a pooling of sovereignty that is the peaceful road to hegemony. Empires keep ledgers of favours and grudges like colonies do. Companies cross borders and draw empires into each other's affairs. *Phase 5.*

*Built in a first version (#30):* the seven other governments act on a simpler regional model, not a copy of your own simulation. Each collects taxes from its population, pays for its ships, commissions more when it feels threatened, and settles its empty claims at 800 cr each, nearest first. Select a foreign world to send an embassy (60 cr, +15 relations, every two years), sign a trade treaty (55 relations and 10 authority; each partner gains trade income) or leave one. Your tariffs move every neighbour's relations. A treaty breaks if relations fall below 40.

*Personalities (#34):* each government's monopolies and temperament now shape what it does. Its shipbuilding monopoly sets what its warships and colonies cost (state yards dear, an open market cheap), chartered arms makers lobby for a bigger navy, and each keeps a different reserve before paying for a colony. Every five to eight years it chooses a policy at random, weighted by its temperament and its situation: expansion, rearmament, trade or thrift. So the Vantor Concession and the Antari Houses spread fast in one game and slowly in the next, while the Integrate and the Throne stay small. Its view of you moves for reasons shown cause by cause:
- your tariffs, which count twice with the Free Ports and half with the Integrate and the Marches;
- a trade treaty, and its own trade policy;
- a drift back toward its usual view of you;
- one concern of its own: the Throne watches how you treat Velan Reach, the Antari seat; the Houses follow the Throne; Vantor judges how you treat your creditors; the Marches weigh your navy against theirs.

The Khlalomn Choirs change their minds at half speed and never start a war.

*Governments dealing with each other (#49):* every pair of governments has a standing out of 100, which moves each year for reasons shown cause by cause. It drifts back toward their usual standing: 45, plus 20 between the two Antari realms, plus 5 if they run their shipyards the same way or minus 5 if one keeps a state monopoly and the other an open market, and minus 10 with the Marches. Neighbours (worlds within 650 of each other) lose half a point a year, and a point more while either is rearming. A trade policy and a treaty each add one. At 55 two governments sign a trade treaty, which earns each of them a few cr a year, and it lapses below 40. A government arms against a neighbour it distrusts (below 35) as it would against you, and says so. Your own treaties count: trading with a government's treaty partner pleases it (+0.5 a year), and trading with one it distrusts annoys it (−1).

*Tariffs between empires (#50):* each government charges a tariff that follows from its shipyards and its policy: 16% behind state yards, 12% behind chartered ones and 6% for an open market; the Integrate adds 4, a trade policy takes 4 off, thrift adds 3 and rearmament 2. Against you it rises by 5 while your own tariff is above 20%. Its duties bring in a quarter of its tariff in cr a year for each trading partner, plus one. A tariff costs trade: every treaty with it earns 2% less for each point above 10%, and 2% more for each point below. Above 15% it annoys the neighbours, those that live by trade most.

*Non-aggression pacts and lane access (#51):* you can sign a non-aggression pact with any government at 45 relations for 5 authority. While it holds, neither side may challenge the other, and a government that distrusts you does not arm against you. Ending it takes a year's notice: you give notice for −10 relations, and a government gives it when its relations with you fall below 20. Neighbouring governments sign pacts with each other at 45 and renounce them below 20; a pact replaces the friction of a shared border. With a trade treaty and 50 relations you can open your lanes to a government's traders: they pay about 5 cr a year in tolls to whoever runs your lanes (your treasury, the charter holder or the haulers), and it likes you half a point a year more.

*Companies working across borders (#52):* Meridian trades in the Free Ports, Vantor, the Marches and the Houses; House Ostrevan, one of the great Antari houses, in the Houses, the Throne and the Free Ports. Each earns 3 cr a year in each, 3 more where you have a trade treaty and 1 more where you open your lanes, less a high tariff and nothing during a war there. Your dealings there move its opinion of you: +0.5 a year for each trade treaty where it does business, −1 for each quarrel (relations below 25), −3 for a war. What it thinks of you is heard abroad, as a cause of each government's view of you: a tenth of a point a year for every 10 points of opinion above or below 50, twice that for Ostrevan in the Houses. When a government offers a trade treaty, the companies that trade there urge you to sign, and like you 3 points more if you do.

*The mint (#53):* every empire runs its mint one of three ways, and it shapes how its government pays its way. A state mint (the Throne, the Integrate, the Choirs) prints up to 60 cr a year for a warship it needs, and inflation eats into its taxes; a chartered bank (the Houses, Vantor) lets it overdraw by 150 cr at 8%; private banks (the Free Ports, the Marches) raise its taxes by 5% but it can neither print nor borrow.

*Still to come:* internal politics and freight across borders. The free worlds (Lastlight, Nimbus, Orrery and Gallowmere) are settled and independent; taking them would be conquest or federation, which belong to phases 5 and 6.

### 5.10 Research and great projects

Research follows the same dial:
- **State labs:** you choose the direction; slow and secure.
- **Corporate R&D:** fast in profitable directions; companies own what they find and charge you for it.
- **Open science:** fast and cheap, and it spreads to everyone, rivals included.

Technologies unlock sectors, ships and **great projects**, such as relighting a dark lane trunk or building a shipyard ring. Great projects are built by the state or by whoever holds the relevant charter, on their terms. The tree stays small; each technology should change a decision. *Phase 8.*

### 5.11 Petitions, events and the chronicle

Petitions, requests waiting on your desk with deadlines and concrete options, stay the heart of the minute-to-minute game. Crises come from what actors do, not from random dice. The chronicle records the game's history, and when the game ends it reads as the history of your era. *Today: petitions and a log. The chronicle: phase 7.*

---

## 6. Winning and losing

A game covers about two centuries. *(Proposal for the details:)*

**Ways to win**
- **Hegemony.** Hold, or bind by federation or vassalage, the Hegemony's old core worlds and most of the region's population, and keep that for twenty years. Any empire can do it, human or not; an alien hegemon is a fine ending.
- **Prosperity.** Your economy, including companies based in your empire, carries more than half of the region's trade for twenty years.
- **Standing.** If no one has won when the era ends, the highest standing wins: prosperity, legitimacy, power and honoured debts.

**Ways to lose**
- Your state ceases to exist: conquered, absorbed into another, or broken until only the capital remains.
- *Proposal:* a coup, revolution or company takeover is not the end. You play on as the new regime, under its new constraints. Today the prototype ends the game with "Company rule"; in the full game that becomes a regime you must climb out of.

## 7. What the player does

- **Minute to minute:** answer petitions, watch actors' moves and their reasons, react to crises, move the state navy, adjust tariffs and tolls.
- **Year to year:** set the budget, award and renew charters, decide where colony ships go and what they carry, negotiate compacts, sign treaties, appoint and recall governors, court the power blocs.
- **Across the game:** shift the empire between state, charter and open as war and peace change what control is worth; climb toward one of the victories; survive the companies and colonies you empowered on the way.

The test for every new feature: does it give the player a decision about an actor who wants something, or does it give the player a chore? We build the first kind.

---

## 8. Roadmap

Each phase ends with a complete, balanced, playable game. Phases are in order, but small items from later phases can come early when they're cheap and useful.

| Phase | Name | The game at the end of it |
|---|---|---|
| 0 | Prototype | **Done.** One cluster, one empire, one company, three industries, pirates, 30 years. |
| 1 | Prove the core | **Built; waiting on playtests.** The same slice, fun and readable for a new player, with two companies bidding for charters. New interface (#32). |
| 2 | Foundations for scale | **Built** (#6, #20, #37, #38). The same game on a data model that can hold many empires, races and a big map. |
| 3 | Expansion and the lane network | **Built** (#20–#22, #27, #36, #39–#41). Frontier worlds, the Old Trunk, colonization as a sector, free settlers, colony ships and gateways, lane upkeep and decay, other empires' claims; a game grows from a few worlds to twenty or more. |
| 4 | Politics at home | **Built** (#25, #26, #28, #42–#48). Power blocs and authority from them; the bureaucratic monarchy and the constitutional assembly, with successions, coups, elections, reform and revolution; the ladder of autonomy; peoples' moods and migration; the emigration and communications sectors; the official creed, courts, emergency aid and who appoints the governor. |
| 5 | Neighbours | **Built** (#30, #34, #49–#55). Rival AI empires in peace: borders, trade, treaties, companies crossing borders. The Antar as a full race. |
| 6 | War | **Built** (#29, #31, #60–#64). Forces with their own commanders, battle reports, wars with stated causes and peace deals, occupation and conquered worlds, war weariness, the arms lobby, the fuel sector and supply lines. |
| 7 | The Sundering | The full designed map: eight empires, four races and their variants, victories, two centuries, the chronicle. |
| 8 | Research and great projects | State, corporate and open research; projects built by charter holders. |
| 9 | New worlds | Random maps and custom empires. |
| 10 | Together | Multiplayer, desktop build, art and sound, release. |

### Phase 1: prove the core
**Goal:** before building more, make sure the core is fun: managing actors who don't do what you want.
- The owner plays full games and files what's confusing, boring or great as GitHub issues.
- First-game guidance: hints delivered as petitions or notes, not a wall of text. *Done (#5).*
- Legibility pass: every number traceable to its causes in one or two clicks. *Done (#5).*
- **A second company**, so a charter is a choice between bidders. Charter terms (share, length) and renewals. *Done (#3).*
- **Monopolies hard to change:** establishing one takes great political effort; abandoning one is easier but a large sacrifice (section 5.1). *Done (#4).*
- Fix what the playtests find. From the first playtests: nested tooltips (#10), authority out of 100 (#8), a visible pause button and a glowing reminder of what needs an answer (#9).
- **Budget drains and a tenser late game:** programs (#12) and rising expectations (#13). Unspent money piled up and the game grew easier with time.
- **Brought forward from phase 3 and 5:** a first version of colonization at an absurd cost, with Ostrevan loans, treasury bonds and credit to pay for it (section 5.3). Then colonization as a sector you run, charter or open, with founding compacts that depend on who founded the colony.
- **Exploits closed:** goodwill could be farmed for free by imposing and lifting taxes (#23).
- **Interface (#32):** the map became the Star Atlas, with jurisdiction, commerce and defence views; petitions are heard in the Council Chamber, with live cards for your government, the companies and the colonies; policy, accounts and companies sit in the Chancery; history and settings in the Journal. Small screens get an Atlas shortcut.

**Open from review (2026-12-18):**
- **Paid grants can still be farmed.** In #23 Codex found that a player who keeps granting money while goodwill is below 88 scores about 960 against 780 for one who stops at 50, with about 130 grants a game.
- **The statist strategy is near the floor.** After #25–#31 it averages 471 (506 before) and survived 5 games of 6 (the rule needs 4). Another small nerf could break the balance rule.
- **The war odds** on a colony's panel have no tooltip breakdown yet (rule 4 of AGENTS.md).

**Done when:** the owner enjoys a full game and can say why things happened; the balance check passes with a new bot that plays the companies against each other.
**Split:** one agent on the second company and charters, the other on guidance and the legibility pass. Different files, few conflicts.

### Phase 2: foundations for scale
**Goal:** change the data model once, now, so phases 3–10 don't each need a rewrite. Mostly invisible to the player.
- `GameState` holds a list of **empires**; systems have an owner. The player is one empire among them. *Done (#38): all 78 systems of the region are in `GameState.sys`, each with an owner; `GameState.player` names the player's empire, and the other governments are in `GameState.neighbours`. Other empires' worlds (kind `foreign`) still run on the regional model, not the colony rules: phase 5 gives them the same rules.*
- Every action becomes a **command**, a plain object like `{ day, empire, type, args }` applied by the simulation. The player, bots and later AI empires all issue commands. This gives replays and save debugging for free, and multiplayer later. *Done (#6); every logged command names its empire (#38). Only the player's empire gives commands until phase 5.*
- **Population groups** (race, variants, size, mood) replace the single population number. *Done (#37): each world's people are groups with a race, variants and a share of its population; moods are computed with their causes and shown, and start to drive goodwill in phase 4.*
- Content (races, variants, empires, maps) moves into data files. *Done: races and variants in `peoples.ts` (#37), empires and the region in `region.ts` (#20), the starting scenario in `data.ts`.*
- A map that zooms and pans, ready for 60+ systems. *Done (#20): the map of the whole region, with the other empires drawn but not yet acting.*
- Saves migrate between versions instead of breaking. *Done (#6).*

**Done when:** today's scenario plays the same on the new model; a test replays a whole game from its command log and gets an identical result; a 60-system test map runs smoothly at the top speed. *Met (2026-12-18): the balance table is identical before and after #37 and #38; `tests/sim.test.ts` replays whole games; the 78-system region simulates a year in well under a second, and the browser holds 60 frames a second at 4× (`tests/empires.test.ts`).*
**Split:** one agent owns the model change (it touches everything, so it must have a single owner). The other works on the map view and content files, against types agreed early in a draft PR.

### Phase 3: expansion and the lane network
Colony ships with cargo slots and gateways (built, #36); founding colonies; lane upkeep, decay and dark lanes (built, #39); colonization as a monopolisable sector; founding compacts that depend on who founded the colony.
**Done when:** a game grows from a few worlds to twenty or more, and state, charter and open colonization are all viable in the balance check. *Met (2026-12-18, #41): the balance check now reports the worlds each strategy holds and how it ran colonization, and fails unless each of state, charter and open colonization has a viable strategy and the new expander bot grows a realm of twenty worlds. The expander holds 20 to 21 worlds after 30 years, from 8 at the start. Twenty worlds in 30 years takes everything: open colonization, the companies and free settlers, and claims; longer games (phase 7) will leave more room.*
*Started early (#20–#22, #27):* seven unsettled frontier worlds between your realm and your neighbours, so colonization is valued on a map that looks like the final one; a lightly settled start with few lit lanes and one dark highway; free settlers who must be negotiated with and company expeditions with private backers; colony ships with slots, and lanes grown from gateways (#36).

### Phase 4: politics at home
Two or three government types with power blocs; leaders, elections, successions and coups; authority reworked around blocs; new obligations (ideological loyalty, emergency aid, courts, governor appointment); governors with ambitions; the ladder of autonomy with puppets; population moods and migration; communications and emigration sectors.
**Done when:** two government types play noticeably differently, and a colony can move up and down the ladder for reasons the player understood.
*Started early (#25, #26, #28):* assembly consent separate from goodwill; governors with ambitions, projects and company patrons; Meridian bargaining back when refused.
*Met (2026-12-18, #48):* the same strategy plays differently under each government. Over three seeds, the statist (a state-run economy) averages 80 authority under the crown and 29 under an assembly; the expander (open markets) averages 37 under the crown and 61 under an assembly. Ministries change about five times a game, monarchs about once. Colonies are happier under an assembly. The balance check now reports how each strategy ends up governed and how its colonies moved on the ladder, and fails unless a viable strategy governs through an assembly in at least half its games, another keeps the crown, and colonies move both toward home rule and toward the core. A test walks a colony down the ladder and back up (home rule granted, shelter in a raid, integration). Each time a note names the colony, its memory holds the reason, and its goodwill breakdown shows the rung. Another test checks that every move on the ladder in played games comes with a note naming the colony. *Not yet:* garrisons as an obligation, and other empires' puppets and protectorates (phase 6).

### Phase 5: neighbours
AI empires using the same rules and commands as the player, at peace: borders, trade between empires, tariffs and treaties, companies working across borders, the mint sector. The Antar arrive as a full race with their own empire.
**Done when:** a map with three empires plays a century with AI empires whose choices are sensible and explained; AI empires with different monopoly settings are each viable.
*Started early (#30):* the seven neighbours grow, build ships and settle their claims on a simple regional model, and you can send embassies and sign trade treaties. Each government now has a personality from its monopolies and temperament, and policies that change between games (#34).
*Built (#49–#55):* governments deal with each other (standings with causes, treaties, wary neighbours arming); each sets its own tariff; non-aggression pacts with a year's notice and lane access; Meridian and Ostrevan trade abroad and are heard there; the mint is a three-way sector for every empire; the Antar play by their own rules wherever they live; and a settled government spends its surplus on public works instead of hoarding it.
*Met (2026-12-18, #55):* the balance check now plays the other empires through a century twice (seeds 11 and 22) while the settler governs your realm, and fails unless every one of the seven stays viable (its people grow by half, it settles at least one new world, keeps the patrol it wants and changes policy at least once) and each of state, charter and open, for shipyards and for the mint, is run by a viable empire. Three of them cover the dial on both: the Integrate (state yards, state mint) goes from 3 to 8 worlds and 31 to 149 million people, the Houses (charter, charter) from 4 to 10 and 59 to 215, and the Free Ports (open, open) from 3 to 6 and 30 to 166. A test plays a third century and checks that every choice and every view is explained with real numbers: each budget line, each cause of relations between governments and with you, and each tariff. *Not yet:* the AI empires run on a regional model, not on your full simulation, and federation, alliances and vassalage wait for phase 6. *A deviation:* the done-when asks for a map with three empires; the region has eight, so the check covers all seven others and names three that span the monopoly dial.

### Phase 6: war
State navy, levies, company fleets and mercenaries with their own commanders; fuel and supply; battles with readable reports; occupation and garrisons; peace treaties; conquered compacts; war weariness; the arms lobby; the fuel sector.
**Done when:** wars start for legible reasons and end in peace deals; conquered worlds are a burden as well as a prize; no single way of raising forces dominates.
*Started early (#29, #31):* supply at the Maw blockade; limited border wars on one front over a member port, ending in reparations or indemnities.
*Built so far:* forces with their own commanders (#60). The navy fights only where you send it; a world's levy defends its own port half as fiercely again, while crews from worlds farther than 400 from the front fight at half heart and their worlds resent it; a company fleet can be hired for a war (60 cr, strength 2 to 5 by the company's wealth) but never against an empire where the company trades; mercenaries fight for the enemy if your treasury is in arrears. Every battle leaves a report, force by force. Wars have stated causes and end in peace deals (#61): a government remembers the wrongs you do it for ten years (a settled claim, a treaty or pact you left, lanes you closed, terms you imposed), warns you from 25 relations, and goes to war over its worst grievances. Beat it and you choose its terms: reparations, its tariff on your goods waived for ten years, or a generous peace with a non-aggression pact that it won't hold against you. Lose and it exacts its own: a cap on your tariff if that was its grievance, otherwise indemnities. You can make peace without terms while it isn't winning. Occupation and conquest (#62): in wartime the navy can carry the war to an enemy world within 400 of your own (not its capital), where the next battle is an assault against its fleet and the world's people; a world you hold may be ceded at a victorious peace. It keeps its people, pays tribute (the taxes it paid its old rulers), and joins with a compact that accepts nothing but your governor: it starts at 20 goodwill, resents foreign rule for thirty years, needs a 10 cr garrison to hold against its rebels, and its old owner holds a grudge for as long as you keep it, which is a cause for the next war. War weariness, the arms lobby and the fuel sector (#63): weariness grows with each year of war and each defeat (−1 to −4 goodwill a year in every colony); the company holding the arms charter likes a war and urges one against an empire where it does no business, offering to pay for the mobilisation; fuel is a three-way sector: state depots (campaigns a quarter cheaper, rebels and pirates starved, colonies rationed, 8 cr a year), Meridian's depots (the default: a war against its customers costs half as much again), or open fuel (cheap for everyone, pirates and rebels too). Campaigns cost more while the navy is in enemy space, beyond its supply lines.

*Met (2026-12-18, #64):* the balance check now covers war three ways.
- **Causes and peace.** It counts every war in the viable bots' games: 42 started, every one with a stated cause, and all 35 that ended did so in a peace. The rest were still being fought when the game ended. The usual causes are a navy weaker than the Marches' (24) and the arms lobby's urging (16).
- **No way of raising forces dominates.** It plays a war with the Marches and one with the Throne in year 7 on six seeds. The defender sends the navy to the front and then raises forces one way, with up to 140 cr:
  - warships: +7 points of odds at the first battle, for 126 cr;
  - company fleets: +6, for 60 cr;
  - mercenaries: +7, for 70 cr;
  - levies: +1, for nothing but goodwill.

  The check fails if one way adds more than 1.35 times the odds of the next, or gives more than 1.35 times the odds per cr. Each way has its own weakness: warships cost most but stay, company fleets won't fight their customers, mercenaries need an open market and turn on an empty treasury, and levies fight well only at home.
- **Conquest is a burden as well as a prize.** It takes a world, has it ceded at the peace, and holds it for twenty years with its garrison. Each time, the world paid 348–400 cr against 200 cr of garrison, ended with goodwill from 38 to 58, and its old owner held the grievance all twenty years. The check fails if a conquered world pays nothing, or costs less than a quarter of what it pays to hold.

*Not yet:*
- Neighbours don't make war on each other.
- A neighbour that wins takes money or concessions, never worlds.
- Alliances and vassalage are still to come.
- Levies are the weakest way to raise forces in money terms. They are free, and strongest defending their own world.

### Finance and programs (between phases 6 and 7)
The owner asked for a pass over the budget, debt, private ownership, taxes, corporations and programs before phase 7.

*What the review found (#65):*
- Debt and credit worked well.
- Company cash only piled up: Meridian could hold 3,500 cr for decades with nothing to spend it on.
- Company profits were never taxed.
- There were only two companies, so every charter was a choice between the same pair.
- Programs were flat dials. A bureaucracy ran every one of them and its cost grew 6% a year with no remedy short of abolition. The bots used only relief and industrialisation.

*Built:*
- companies as a list, so more can be added (#65);
- three new companies that arrive when your policies attract them (#66);
- charter auctions (#67);
- the profits tax (#68);
- what companies do with their cash (#69);
- who runs a program, and reviews (#70);
- four new programs that work on the economy (#71).

*Met (2026-12-19, #72):* the balance check now covers finance and programs. Over the viable bots' games:
- **No hoarding.** The most cash any company held at a year's end after year 5 was 782 cr. The check fails above 1,500.
- **The profits tax matters without swallowing the budget.** Where it was levied, it raised 4.3% (statist, at 20%) and 5.7% (liberal, at 10%) of all revenue. The check fails outside 2–15%.
- **Every way of running a program is used.** Bureaus by the statist and settler, contracts by the charterer and liberal, grants by the expander.
- **Programs are a real choice.** Viable strategies use 6 of the 12 programs. The check fails if they use fewer than half.

*Not yet:*
- Companies don't go bankrupt, merge or leave.
- Other empires have no programs.
- There is no tax farming.

### Politics, planets and population (between phases 6 and 7)
The owner asked for a pass over internal politics, planets, governance, population and colonization before phase 7.

*What the review found (#73):*
- Colonies were too content: goodwill averaged 68–73 under most strategies, and there was almost no unrest.
- Worlds differed only in output and distance, and nothing limited how many people a world held.
- Governors served for life, and the blocs never asked for anything, so politics was static.
- Since worlds were alike apart from distance, the nearest world was always the one to settle.

*Built:*
- worlds with a type and a room (#73);
- crowding, and people who leave full worlds to seek room (#74);
- colonies that come of age (#75);
- governors' terms and appointments (#76);
- bloc demands (#77);
- choosing your colonists (#78).

*Met (2026-12-19, #79):* the balance check now covers politics, planets and population. Over the viable bots' games:
- **The weakest viable strategy is worth playing.** It scores at least 70% of the best: the statist 521 against the liberal's 696. Before this check, a strategy could fall to 286 and still pass.
- **How you govern shows in your colonies.** Mean colony goodwill runs from 46 (statist) to 72 (liberal). The check fails if any strategy falls outside 40–75, if the spread between strategies is under 15 points, or if no strategy has colonies below 30 goodwill in at least 2% of months (the statist: 5%).
- **Blocs make demands that are sometimes met and sometimes not.** Strategies met 27–53% of them. The check fails below 20% met or failed.
- **Governors' terms end, and some governors stay.** Of 589 terms that ended, the governor stayed in 215 (37%). The check fails outside 15–85%.
- **Worlds fill without overflowing, and people move to find room.** The fullest world reached 69–87% of its room. People sought room in every strategy's games: 5 million under the statist, 50 million under the expander.
- **All three kinds of settlers sail.** The settler sends the Adapted to hard ground, and the expander sends Antari volunteers as well.

*Not yet:*
- Colony goodwill is higher than the 55–60 the review aimed at. The content strategies (liberal, charterer) earn it with home rule, free news and relief, so it was left for the owner to decide whether governing well should be harder.
- Other empires' worlds don't crowd, and their governors don't serve terms.
- Blocs don't yet demand things of each other or form coalitions.

### Phase 7: the Sundering
The full designed map of about 80 systems; the eight empires; all four races and their variants; texts and history; the victory conditions; the two-century span; the chronicle.
*First draft of the map built early (#20):* 78 systems and the eight empires of section 4.5 in `src/sim/region.ts`. The other empires are drawn and described but don't act until phase 5.
**Done when:** you can play any of the eight empires to a win or a loss, and the balance check runs all eight as AIs.

### Phases 8–10
Research and great projects; random maps and custom empires (choose race, variants, government and starting monopolies); multiplayer over the command log, a desktop build, art, sound and release. These get detailed plans when phase 7 is near.

---

## 9. Technical direction

What stays:
- TypeScript and Vite, running in the browser. A desktop build later wraps the same code (for example with Tauri); no engine change needed.
- The simulation stays pure and deterministic: no DOM, no `Math.random`, state as plain JSON. This is what makes replays, AI parity and multiplayer possible.
- The balance check stays the referee, and grows with each phase: new bots for new strategies, and from phase 5, AI empires against each other.

What comes:
- **Commands** (phase 2). Every change to the game goes through a serializable command. The UI, the bots and the AI never write to state directly.
- **Explainable AI** (phase 5). AI empires and companies choose by scoring their options with the same pressures and breakdowns the player sees, so every AI choice can be shown with its reasons. Today's `scripts/bots.ts` is the seed of this.
- **Performance.** Daily ticks stay cheap at 80 systems if heavy decisions run monthly. If the interface stutters, the simulation moves to a web worker, and the map can move from SVG to canvas.
- **Content as data.** Races, variants, empires, sectors and maps live in typed data files, so adding content doesn't mean touching rules.
- **Save migration** from phase 2, once games are long enough that losing a save hurts.

## 10. Open questions for the owner

1. **Creeds and ideologies:** you mentioned ideological loyalty as something colonies may or may not owe. Should religions or ideologies be a full system, or just one obligation in the compact?
2. **Playable empires:** can the player pick any of the eight, including the Khlalomn and the Haskari? (The plan assumes yes.)
3. **Length:** two centuries at today's speed of one year a minute is about 3 hours 20 minutes at 1× and under an hour at 4×. Does that feel right for a full game?
4. **Planets:** is a star system one world, as now, or should systems hold several planets and habitats?
5. **Losing:** should a coup or company takeover let you play on as the new regime (the proposal in section 6)?
6. **Ambitions for release:** a game for yourself and friends, a free web game, or something to sell one day? This mostly affects when we invest in art, sound and multiplayer.

## 11. Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-12-17 | Play against AI empires; multiplayer later | Lets every phase stay playable alone; determinism keeps multiplayer possible. |
| 2026-12-17 | A region of 40–80 systems, 3–6 empires | Big enough for war and diplomacy; small enough that each actor matters and stays readable. |
| 2026-12-17 | Grounded space opera | Puts politics, trade and institutions at the centre, where the game's systems are. |
| 2026-12-17 | At most four great races, humans greatest; variants within races | The owner's setting brief. |
| 2026-12-17 | Humans as a splintered hegemony | Explains several human empires and why they differ; gives the hegemony victory and wars a reason. |
| 2026-12-17 | About two centuries; hegemony, prosperity or standing wins | Long enough for empires to rise and fall; several ways to win keep peaceful play viable. |
| 2026-12-17 | Designed map first, random maps later | A hand-made start is easier to balance and teaches the setting. |
| 2026-12-17 | Command depends on whose ships | Carries "govern, don't run" into war. |
| 2026-12-17 | You play the state, not a ruler | Keeps the focus on institutions; regime change becomes a twist rather than game over. |
| 2026-12-17 | At least eight empires on the designed map | Replayability: more distinct starts, including harder small ones. |
| 2026-12-17 | The Velan renamed the Antar: the sector's ancient rulers, displaced by humans | Gives the setting a fallen order older than the Hegemony, and the Antar an air of antiquity. |
| 2026-12-17 | The Oru renamed the Khlalomn, kept on probation | The owner worried they are too collective for a game about centralization; section 4.3 makes the case. |
| 2026-12-17 | Some variants are shared across races | An Antari can be Integrated, for example. Ways of life cross racial lines. |
| 2026-12-17 | Keep the Khlalomn | The owner accepted the case in section 4.3. Fallback if they play too collective: one choir per city. |
| 2026-12-17 | Monopolies are hard to change | Starting positions give the game its texture. Establishing a monopoly takes great political effort; abandoning one is easier but a large sacrifice. |
| 2026-12-18 | Tooltips nest and lock with a middle click, in the style of Crusader Kings III | All information must be reachable without a manual. |
| 2026-12-18 | Programs: institutions that cost authority to found, far more to abolish, and grow their own bureaucracy | The owner's idea: little budget drains that pile up, a real bureaucratic creep. |
| 2026-12-18 | Colonization costs an absurd amount; debt and credit are built to pay for it | Forces the player into the system of debt and credit, so whom you owe becomes a political choice. |
| 2026-12-18 | Rising expectations for colonies and companies | Playtests showed the game getting easier with time. |
| 2026-12-18 | Population groups store shares of a world's population; moods are computed, not stored (#37) | Growth code stays as it was, and moods can never drift from their causes. Moods drive goodwill from phase 4. |
| 2026-12-18 | Lanes need upkeep; unpaid lanes decay and go dark (#39) | The owner's rule from the founding conversation; makes who owns the network matter after it is built. |
| 2026-12-18 | Colonists may settle other empires' empty claims within 400 of a world you hold (#40) | The map held only 19 worlds you could ever own; reach that grows with the realm keeps the frontier first. |
| 2026-12-18 | The whole region is one list of systems with owners; foreign worlds keep the regional model for now (#38) | Phase 2 asks for the data model, not new rules. Phase 5 moves the other empires onto the colony rules and commands. |
| 2026-12-18 | No dark-lane network; one dark highway only (the Old Trunk) | Empires should build their own paths, like railroads. A full network of old lanes would just be retraced every game. |
| 2026-12-18 | The region starts lightly settled and short of lanes: your realm has three colonies, each empire a capital and a few worlds, and most claimed worlds lie empty since the Sundering | The owner's call, so that colonization plays a bigger role. |
| 2026-12-18 | Goodwill and assembly consent are separate; relief can't buy consent (#25) | Money should calm a colony, not buy its vote. Lifting a tax earns thanks only if the colony asked for it (#23). |
| 2026-12-18 | Free settlers must be negotiated into the realm (#27) | Open colonization should cost you control, not hand you free taxpayers. |
| 2026-12-18 | Neighbours run on a simpler regional model, not a full copy of your simulation (#30) | Seven full economies would be slow and hard to read; the regional model is a first step toward phase 5. |
| 2026-12-18 | Border wars are limited: one front, a member port, first to two victories, no conquest yet (#31) | A first, small version of phase 6 that ends in peace deals rather than annexation. |
| 2026-12-18 | Each neighbour's monopolies and temperament shape what it does, and it chooses a policy at random every few years (#34) | Six of seven neighbours behaved the same, and every game played out alike. Monopolies should matter for them as they do for you. |
| 2026-12-18 | Unspent budget flows into a service you choose; the reserve is one option, not the default, and saves in full (#35) | The owner's original Star Ruler 2 idea. Leftover money should do something; the falling efficiency of the reserve is no longer needed when saving is a choice. |
| 2026-12-18 | Lanes are built by lighting gateways carried by ships; a new gateway links to the nearest lit one; empires start with 0–2 working lanes, Hearth with 1 (#36) | The owner's original railroad idea. Drawing lanes directly was too easy and too uniform; ships, slots and geography make each network its own. |
| 2026-12-18 | Authority comes from power blocs: the Chancery, the navy and the old families, each with visible reasons for its support (#42) | Authority sat at 100 for every viable strategy; tying it to blocs makes it a real cost of liberal or charter-heavy play and gives politics at home its first moving parts. |
| 2026-12-18 | A second government type, the constitutional assembly; reform by consent, revolution without (#43) | The roadmap asks for government types that play differently: the crown's blocs reward a state-run economy, the assembly's an open one and content colonies. |
| 2026-12-18 | The ladder of autonomy: core province, chartered colony, autonomous colony, protectorate, and puppet; each rung a compact template (#44) | Lets the player trade revenue for loyalty colony by colony, and gives home rule, crises and reconquest lasting consequences. |
| 2026-12-18 | Peoples' own grievances move goodwill; unhappy peoples migrate; emigration is a three-way sector, state control by default (#45) | Moods should matter. Closing borders adds no new grievance, so the default plays as before; free movement trades leavers for newcomers. |
| 2026-12-18 | Four new obligations: the official creed, appeals to your courts, emergency aid, your governor (#46) | Phase 4's list. Who appoints the governor is now part of the compact, so the ladder's rungs and negotiation use one rule. |
| 2026-12-18 | Communications is a three-way sector: state relays (rebels ×0.6, +3 authority, goodwill −0.3, Chancery +1, merchants −2), company relays (the default, no effect), free relays (rebels ×1.3, goodwill +1, merchants +1) (#47) | Phase 4's list. Company relays as the default keep the game as it was until the player chooses. |
| 2026-12-18 | Phase 4 done-when checks; assembly goodwill bonus halved to +1 (#48) | Under +2, every strategy scored higher under an assembly, so reform was simply better. Each government should reward a different way of governing. |
| 2026-12-18 | Governments deal with each other: a standing for every pair, with causes; treaties between them; distrusted neighbours arm against each other (#49) | Phase 5's first step. The rules are those already used for their view of you, so the player can read one government's choices the same way as another's. |
| 2026-12-18 | Each government sets its tariff from its shipyards and its policy; duties against trade and goodwill (#50) | Tariffs between empires, from Phase 5's list. Deriving the tariff from the policy keeps every choice explained without a new decision to track. |
| 2026-12-18 | Non-aggression pacts, with a year's notice, for you and between neighbours; lane access for trade partners, tolls to whoever runs your lanes (#51) | Treaties from Phase 5's list. The notice period makes a pact real protection rather than a formality. Alliances, vassalage and federation wait for Phase 6, where war gives them a purpose. |
| 2026-12-18 | Companies trade abroad: income, opinion moved by your treaties and quarrels there, and their opinion of you heard by foreign governments (#52) | Phase 5's "companies working across borders". At first a company's voice abroad was twice as loud, and a statist realm, which keeps Meridian cold, fell into border wars; halved. |
| 2026-12-18 | The mint is a three-way sector for every empire. Yours starts as Meridian's chartered bank; a state mint prints 25 cr at a time (up to 100 a year) for inflation that halves yearly; private banks cut borrowing costs a point (#53) | Phase 5's list. Inflation reaches goodwill, credit and the merchants through causes already shown, so printing has a visible price. |
| 2026-12-18 | The Antar as a full race: slow breeding, honours, trading networks between empires, the dark beacons (#54) | Phase 5's "The Antar arrive as a full race". The hooks are the design's own (section 4.2), applied to Antar wherever they live, so the two Antari empires run on the same rules as your Antari subjects. |
| 2026-12-18 | Phase 5 done-when checks: the balance check plays the other empires through a century and fails unless each stays viable; settled governments spend their surplus on public works (#55) | Without somewhere to spend it, a government with all its claims settled hoarded 20,000 to 30,000 cr by the end of a century, which no one would do. |
| 2026-12-18 | Forces with their own commanders: levies eager at home and reluctant far away, company fleets that won't fight their customers, mercenaries loyal to pay, battle reports force by force (#60) | Phase 6's first step. Each way of raising forces now fails in its own way, which is what makes the choice between them a choice. The rules for pirates and rebels still use the whole fleet's strength. |
| 2026-12-18 | Wars have causes and end in peace deals: governments remember wrongs for ten years and go to war over their worst grievances; the victor's terms are chosen from a list (#61) | Phase 6's "wars start for legible reasons and end in peace deals". Terms that the loser remembers make a harsh peace a cause of the next war, so the generous peace is a real option. Ceding worlds waits for occupation. |
| 2026-12-18 | Occupation and conquest: assaults on enemy worlds, held worlds ceded at the peace, tribute, garrisons, foreign rule resented for thirty years, the former owner's lasting grudge (#62) | Phase 6's "conquered worlds are a burden as well as a prize". The prize is tribute and output; the burden is the garrison, the revolt risk, and a neighbour with a standing reason for war. Capitals can't be taken, so no empire is destroyed. |
| 2026-12-18 | War weariness that grows with length and defeats; the arms lobby; the fuel sector; supply lines in enemy space (#63) | The last of Phase 6's list. Fuel follows the communications pattern: a three-way sector whose default changes nothing except Meridian's refusal to fuel cheaply a war against its customers, the same rule its fleets follow. The liberal bot opens fuel only once its assembly sits: the authority spent sooner delayed its reform. |
| 2026-12-18 | Phase 6 done-when checks: wars and their causes counted in every balance game; a war scenario comparing ways of raising forces; a conquest scenario held for twenty years (#64) | The rules compare the ways by the odds they add and by odds per cr, so a cheap way and a strong way can both stand. Levies are left weak in money terms on purpose: they cost goodwill instead, and defend their own world at half as much again. |
| 2026-12-19 | Companies are a list; any number can exist (#65) | The owner asked for more corporations. Every rule that named Meridian or Ostrevan now reads its company's data. |
| 2026-12-19 | Three new companies arrive during the game, each brought by a policy of yours: the Sable Exchange, Corvane Fabricators and the Grey Lantern Company (#66) | More rivals for charters, and a reason to choose treaties and markets with the companies they would bring in mind. Starting with all five would crowd the opening. |
| 2026-12-19 | Charters are auctioned at renewal; bids depend on opinion and rivals; the holder may match (#67) | Section 5.1 always meant charters to go through bids. With five companies a renewal is now a real contest. |
| 2026-12-19 | A tax on company profits, up to 40%, partly avoided by heavy and distrustful companies; the merchants resent it above 10% (#68) | Company profits were never taxed. Avoidance makes the tax weaker exactly where companies are strongest. |
| 2026-12-19 | Companies keep a reserve and put half their surplus to work each year: invest at home, pay out, or move it abroad, by their opinion of you (#69) | Company cash only piled up. Where it goes now makes opinion an economic matter, not only a political one. |
| 2026-12-19 | A program can be run by a state bureau, a company under contract, or the colonies on grants; a review cuts a bureau's overhead (#70) | Programs were flat dials with a creep you could not touch. How a government delivers a service is a real decision, and this keeps the creep as the owner wanted while giving it remedies with a price. |
| 2026-12-19 | Four programs that work on the economy: revenue service, colonial development bank, settlement office, board of trade (#71) | The existing programs mostly bought goodwill or strength. The revenue service was made cheaper and stronger after the first version cost the statist 64 points of score. |
| 2026-12-19 | Finance and programs done-when checks: no company hoard over 1,500 cr, a profits tax raising 2–15% of revenue, all three ways of running a program in use, at least half the programs used (#72) | So that later changes can't quietly bring back the hoarding or the flat programs. |
| 2026-12-19 | Every world has a type and a room; growth slows past half full and stops when full; harsh worlds slow growth except for the peoples made for them (#73) | Worlds were alike apart from output and distance, and population grew without limit. The owner asked for planets and population to matter. |
| 2026-12-19 | Crowded worlds lose goodwill above 65% of their room, and people leave full worlds to seek room where the emigration sector lets them (#74) | Gives the frontier a pull and the emigration sector a reason to be chosen. |
| 2026-12-19 | Colonies come of age: size, years under your rule and distance lower the consent they settle toward, and a chartered colony come of age wants more say; gains from trade, company loyalty and charters lowered (#75) | Colonies were too content, and the ladder of autonomy rarely moved. Core provinces are exempt, or the statist collapsed. |
| 2026-12-19 | Governors serve six-to-eight-year terms; you reappoint or choose among three candidates with backers; self-governing colonies elect their own (#76) | Governors served for life, so governance had no rhythm. Each appointment is now a small political choice. |
| 2026-12-19 | Blocs make demands with a two-year deadline: support and authority rise by 6 and 5 if met, fall as far if not (#77) | Politics was static, and the statist sat at the authority cap with nothing to spend it on. |
| 2026-12-19 | State colony ships carry the settlers you choose: humans, the Adapted or Antari volunteers (#78) | With world types, who you send should depend on where. Antari volunteers tie colonization to House Ostrevan and the old families. |
| 2026-12-19 | Politics, planets and population done-when checks; the weakest viable strategy must score at least 70% of the best (#79) | The old check compared only the two best strategies, and let a viable one fall to 286 while the best scored over 600. |
