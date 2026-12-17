# Design notes

## The core idea

Grand strategy and 4X games are planned economies in practice, whatever their theme. As they grow complex they add AI governors, the governors are never as smart as players want, and players go back to micromanaging.

This game makes that a feature. The economy is run by **independent actors making decisions that are rational for themselves, not for you**. The player is the regulator, not the planner. The fun is in shaping incentives and managing actors who don't simply do what you want.

## Pillars

1. **Govern, don't run.** Most of the economy belongs to someone else. The player sets the rules and decides which industries the state controls.
2. **Monopolies are a choice with a price.** Each industry (shipbuilding, hyperlanes, arms) can be a state monopoly, a corporate charter or an open market:
   - *State*: revenue and control, but running costs, slower growth and resentment from colonies that never accepted monopolies.
   - *Charter*: the company pays you a share and grows powerful, and powerful companies become political actors.
   - *Open*: efficiency and growth, little direct revenue, and easier access to ships and arms for rebels and pirates.
   No setting should dominate. `npm run balance` enforces this.

   Monopolies are hard to change, because much of the game's texture comes from where each empire starts. Making an open market a monopoly (state or chartered) takes great political effort: 4 to 6 authority, and colonies that never accepted monopolies resent it. Giving up a state monopoly costs 2, but winning it back costs 6. After any change an industry stays as it is for 5 years. The natural moment to change course is when a charter runs out.
3. **Legitimacy is negotiated.** Each colony has a **compact** listing what it accepts that it owes the centre (trade duties, head tax, military levy, crown monopolies). Demands inside the compact are cheap; demands outside it cost goodwill. Compacts grow when colonies are grateful and shrink when they feel betrayed. A minority homeworld defends its compact harder.
4. **Economic actors are political actors.** Two companies compete for your charters:
   - The **Meridian Combine**, a human combine based in Kessa Ring, pays well up front and grows fast. It lends money and gains leverage, raises tolls, lobbies, demands tariff cuts and finally a council seat. Shut out, it turns hostile: contraband yards, arms for pirates, money for the opposition.
   - **House Ostrevan**, an old Antari house seated at Velan Reach, pays less up front and a bigger share each year, runs things carefully and slowly, and remembers everything. It wants honour for its house, and its fortunes move Velan Reach.
   Each resents the charters you give the other. A charter runs ten years; when it runs out you can renew it, give it to the other company or end it, without the authority cost and anger of revoking it early.
5. **Governors have their own agendas.** Loyalist, mercantile, autonomist ("obeys but does not comply") and corrupt (hidden until audited).
6. **Everything is legible.** Every changing number shows its causes in plain words. Colonies remember favours and grudges, and show them.
7. **A budget, not a bank balance.** Money arrives as a yearly budget. Unspent money goes to a reserve that saves less efficiently the larger it grows (after Victoria 3). You can draw on next year's budget at a loss (after Star Ruler 2) or borrow from Meridian, which gives it leverage.

## Time

Pausable real time. A year is 360 days and one budget cycle; at 1× speed a year takes a minute. Slow processes change daily, companies act monthly, the budget renews yearly. The player chooses which events pause the game automatically.

## Ideas not built yet

- **Hyperlanes built from colony-ship beacons**, like a railroad network; ships can travel off-lane but slowly. Lanes exist; colony ships and beacons don't yet.
- **Colony ships and founding colonies**, possibly as another monopolisable industry (charter colonies vs state colonies).
- **More monopolisable sectors**: FTL communications (information and censorship), emigration, the mint, fuel, private military contractors.
- **Rival empires**: conquered planets arrive with hostile compacts.
- **Research** routed through state labs vs corporate R&D.
- **More companies**, so the player can play them against each other.
