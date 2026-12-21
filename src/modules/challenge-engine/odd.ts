/**
 * Odd One Out (A83). A grid of the same shape, one of them turned or sized a
 * little differently. Tap it and the next grid is bigger and the difference
 * smaller. Ranked on how many rounds you got through.
 *
 * Never a difference of colour, so nobody is out because of how they see it.
 *
 * Pure and seeded: everybody in the season is dealt the same grids.
 */
import { mulberry32, seedFrom } from "./generate";

/** Shapes with no symmetry to hide behind: turn one and it looks turned. */
export const ODD_SHAPES = ["arrow", "flag", "fish", "boot"] as const;

export type OddShape = (typeof ODD_SHAPES)[number];

export interface OddRound {
  shape: OddShape;
  columns: number;
  count: number;
  /** Which one is different, counting from nought. */
  odd: number;
  /** Which way the rest of them point, in degrees. */
  turn: number;
  /** How the odd one points. */
  oddTurn: number;
  /** How big the odd one is beside the rest. One is the same size. */
  oddScale: number;
}

/** Fifteen rounds. Getting through all of them is possible, and rare. */
export const ODD_ROUNDS = 15;

/**
 * How many wrong taps you get away with. Usually one: the first slip shows you
 * which it was and you carry on to the next grid. The twist takes that away.
 */
export function oddSlips(twistId: string | undefined): number {
  return twistId === "A83-t2" ? 0 : 1;
}

/**
 * Every round, hardest last. The grid grows from three across to seven, and
 * the difference falls away quickly and then slowly, so the middle rounds
 * already bite.
 */
export function oddRounds(seed: string, rounds = ODD_ROUNDS): OddRound[] {
  const rand = mulberry32(seedFrom(`odd:${seed}`));
  return Array.from({ length: rounds }, (_, i) => {
    const along = rounds === 1 ? 0 : i / (rounds - 1);
    const columns = Math.min(7, 3 + Math.floor(i / 3));
    const count = columns * columns;
    const turn = Math.floor(rand() * 8) * 45;
    const turned = rand() < 0.6;
    const ease = (1 - along) ** 2;
    const by = Math.round(7 + 83 * ease) * (rand() < 0.5 ? -1 : 1);
    return {
      shape: ODD_SHAPES[Math.floor(rand() * ODD_SHAPES.length)],
      columns,
      count,
      odd: Math.floor(rand() * count),
      turn,
      oddTurn: turned ? turn + by : turn,
      oddScale: turned ? 1 : Math.round((0.9 - 0.4 * ease) * 100) / 100,
    };
  });
}

/**
 * What separates two players who went out in the same round: how quickly they
 * got through the whole go. Higher is better, the way `survival` ranks it.
 */
export function oddSpeed(totalMs: number): number {
  return Math.max(0, 30 * 60_000 - Math.round(totalMs));
}
