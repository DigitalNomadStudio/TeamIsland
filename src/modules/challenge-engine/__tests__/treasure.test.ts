import { describe, expect, it } from "vitest";
import { getChallenge, pickChallenges } from "..";
import {
  DIGS_EACH, bagIsAway, bagsFound, digsEach, pointsAt, pretendDig, pretendTribe, squaresApart, treasureMap, treasureWinner,
  type TreasureMap,
} from "../treasure";
import { planSeason, defaultSetup } from "@/modules/game-core";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);
/** Three across and three down, with a bag in two opposite corners. */
const SMALL: TreasureMap = { columns: 3, rows: 3, bags: [0, 8] };

describe("Buried Treasure", () => {
  it("makes the same map from the same seed, and the same size for both tribes", () => {
    expect(treasureMap("s", 18)).toEqual(treasureMap("s", 18));
    for (const digs of [9, 12, 18, 24, 30, 45]) {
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
      for (const a of m.bags) for (const b of m.bags) if (a !== b) expect(squaresApart(m, a, b)).toBeGreaterThan(2);
    }
  });

  it("says how far the nearest bag still buried is, and moves on when one comes up", () => {
    expect(bagIsAway(SMALL, 1, [1])).toBe(1);
    expect(bagIsAway(SMALL, 0, [0])).toBe(0);
    expect(bagIsAway(SMALL, 1, [1, 0])).toBe(3);
    expect(bagIsAway(SMALL, 1, [1, 0, 8])).toBeNull();
  });

  it("lights squares that always have a bag under one of them, and never one that's been dug", () => {
    for (const seed of SEEDS) {
      const m = treasureMap(seed, 18);
      const dug: number[] = [];
      for (let i = 0; i < 18 && bagsFound(m, dug) < m.bags.length; i++) {
        dug.push(pretendDig(m, dug, seed, 0.7));
        for (const hole of dug.filter((h) => bagIsAway(m, h, dug))) {
          const lit = pointsAt(m, hole, dug);
          expect(lit.some((s) => m.bags.includes(s)), seed).toBe(true);
          expect(lit.some((s) => dug.includes(s))).toBe(false);
        }
      }
      expect(new Set(dug).size).toBe(dug.length);
    }
  });

  it("is still open when the last round of digs lands, and can be won with them", () => {
    for (const digs of [18, 30]) {
      const days = SEEDS.map((s) => ({ map: treasureMap(s, digs), finds: pretendTribe(treasureMap(s, digs), digs, s, 0.7) }));
      const beforeNight = days.filter(({ map, finds }) => finds[(digs * 2) / 3 - 1] === map.bags.length).length;
      const inTheEnd = days.filter(({ map, finds }) => finds[digs - 1] === map.bags.length).length;
      expect(beforeNight / days.length, String(digs)).toBeLessThan(0.1);
      expect(inTheEnd / days.length, String(digs)).toBeGreaterThan(0.6);
    }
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
