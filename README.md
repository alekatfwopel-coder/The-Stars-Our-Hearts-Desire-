# The Stars Our Hearts Desire

A pausable real-time space government simulator. You are the central government of a small star cluster, but you don't run its economy: colonies, two rival companies and private haulers do, for their own reasons. You set the rules (tariffs, tolls, whether shipbuilding, hyperlanes and arms are state monopolies, charters held by one of the companies, or open markets), answer petitions, and keep semi-independent colonies from breaking away.

See [docs/DESIGN.md](docs/DESIGN.md) for the design, and [AGENTS.md](AGENTS.md) for how the code is organised.

## Play it

Once GitHub Pages is switched on (see below), the latest version from `main` is playable at:
**https://alekatfwopel-coder.github.io/The-Stars-Our-Hearts-Desire-/**

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

## Controls

- **Space**: pause or resume. **1 / 2 / 3**: speed 1×, 2×, 4×.
- Click a system on the map to see it; the panels on the right hold petitions, policy, the selected system, and the log and settings.
- In **Log & settings** you choose which events pause the game automatically.

## Checks

```bash
npm run check     # typecheck, tests and the balance report
```

Every pull request runs these automatically on GitHub.
