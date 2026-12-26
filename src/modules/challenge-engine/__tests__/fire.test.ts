import { describe, expect, it } from "vitest";
import { FIRE_LEVELS, boardSeed, fireBoard, fireHint, fireReaches, needsNoGuess, stoppedShort, torchesLit, turnPiece, type FireBoard } from "../fire";

const FIRE_SIZE = FIRE_LEVELS.medium;
const SEEDS = Array.from({ length: 200 }, (_, i) => `seed-${i}`);

/** A campfire in the middle of a row of three, with a torch each side. */
const ROW: FireBoard = { columns: 3, rows: 1, camp: 1, torches: [0, 2], pieces: [2, 5, 8] };

/**
 * Works a board out the long way: settle one square at a time, and only keep turns that
 * agree with the squares already settled. Finds paths with no loose ends.
 */
function solve(board: FireBoard): number[] | null {
  const { columns, rows } = board;
  const out: number[] = [];
  const place = (i: number): boolean => {
    if (i === board.pieces.length) return torchesLit(board, out) === board.torches.length;
    for (const piece of new Set([0, 1, 2, 3].map((t) => turnPiece(board.pieces[i], t)))) {
      const up = i >= columns ? (out[i - columns] & 4) !== 0 : false;
      const left = i % columns > 0 ? (out[i - 1] & 2) !== 0 : false;
      if (((piece & 1) !== 0) !== up || ((piece & 8) !== 0) !== left) continue;
      if (i % columns === columns - 1 && piece & 2) continue;
      if (i >= columns * (rows - 1) && piece & 4) continue;
      out[i] = piece;
      if (place(i + 1)) return true;
    }
    out.length = i;
    return false;
  };
  return place(0) ? out : null;
}

describe("Carry the Fire", () => {
  it("deals the same board from the same seed, and another from another", () => {
    expect(fireBoard("s")).toEqual(fireBoard("s"));
    expect(fireBoard("s").pieces).not.toEqual(fireBoard("t").pieces);
  });

  it("gives everybody the same size and the same number of torches, and never starts it half done", () => {
    for (const seed of SEEDS) {
      const board = fireBoard(seed);
      expect(board.pieces).toHaveLength(FIRE_SIZE.columns * FIRE_SIZE.rows);
      expect(board.torches).toHaveLength(FIRE_SIZE.torches);
      expect(torchesLit(board, board.pieces)).toBeLessThanOrEqual(2);
    }
  });

  it("has a piece on every square, and never one that looks the same all ways round", () => {
    for (const seed of SEEDS) for (const p of fireBoard(seed).pieces) expect([0, 15]).not.toContain(p);
  });

  it("can always be finished just by turning pieces", () => {
    for (const seed of SEEDS) {
      const board = fireBoard(seed);
      const solved = solve(board);
      expect(solved, seed).not.toBeNull();
      expect(torchesLit(board, solved as number[])).toBe(board.torches.length);
    }
  });

  it("never needs a guess, so a different board is not a harder one", () => {
    for (const seed of SEEDS) expect(needsNoGuess(fireBoard(seed)), seed).toBe(true);
    // Four ends in a square pair up two ways, and nothing says which.
    expect(needsNoGuess({ columns: 2, rows: 2, camp: 0, torches: [], pieces: [2, 2, 2, 2] })).toBe(false);
  });

  it("gives a hint that puts one piece right, carries the fire on, and gets there in the end", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const board = fireBoard(seed);
      const pieces = [...board.pieces];
      const fixed: number[] = [];
      for (let hint = fireHint(board, pieces); hint; hint = fireHint(board, pieces)) {
        pieces[hint.piece] = turnPiece(pieces[hint.piece], hint.turns);
        expect(fixed).not.toContain(hint.piece);
        expect(fireReaches(board, pieces).has(hint.piece), seed).toBe(true);
        fixed.push(hint.piece);
      }
      expect(torchesLit(board, pieces)).toBe(board.torches.length);
    }
  });

  it("turns a piece to the right, and comes back round after four", () => {
    expect([1, 2, 3, 4].map((t) => turnPiece(1, t))).toEqual([2, 4, 8, 1]);
    expect(turnPiece(3, 1)).toBe(6);
    expect(turnPiece(11, 5)).toBe(turnPiece(11, 1));
  });

  it("only carries the fire where both pieces meet", () => {
    expect(torchesLit(ROW, ROW.pieces)).toBe(0);
    expect(torchesLit(ROW, [2, 10, 8])).toBe(2);
    expect([...fireReaches(ROW, [1, 10, 8])].sort()).toEqual([1, 2]);
  });

  it("puts whoever got nearest first among those who stopped", () => {
    expect(stoppedShort(1)).toBeLessThan(stoppedShort(4));
  });

  it("shares a board inside a tribe, and deals everybody their own after that", () => {
    const tribe = { id: "p1-0", seed: "s", scope: "per-tribe" } as const;
    expect(boardSeed(tribe, "ana")).toBe(boardSeed(tribe, "bo"));
    const alone = { ...tribe, scope: "whole-game" } as const;
    expect(boardSeed(alone, "ana")).not.toBe(boardSeed(alone, "bo"));
  });
});
