// Seeded RNG (mulberry32). The state lives in GameState.rng so a saved game,
// or a test with a fixed seed, replays exactly. Never use Math.random in src/sim.

export function rand(S: { rng: number }): number {
  let t = (S.rng = (S.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pickIndex(S: { rng: number }, n: number): number {
  return Math.floor(rand(S) * n);
}
