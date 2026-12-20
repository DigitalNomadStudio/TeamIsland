import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason } from "@/modules/game-core";
import { getChallenge, pickChallenges } from "..";
import { SHELL_DIGS, dealBandanas, shellHunt } from "../shells";

const SEEDS = Array.from({ length: 200 }, (_, i) => `seed-${i}`);
const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const count = (deal: Record<string, string>, colour: string) => Object.values(deal).filter((c) => c === colour).length;

describe("Shell Dig", () => {
  it("always deals even tribes, and one extra when the number is odd", () => {
    for (const n of [4, 9, 15, 20, 21]) {
      for (const seed of SEEDS.slice(0, 40)) {
        const deal = dealBandanas(seed, people(n));
        expect(Object.keys(deal)).toHaveLength(n);
        expect(Math.abs(count(deal, "red") - count(deal, "blue"))).toBe(n % 2);
      }
    }
  });

  it("gives everybody about an even chance of each colour", () => {
    const reds = SEEDS.filter((s) => dealBandanas(s, people(20)).p3 === "red").length;
    expect(reds).toBeGreaterThan(70);
    expect(reds).toBeLessThan(130);
  });

  it("deals the same whatever order the players are listed in", () => {
    expect(dealBandanas("s", people(20).reverse())).toEqual(dealBandanas("s", people(20)));
  });

  it("finds your shell on the last dig and never before, after a hunt that's never long", () => {
    const lengths = new Set<number>();
    for (const seed of SEEDS) {
      const finds = shellHunt(seed, ["Marcus", "Mia", "Dek", "Rosa", "Tane", "Priya"]);
      lengths.add(finds.length);
      expect(finds.findIndex((f) => f.kind === "yours")).toBe(finds.length - 1);
      expect(finds.filter((f) => f.kind === "theirs").length).toBeGreaterThan(0);
      const names = finds.flatMap((f) => (f.kind === "theirs" ? [f.name] : []));
      expect(new Set(names).size).toBe(names.length);
    }
    expect([...lengths].sort()).toEqual([3, 4, 5, 6]);
    expect(SHELL_DIGS).toEqual({ fewest: 3, most: 6 });
  });

  it("still works with nobody else on the beach", () => {
    expect(shellHunt("s", []).at(-1)).toEqual({ kind: "yours" });
  });

  it("is never dealt to a season as an ordinary challenge", () => {
    const plan = planSeason(defaultSetup());
    const picks = pickChallenges({
      plan, packIds: [], playerCount: 20, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s",
      catalogue: [getChallenge("A108")!],
    }).picks;
    expect(picks).toHaveLength(0);
  });
});
