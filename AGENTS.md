# Instructions for AI coding agents

This file is read by both **Claude Code** (through `CLAUDE.md`, which imports it) and **OpenAI Codex**. Both agents work on this repository, usually on separate branches, and a human (the project owner) reviews and merges every pull request. Follow these rules whichever agent you are.

## What this project is

*The Stars Our Hearts Desire* is a pausable real-time space strategy game about **governing, not running**, an economy. Read `docs/DESIGN.md` before making design decisions, `docs/GRAND_DESIGN.md` for the long-term plan (the setting, the systems to come and the roadmap phases), and `docs/FOUNDING_CONVERSATION.md` for the full conversation the project came from: the owner's original pitch in his own words, the reasoning behind each decision, and what balance problems were found and fixed. In one line: independent actors (colonies, the Meridian Combine, haulers, pirates) act in their own interest, and the player shapes their incentives through rules, money and politics.

## Commands

```bash
npm install        # once
npm run dev        # play locally at http://localhost:5173
npm run check      # typecheck + tests + balance. Must pass before you open a PR.
npm run balance    # bot strategies play full games; fails if one strategy dominates
npm run build      # production build into dist/
```

## Architecture

```
src/sim/    The simulation. Pure TypeScript, no DOM. All game rules live here.
  types.ts      GameState and friends. State is one plain JSON object.
  data.ts       Content, texts and the starting scenario (newGame).
  core.ts       Helpers, econ() (trade/revenue model), pressures() (why goodwill moves).
  actions.ts    Everything the player can do. Each returns a message or undefined.
  petitions.ts  Requests that wait on the player's desk.
  credit.ts     Lenders besides Meridian: Ostrevan loans, treasury bonds, the credit rating, default.
  tick.ts       The clock: advance(S, days) -> daily, monthly and yearly steps.
  rng.ts        Seeded RNG. The only source of randomness in src/sim.
  commands.ts   run(S, command): the one way to change the game. Logs every command; replay() rebuilds a game from it.
  save.ts       Save versions and migrations from older saves.
src/ui/     Rendering and input. Reads state, sends commands. No game rules.
  view.ts       Pure functions: (state, ui state) -> HTML/SVG strings.
  main.ts       Game loop, input, saving.
  guide.ts      First-game hints: which one to show, from the state. Seen hints live in localStorage.
  tips.ts       Tooltip content: a glossary and live breakdowns, keyed by data-tip="...". lk() links terms in text.
  tooltip.ts    Tooltip behaviour: hover, middle-click to lock, nested tooltips.
scripts/    bots.ts (scripted players), balance.ts (balance report)
tests/      Vitest invariants (determinism, save/load, no NaN, full games)
docs/       DESIGN.md (pillars), GRAND_DESIGN.md (long-term plan and roadmap),
            FOUNDING_CONVERSATION.md (full origin and history)
```

## Rules

1. **Rules go in `src/sim`, never in `src/ui`.** If the UI needs a number, add a function to the sim that computes it.
2. **Never use `Math.random`, `Date` or the DOM in `src/sim`.** Use `rand(S)` from `rng.ts`. The game must replay exactly from a seed. A test checks this.
3. **Game state stays plain JSON.** No classes, Maps, Sets or functions in `GameState`. Saves are `JSON.stringify(S)`. If you change the shape of `GameState`, bump `v` in `types.ts` and `SAVE_VERSION` in `save.ts`, and add a step to `MIGRATIONS` there that upgrades a save of the previous version. Don't change the save key.
4. **Every number the player sees must show its causes.** If something changes goodwill, opinion, revenue or pirate strength, it must appear in a breakdown (`pressures()`, `coPress()`, `econ().rev` / `econ().cost`) with a plain-language label. Give it a tooltip too (`data-tip`, content in `src/ui/tips.ts`), so the player can follow any number or term to its explanation. This is a core design pillar, not polish.
5. **Change the game only through commands.** The UI and the bots call `run(S, { type, ... })`, never an action directly, so every game can be replayed from its seed and command log (a test checks this). A new player action needs a handler in `commands.ts`. Tests may call actions directly.
6. **Rates are per year.** Continuous changes are applied daily as `rate * (1 / YEAR)`. One-off events go through `led()` for colonies, so the colony remembers them.
7. **Run `npm run check` before every PR.** If the balance check fails, do not loosen its thresholds to make it pass. Fix the balance, or explain in the PR why the rule itself is wrong and let the owner decide.
8. **Keep PRs small and single-purpose.** One feature or fix per branch. Describe what changed for the player, not only for the code.
9. **Don't reformat files you aren't otherwise changing.** It creates merge conflicts for the other agent.
10. **Write UI text in sentence case, plain words, no jargon.** Numbers get units ("cr", "a year", "days").

## Working alongside the other agent

- Branch names: `claude/<short-topic>` for Claude Code, `codex/<short-topic>` for Codex.
- Before starting, pull the latest `main`. If `main` has moved while you worked, rebase onto it and rerun `npm run check`.
- Check open pull requests before starting, and avoid files another open PR is heavily changing.
- Leave a short note in your PR description under **"For the other agent"** if you changed something they are likely to depend on (a type, a function signature, a balance number).
- Before starting a feature, find its phase in the roadmap in `docs/GRAND_DESIGN.md` and name the phase in your PR description.
- Ownership is by area, not by agent, unless the owner says otherwise in an issue. Claim an area by opening a draft PR early.

## Balance numbers

Tunable numbers are mostly inline in `core.ts` and `tick.ts`, with comments. When you change one, say so in the PR and include the `npm run balance` table before and after.
