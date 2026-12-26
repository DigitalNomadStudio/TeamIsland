import { describe, expect, it } from "vitest";
import { ROPE_AREA, ROPE_HINT_MS, ROPE_LEVELS, onSand, ropeBoard, ropeHint, ropesCaught, type RopeBoard, type Spot } from "../ropes";

const ROPE_SIZE = ROPE_LEVELS.medium;
const SEEDS = Array.from({ length: 200 }, (_, i) => `seed-${i}`);

/** Two ropes, four knots. */
const PAIR: RopeBoard = { knots: [], home: [], ropes: [[0, 1], [2, 3]] };
const at = (...xy: number[]): Spot[] => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[i * 2], y: xy[i * 2 + 1] }));

describe("Untangle the Ropes", () => {
  it("deals the same tangle from the same seed, and another from another", () => {
    expect(ropeBoard("s")).toEqual(ropeBoard("s"));
    expect(ropeBoard("s").knots).not.toEqual(ropeBoard("t").knots);
  });

  it("gives everybody the same number of knots and ropes, each knot on two to four", () => {
    for (const seed of SEEDS) {
      const { knots, ropes } = ropeBoard(seed);
      expect(knots).toHaveLength(ROPE_SIZE.knots);
      expect(ropes).toHaveLength(ROPE_SIZE.ropes);
      expect(new Set(ropes.map((r) => [...r].sort((a, b) => a - b).join("-"))).size).toBe(ROPE_SIZE.ropes);
      knots.forEach((_, k) => {
        const on = ropes.filter((r) => r.includes(k)).length;
        expect(on, seed).toBeGreaterThanOrEqual(2);
        expect(on, seed).toBeLessThanOrEqual(4);
      });
    }
  });

  it("starts in a proper mess, and can always be undone", () => {
    for (const seed of SEEDS) {
      const board = ropeBoard(seed);
      expect(ropesCaught(board, board.knots).size, seed).toBeGreaterThan(ROPE_SIZE.ropes / 2);
      expect(ropesCaught(board, board.home).size, seed).toBe(0);
      for (const spot of [...board.knots, ...board.home]) expect(onSand(spot)).toEqual(spot);
    }
  });

  it("counts two ropes as caught when they cross, and not when they only share a knot", () => {
    expect(ropesCaught(PAIR, at(10, 10, 50, 50, 10, 50, 50, 10)).size).toBe(2);
    expect(ropesCaught(PAIR, at(10, 10, 50, 10, 10, 50, 50, 50)).size).toBe(0);
    const bend: RopeBoard = { ...PAIR, ropes: [[0, 1], [1, 2]] };
    expect(ropesCaught(bend, at(10, 10, 50, 10, 50, 50)).size).toBe(0);
    // Folded back along itself.
    expect(ropesCaught(bend, at(10, 10, 50, 10, 30, 10)).size).toBe(2);
  });

  it("counts a rope as caught when it runs over somebody else's knot", () => {
    expect(ropesCaught(PAIR, at(10, 10, 50, 10, 30, 11, 30, 50)).size).toBe(2);
    expect(ropesCaught(PAIR, at(10, 10, 50, 10, 30, 15, 30, 50)).size).toBe(0);
  });

  it("gives hints that always clear a rope, so nobody pays for nothing", () => {
    let hints = 0;
    for (const seed of SEEDS.slice(0, 40)) {
      const board = ropeBoard(seed);
      let spots = board.knots;
      for (let left = ropesCaught(board, spots).size; left > 0; hints++) {
        const hint = ropeHint(board, spots)!;
        const after = ropesCaught(board, hint.spots).size;
        expect(after, seed).toBeLessThan(left);
        // Only the ones it says it moved have moved.
        hint.spots.forEach((s, k) => expect(s === spots[k] || hint.moved.includes(k)).toBe(true));
        hint.spots.forEach((s) => expect(onSand(s)).toEqual(s));
        [spots, left] = [hint.spots, after];
      }
      expect(ropeHint(board, spots)).toBeNull();
    }
    // Asking all the way has to be a slow way to win.
    expect((hints / 40) * ROPE_HINT_MS).toBeGreaterThan(5 * 60_000);
  }, 60_000);

  it("finishes it in one move when one is all it needs, whichever way round they did it", () => {
    const board = ropeBoard("s");
    const flipped = board.home.map(({ x, y }) => ({ x: ROPE_AREA.wide - x, y }));
    const from = flipped.findIndex((_, k) => {
      const spots = flipped.map((s, i) => (i === k ? { x: 50, y: 58 } : s));
      return ropesCaught(board, spots).size > 0;
    });
    const spots = flipped.map((s, i) => (i === from ? { x: 50, y: 58 } : s));
    const hint = ropeHint(board, spots)!;
    expect(hint.moved).toHaveLength(1);
    expect(ropesCaught(board, hint.spots).size).toBe(0);
  });

  it("keeps a knot on the sand", () => {
    expect(onSand({ x: -40, y: 500 })).toEqual({ x: 6, y: ROPE_AREA.tall - 6 });
  });
});
