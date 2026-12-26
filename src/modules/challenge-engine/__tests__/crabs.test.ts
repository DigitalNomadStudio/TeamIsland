import { describe, expect, it } from "vitest";
import { getChallenge } from "../catalogue";
import { CRAB_HINT_MS, CRAB_LEVELS, CRAB_WRONG_MS, crabBeach, crabHint, crabRulesOut, otherAnswer, workOutCrabs } from "../crabs";
import { LEVELS } from "../levels";

const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

describe("Hidden Crabs", () => {
  it("deals the same beach from the same seed, and another from another", () => {
    expect(crabBeach("s")).toEqual(crabBeach("s"));
    expect(crabBeach("s")).not.toEqual(crabBeach("t"));
    expect(crabBeach("s")).toEqual(crabBeach("s", "medium"));
  });

  it("rules out the row, the column, the patch and all round a crab", () => {
    // Four by four, in quarters. The crab is one in from the top left.
    const beach = { side: 4, patches: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3] };
    expect(crabRulesOut(beach, 5)).toEqual([0, 1, 2, 4, 6, 7, 8, 9, 10, 13]);
  });

  it("is a six, an eight and a nine", () => {
    expect(LEVELS.map((l) => CRAB_LEVELS[l].side)).toEqual([6, 8, 9]);
  });

  describe.each(LEVELS)("at %s", (level) => {
    const { side } = CRAB_LEVELS[level];
    const beaches = SEEDS.map((s) => crabBeach(s, level));

    it("hides one crab in every row, column and patch, and none of them touching", () => {
      for (const beach of beaches) {
        expect(beach.crabs).toHaveLength(side);
        for (const of of [(c: number) => Math.floor(c / side), (c: number) => c % side, (c: number) => beach.patches[c]]) {
          expect(new Set(beach.crabs.map(of)).size).toBe(side);
        }
        for (const c of beach.crabs) expect(crabRulesOut(beach, c).some((o) => beach.crabs.includes(o))).toBe(false);
      }
    });

    it("keeps every patch in one piece", () => {
      for (const { patches, crabs } of beaches) {
        crabs.forEach((start) => {
          const seen = new Set([start]);
          for (const c of seen) {
            const col = c % side;
            for (const n of [c - side, c + side, col > 0 ? c - 1 : -1, col < side - 1 ? c + 1 : -1]) {
              if (patches[n] === patches[start]) seen.add(n);
            }
          }
          expect(seen.size).toBe(patches.filter((p) => p === patches[start]).length);
        });
      }
    });

    it("gives no crab away with a patch that is too small", () => {
      for (const { patches, crabs } of beaches) {
        for (const c of crabs) expect(patches.filter((p) => p === patches[c]).length).toBeGreaterThanOrEqual(CRAB_LEVELS[level].smallest);
      }
    });

    it("has one answer, and it can be worked out without a guess", () => {
      for (const beach of beaches) {
        expect(otherAnswer(beach, beach.crabs)).toBeNull();
        expect([...workOutCrabs(beach)].sort((a, b) => a - b)).toEqual(beach.crabs);
      }
    });

    it("gives hints that are always a crab they haven't found", () => {
      for (const beach of beaches) {
        const found: number[] = [];
        for (let h = crabHint(beach, found); h !== null; h = crabHint(beach, found)) {
          expect(beach.crabs).toContain(h);
          expect(found).not.toContain(h);
          found.push(h);
        }
        expect(found).toHaveLength(side);
      }
    });
  });

  it("makes a hint dearer than a wrong dig", () => {
    expect(CRAB_HINT_MS).toBeGreaterThan(CRAB_WRONG_MS);
  });

  it("stays out of seasons until it has been tried", () => {
    expect(getChallenge("A113")?.trial).toBe(true);
  });
});
