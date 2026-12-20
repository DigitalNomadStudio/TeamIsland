import { describe, expect, it } from "vitest";
import { getChallenge, pickChallenges } from "..";
import {
  DIGS_EACH, clueFrom, digsEach, pretendDig, pretendTribe, squareName, squaresApart, stillOpen, treasureMap, treasureWinner,
  type TreasureMap,
} from "../treasure";
import { planSeason, defaultSetup } from "@/modules/game-core";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);
/** Three across and three down, with a bag in two opposite corners. */
const SMALL: TreasureMap = { columns: 3, rows: 3, bags: [0, 8] };

describe("Buried Treasure", () => {
  it("makes the same map from the same seed, and the same size for both tribes", () => {
    expect(treasureMap("s", 18)).toEqual(treasureMap("s", 18));
    for (const digs of [9, 12, 18, 24, 30, 45, 75]) {
      const maps = SEEDS.slice(0, 20).map((s) => treasureMap(s, digs));
      expect(new Set(maps.map((m) => `${m.columns}x${m.rows}:${m.bags.length}`)).size, String(digs)).toBe(1);
      // Ten across is as many as a thumb can manage on a phone.
      expect(maps[0].columns).toBeLessThanOrEqual(10);
    }
  });

  it("never buries two bags side by side", () => {
    for (const seed of SEEDS) {
      const m = treasureMap(seed, 18);
      expect(new Set(m.bags).size).toBe(m.bags.length);
      for (const a of m.bags) for (const b of m.bags) if (a !== b) expect(squaresApart(m, a, b)).toBeGreaterThan(1);
    }
  });

  it("tells the digger how far and which way, and moves on when a bag comes up", () => {
    expect(clueFrom(SMALL, 1, [1])).toEqual({ away: 1, way: "west", squares: [0] });
    expect(clueFrom(SMALL, 1, [1, 0])).toMatchObject({ away: 3, way: "south-east", squares: [8] });
    expect(clueFrom(SMALL, 1, [1, 0, 8])).toBeNull();
  });

  it("always has a bag under one of the squares it names, and only one to choose from up close", () => {
    for (const seed of SEEDS) {
      const m = treasureMap(seed, 18);
      for (let hole = 0; hole < m.columns * m.rows; hole++) {
        const clue = clueFrom(m, hole, [hole])!;
        expect(clue.squares.some((s) => m.bags.includes(s)), seed).toBe(true);
        expect(clue.squares).not.toContain(hole);
        if (clue.away <= 2) expect(clue.squares).toHaveLength(1);
      }
    }
  });

  it("names a square by its column and its row", () => {
    expect(squareName({ columns: 8 }, 0)).toBe("A1");
    expect(squareName({ columns: 8 }, 51)).toBe("D7");
  });

  it("drops a tip once its bag is up, and the squares that turned out empty before that", () => {
    const tip = { squares: [0, 1, 2], after: 1 };
    expect(stillOpen(SMALL, tip, [4])).toEqual([0, 1, 2]);
    expect(stillOpen(SMALL, tip, [4, 1])).toEqual([0, 2]);
    expect(stillOpen(SMALL, tip, [4, 1, 0])).toEqual([]);
  });

  it("sends a pretend mate to a square they were told about, and never to one that's been dug", () => {
    expect(pretendDig(SMALL, [4], [[1, 2], [2, 5]], "s", 1)).toBe(2);
    for (const seed of SEEDS) expect([4, 5]).not.toContain(pretendDig(SMALL, [4, 5], [], seed, 1));
  });

  it("is still open when the night digs land, and can be won with them", () => {
    for (const players of [6, 10]) {
      const digs = players * DIGS_EACH;
      const days = SEEDS.map((s) => ({ map: treasureMap(s, digs), finds: pretendTribe(treasureMap(s, digs), players, s, 0.8) }));
      const beforeNight = days.filter(({ map, finds }) => finds[(digs * 2) / 3 - 1] === map.bags.length).length;
      const inTheEnd = days.filter(({ map, finds }) => finds[digs - 1] === map.bags.length).length;
      expect(beforeNight / days.length, String(players)).toBeLessThan(0.05);
      expect(inTheEnd / days.length, String(players)).toBeGreaterThan(0.7);
    }
  });

  it("goes worse for a tribe that doesn't read its messages", () => {
    const total = (heard: number) => SEEDS.reduce((sum, s) => sum + pretendTribe(treasureMap(s, 18), 6, s, heard)[11], 0);
    expect(total(1)).toBeGreaterThan(total(0.3) * 1.4);
  });

  it("gives it to more bags, then to whoever got there first", () => {
    expect(treasureWinner([1, 5, 9], [2, 3])).toBe("us");
    expect(treasureWinner([1, 5], [2, 3])).toBe("them");
    expect(treasureWinner([4], [4])).toBe("level");
    expect(treasureWinner([], [])).toBe("level");
  });

  it("gives both tribes the same number of digs, however many players are left", () => {
    const total = (players: number, bigger: number) => digsEach(players, bigger).reduce((a, b) => a + b, 0);
    expect(digsEach(10, 10)).toEqual(Array(10).fill(DIGS_EACH));
    for (const small of [3, 4, 7, 9]) {
      expect(total(small, 10)).toBe(30);
      expect(digsEach(small, 10)).toHaveLength(small);
      expect(Math.max(...digsEach(small, 10)) - Math.min(...digsEach(small, 10))).toBeLessThanOrEqual(1);
    }
  });

  it("is never dealt to a season while it's on trial", () => {
    expect(getChallenge("A107")?.trial).toBe(true);
    const plan = planSeason(defaultSetup());
    const picks = pickChallenges({
      plan, packIds: [], playerCount: 20, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s",
      catalogue: [getChallenge("A107")!],
    }).picks;
    expect(picks).toHaveLength(0);
  });
});
