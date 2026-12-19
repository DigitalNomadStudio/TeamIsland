import { describe, expect, it } from "vitest";
import {
  BRIDGE_HINT_MS, BRIDGE_SIZE, allJoined, bridgeBoard, bridgeHint, bridgeMove, bridgesNeedNoGuess, bridgesOn, crossingsOf, inTheWay,
  islandsCutOff, islandsDone,
  type BridgeBoard,
} from "../bridges";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

const board = (...islands: [number, number, number][]): BridgeBoard => {
  const all = islands.map(([column, row, wants]) => ({ column, row, wants }));
  return { columns: 7, rows: 9, islands: all, crossings: crossingsOf(all) };
};

/** Every answer there is, the long way: try each crossing with none, one and two. */
function answers(b: BridgeBoard): number[][] {
  const out: number[][] = [];
  const bridges = b.crossings.map(() => 0);
  const last = b.islands.map((_, k) => b.crossings.reduce((l, c, i) => (c.a === k || c.b === k ? i : l), -1));
  const place = (i: number): void => {
    if (i === bridges.length) {
      if (allJoined(b, bridges)) out.push([...bridges]);
      return;
    }
    for (let n = 0; n <= 2; n++) {
      bridges[i] = n;
      if (n > 0 && inTheWay(b, i, bridges.map((x, j) => (j < i ? x : 0))).length > 0) break;
      const fits = [b.crossings[i].a, b.crossings[i].b].every((k) => {
        const on = bridgesOn(b, k, bridges);
        return on <= b.islands[k].wants && (last[k] > i || on === b.islands[k].wants);
      });
      if (fits) place(i + 1);
    }
    bridges[i] = 0;
  };
  place(0);
  return out;
}

describe("Build the Bridges", () => {
  it("deals the same board from the same seed, and another from another", () => {
    expect(bridgeBoard("s")).toEqual(bridgeBoard("s"));
    expect(bridgeBoard("s").islands).not.toEqual(bridgeBoard("t").islands);
  });

  it("gives everybody the same number of islands, on the board and with water between", () => {
    for (const seed of SEEDS) {
      const b = bridgeBoard(seed);
      expect(b.islands).toHaveLength(BRIDGE_SIZE.islands);
      for (const i of b.islands) {
        expect(i.column).toBeLessThan(BRIDGE_SIZE.columns);
        expect(i.row).toBeLessThan(BRIDGE_SIZE.rows);
        expect(i.wants).toBeGreaterThan(0);
        expect(b.islands.some((j) => Math.abs(i.column - j.column) + Math.abs(i.row - j.row) === 1)).toBe(false);
      }
    }
  });

  it("has exactly one answer, and never needs a guess", () => {
    for (const seed of SEEDS) {
      const b = bridgeBoard(seed);
      expect(answers(b), seed).toHaveLength(1);
      expect(bridgesNeedNoGuess(b), seed).toBe(true);
    }
    // Four in a square, two bridges each: one all the way round, and no other way joins them.
    expect(answers(board([0, 0, 2], [2, 0, 2], [0, 2, 2], [2, 2, 2]))).toHaveLength(1);
    // Three each can go two ways round, so somebody would have to guess.
    expect(bridgesNeedNoGuess(board([0, 0, 3], [2, 0, 3], [0, 2, 3], [2, 2, 3]))).toBe(false);
  });

  it("only lets a bridge go between neighbours, and says what's in the way of one", () => {
    // A plus sign: one pair side to side, one up and down, over the same water.
    const plus = board([0, 1, 1], [2, 1, 1], [1, 0, 1], [1, 2, 1]);
    expect(plus.crossings).toHaveLength(2);
    expect(inTheWay(plus, 0, [0, 1])).toEqual([1]);
    expect(inTheWay(plus, 0, [1, 0])).toEqual([]);
    expect(crossingsOf([{ column: 0, row: 0 }, { column: 2, row: 0 }, { column: 4, row: 0 }])).toHaveLength(2);
  });

  it("isn't finished until you can walk to every island", () => {
    const pairs = board([0, 0, 1], [2, 0, 1], [0, 2, 1], [2, 2, 1]);
    const apart = pairs.crossings.map((c) => (c.across ? 1 : 0));
    expect(islandsDone(pairs, apart)).toBe(4);
    expect(allJoined(pairs, apart)).toBe(false);
    expect(islandsCutOff(pairs, apart)).toEqual([0, 1, 2, 3]);
    // One pair done, and the other two not started: only the pair is stranded.
    expect(islandsCutOff(pairs, apart.map((n, i) => (pairs.crossings[i].a === 0 ? n : 0)))).toEqual([0, 1]);
    expect(islandsCutOff(pairs, pairs.crossings.map(() => 0))).toEqual([]);
  });

  it("goes one, two, none with each tap, and never gives an island more than it wants", () => {
    // A row of three: 1, 3 and 2.
    const row = board([0, 0, 1], [2, 0, 3], [4, 0, 2]);
    expect(bridgeMove(row, 1, [0, 0])).toEqual({ count: 1 });
    expect(bridgeMove(row, 1, [0, 1])).toEqual({ count: 2 });
    expect(bridgeMove(row, 1, [0, 2])).toEqual({ count: 0 });
    // The 1 is full, so a second tap takes its bridge away again.
    expect(bridgeMove(row, 0, [1, 0])).toEqual({ count: 0 });

    const full = board([0, 0, 2], [2, 0, 2], [4, 0, 1]);
    expect(bridgeMove(full, 1, [2, 0])).toEqual({ blocked: "full", islands: [1] });

    const plus = board([0, 1, 1], [2, 1, 1], [1, 0, 1], [1, 2, 1]);
    expect(bridgeMove(plus, 0, [0, 1])).toEqual({ blocked: "crossing", crossings: [1] });
  });

  it("can always be finished by tapping, whatever order the bridges go in", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const b = bridgeBoard(seed);
      const [answer] = answers(b);
      let bridges = b.crossings.map(() => 0);
      for (const at of [...answer.keys()].reverse()) {
        for (let n = 0; n < answer[at]; n++) {
          const move = bridgeMove(b, at, bridges);
          expect(move).toEqual({ count: n + 1 });
          bridges = bridges.map((x, i) => (i === at ? n + 1 : x));
        }
      }
      expect(allJoined(b, bridges), seed).toBe(true);
    }
  });

  it("gives hints that put one place right for good, wrong ones first, and get there in the end", () => {
    let hints = 0;
    for (const seed of SEEDS) {
      const b = bridgeBoard(seed);
      const [answer] = answers(b);
      let bridges = b.crossings.map(() => 0);
      for (let hint = bridgeHint(b, bridges); hint; hint = bridgeHint(b, bridges), hints++) {
        expect(hint.count).toBe(answer[hint.crossing]);
        expect(inTheWay(b, hint.crossing, bridges)).toEqual([]);
        bridges = bridges.map((n, i) => (i === hint!.crossing ? hint!.count : n));
      }
      expect(allJoined(b, bridges), seed).toBe(true);
      const wrong = answer.findIndex((n) => n < 2);
      expect(bridgeHint(b, answer.map((n, i) => (i === wrong ? 2 : 0)))).toEqual({ crossing: wrong, count: answer[wrong] });
    }
    // Asking all the way has to be a slow way to win.
    expect((hints / SEEDS.length) * BRIDGE_HINT_MS).toBeGreaterThan(5 * 60_000);
  });
});
