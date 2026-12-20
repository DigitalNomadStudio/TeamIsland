/**
 * Shell Dig: the first thing in a season, and how everybody lands in a tribe.
 *
 * Les's idea, 20 December 2026. There's one shell on the beach for each player, with a red or
 * a blue bandana rolled up in it. You hunt for yours, and you can only open the one with your
 * name on it. The bandanas are dealt before anybody digs, so the tribes come out even and
 * nobody is picked last. Where you dig only changes what you turn up on the way.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom } from "./generate";

export type BandanaColour = "red" | "blue";

export type Find =
  | { kind: "nothing" }
  | { kind: "junk"; what: string; picture: string }
  /** Somebody else's shell. It has their name on it, and it won't open for you. */
  | { kind: "theirs"; name: string }
  | { kind: "yours" };

/** The fewest and the most digs it takes to find your own. Long enough to be a hunt, and nobody gets stuck. */
export const SHELL_DIGS = { fewest: 3, most: 6 };

const JUNK: { what: string; picture: string }[] = [
  { what: "An old boot. Somebody's hopping home.", picture: "🥾" },
  { what: "A crab, and it was asleep.", picture: "🦀" },
  { what: "An old key. No idea what it opens.", picture: "🗝️" },
  { what: "A coconut. How did that get down there?", picture: "🥥" },
  { what: "Somebody's lost sunnies.", picture: "🕶️" },
  { what: "A bone. Best not to ask.", picture: "🦴" },
];

function shuffled<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Half of each. With an odd number, which colour gets the extra one is down to luck. */
export function dealBandanas(seed: string, playerIds: string[]): Record<string, BandanaColour> {
  const rand = mulberry32(seedFrom(`bandanas:${seed}`));
  const first: BandanaColour = rand() < 0.5 ? "red" : "blue";
  const second: BandanaColour = first === "red" ? "blue" : "red";
  // Sorted first, so the deal doesn't depend on the order the players came in.
  return Object.fromEntries(shuffled([...playerIds].sort(), rand).map((id, i) => [id, i % 2 === 0 ? first : second]));
}

/** What one player turns up, dig by dig, with their own shell last. Somebody else's is always on the way. */
export function shellHunt(seed: string, others: string[]): Find[] {
  const rand = mulberry32(seedFrom(`hunt:${seed}`));
  const digs = SHELL_DIGS.fewest + Math.floor(rand() * (SHELL_DIGS.most - SHELL_DIGS.fewest + 1));
  const names = shuffled(others, rand);
  const junk = shuffled(JUNK, rand);
  const before: Find[] = Array.from({ length: digs - 1 }, (_, i): Find => {
    if (i === 0 && names.length > 0) return { kind: "theirs", name: names[0] };
    if (i === 1) return { kind: "junk", ...junk[0] };
    const roll = rand();
    if (roll < 0.35 && names[i]) return { kind: "theirs", name: names[i] };
    return roll < 0.75 ? { kind: "junk", ...junk[i] } : { kind: "nothing" };
  });
  return [...shuffled(before, rand), { kind: "yours" }];
}
