import { describe, expect, it } from "vitest";
import { getChallenge, pickChallenges } from "..";
import {
  DIGS_EACH, digsEach, directions, follow, muddled, nearestBag, pretendDig, pretendTribe, squaresApart, treasureMap, treasureWinner,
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

  it("points to the nearest bag still buried, and moves on when one comes up", () => {
    expect(nearestBag(SMALL, 1, [1])).toBe(0);
    expect(nearestBag(SMALL, 1, [1, 0])).toBe(8);
    expect(nearestBag(SMALL, 1, [1, 0, 8])).toBeNull();
  });

  it("gives directions like a treasure map", () => {
    const eight = { columns: 8 };
    // From the fourth square of the fourth row.
    expect(directions(eight, 27, 9)).toBe("2 steps north-west");
    expect(directions(eight, 27, 10)).toBe("1 step north-west, then 1 step north");
    expect(directions(eight, 27, 31)).toBe("4 steps east");
    expect(directions(eight, 27, 53)).toBe("2 steps south-east, then 1 step south");
    expect(directions(eight, 27, 32)).toBe("1 step south-west, then 2 steps west");
  });

  it("never gives the same directions to two squares", () => {
    const m = { columns: 8 };
    for (const from of [0, 27, 63]) {
      const said = Array.from({ length: 64 }, (_, to) => to).filter((to) => to !== from).map((to) => directions(m, from, to));
      expect(new Set(said).size).toBe(63);
    }
  });

  it("reads its own directions back to the same square, from anywhere to anywhere", () => {
    const m = treasureMap("s", 18);
    for (let from = 0; from < 64; from++)
      for (let to = 0; to < 64; to++) if (to !== from) expect(follow(m, from, directions(m, from, to))).toBe(to);
  });

  it("reads directions however somebody types them", () => {
    const m = treasureMap("s", 18);
    const said = (text: string) => follow(m, 27, text);
    for (const text of ["2 steps northwest then 1 north", "2nw 1n", "Two north west, one north", "NW 2, N 1", "up 3 left 2", "3 up, 2 left", "It's three north and two west"])
      expect(said(text), text).toBe(1);
    expect(said("the next one is north 2")).toBe(11);
    expect(said("north")).toBe(19);
    expect(said("over there somewhere")).toBe("lost");
    expect(said("2 of them")).toBe("lost");
    expect(said("9 steps west")).toBe("sea");
  });

  it("gets muddled into a real square that nobody has dug, and not the right one", () => {
    const m = treasureMap("s", 18);
    for (const seed of SEEDS) {
      const at = muddled(m, 27, 9, [27, 13], seed);
      expect([9, 13, 27]).not.toContain(at);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(64);
      expect(pretendDig(m, [27], 9, seed, 1)).toBe(9);
      expect(pretendDig(m, [27], 9, seed, 0)).not.toBe(9);
    }
  });

  it("is still open when the night digs land, and can be won with them", () => {
    for (const digs of [18, 30]) {
      const days = SEEDS.map((s) => ({ map: treasureMap(s, digs), finds: pretendTribe(treasureMap(s, digs), digs, s, 0.75) }));
      const beforeNight = days.filter(({ map, finds }) => finds[(digs * 2) / 3 - 1] === map.bags.length).length;
      const inTheEnd = days.filter(({ map, finds }) => finds[digs - 1] === map.bags.length).length;
      expect(beforeNight / days.length, String(digs)).toBeLessThan(0.05);
      expect(inTheEnd / days.length, String(digs)).toBeGreaterThan(0.6);
    }
  });

  it("goes worse for a tribe that can't follow directions", () => {
    const total = (right: number) => SEEDS.reduce((sum, s) => sum + pretendTribe(treasureMap(s, 18), 18, s, right)[11], 0);
    expect(total(1)).toBeGreaterThan(total(0.4) * 1.3);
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

  it("is dealt to the tribe against tribe challenge and nothing else", () => {
    const plan = planSeason(defaultSetup());
    const picks = pickChallenges({
      plan, packIds: [], playerCount: 20, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s",
      catalogue: [getChallenge("A107")!],
    }).picks;
    expect(picks).toHaveLength(1);
    expect(picks[0]).toMatchObject({ kind: "immunity", perTribe: true });
  });

  it("fits a short slot in a test season, and never runs past it", () => {
    const plan = planSeason(defaultSetup({ playerCount: 14 }));
    const deal = (anyLength: boolean) =>
      pickChallenges({
        plan, packIds: ["around-town"], playerCount: 14, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s", anyLength,
        catalogue: [getChallenge("A104")!, getChallenge("A107")!],
      }).picks.filter((p) => p.perTribe);
    expect(deal(false).map((p) => p.periodIndex)).toEqual([2]);
    const both = deal(true);
    expect(both.map((p) => p.challengeId).sort()).toEqual(["A104", "A107"]);
    for (const p of both) {
      const slot = plan.periods.find((x) => x.index === p.periodIndex)!.challenges[p.slot];
      expect(Date.parse(p.deadlineAt)).toBeLessThanOrEqual(Date.parse(slot.deadlineAt));
    }
  });
});
