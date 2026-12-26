import { describe, expect, it } from "vitest";
import { getChallenge } from "../catalogue";
import { EEL_HINT_MS, EEL_LEVELS, EEL_WRONG_MS, eelHint, eelInTheWay, eelPool, eelsFree, freeOnAverage, wayOut, type EelPool } from "../eels";
import { LEVELS } from "../levels";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

/** Three wide. The top one points right with nothing in front. The one below points up at it. */
const LITTLE: EelPool = {
  wide: 3,
  tall: 4,
  eels: [
    { cells: [0, 1, 2], way: 1, colour: 0 },
    { cells: [10, 7, 4], way: 0, colour: 1 },
  ],
};

describe("Free the Eels", () => {
  it("deals the same pool from the same seed, and another from another", () => {
    expect(eelPool("s")).toEqual(eelPool("s"));
    expect(eelPool("s")).not.toEqual(eelPool("t"));
    expect(eelPool("s")).toEqual(eelPool("s", "medium"));
  });

  it("lets an eel out only when nothing is in front of it", () => {
    expect(eelInTheWay(LITTLE, new Set(), 0)).toBeNull();
    expect(eelInTheWay(LITTLE, new Set(), 1)).toBe(0);
    expect(eelsFree(LITTLE, new Set())).toEqual([0]);
    expect(eelsFree(LITTLE, new Set([0]))).toEqual([1]);
    expect(wayOut(LITTLE, 4, 0)).toEqual([1]);
  });

  describe.each(LEVELS)("at %s", (level) => {
    const size = EEL_LEVELS[level];
    const pools = SEEDS.map((s) => eelPool(s, level));

    it("has the same number of eels for everybody, none of them on top of another", () => {
      for (const { eels, wide, tall } of pools) {
        expect(eels).toHaveLength(size.eels);
        const all = eels.flatMap((e) => e.cells);
        expect(new Set(all).size).toBe(all.length);
        for (const c of all) expect(c >= 0 && c < wide * tall).toBe(true);
      }
    });

    it("draws every eel in one piece, with its neck behind its head and its own way out clear", () => {
      for (const pool of pools) {
        for (const { cells, way } of pool.eels) {
          expect(cells.length).toBeGreaterThanOrEqual(3);
          expect(cells.length).toBeLessThanOrEqual(size.longest);
          cells.slice(1).forEach((c, i) => expect([0, 1, 2, 3].map((w) => wayOut(pool, cells[i], w)[0])).toContain(c));
          expect(wayOut(pool, cells.at(-1)!, (way + 2) % 4)[0]).toBe(cells.at(-2));
          expect(wayOut(pool, cells.at(-1)!, way).some((c) => cells.includes(c))).toBe(false);
        }
      }
    });

    it("starts with a few free and not many", () => {
      for (const pool of pools) {
        const open = eelsFree(pool, new Set()).length;
        expect(open).toBeGreaterThan(0);
        expect(open).toBeLessThanOrEqual(size.openAtStart);
      }
    });

    it("can always be emptied, whichever free one goes next", () => {
      for (const pool of pools) {
        for (const pick of ["first", "last"] as const) {
          const gone = new Set<number>();
          while (gone.size < pool.eels.length) {
            const next = eelsFree(pool, gone).at(pick === "first" ? 0 : -1);
            expect(next).toBeDefined();
            gone.add(next!);
          }
        }
      }
    });

    it("gives hints that always let one out", () => {
      for (const pool of pools.slice(0, 15)) {
        const gone = new Set<number>();
        for (let h = eelHint(pool, gone); h !== null; h = eelHint(pool, gone)) {
          expect(eelInTheWay(pool, gone, h)).toBeNull();
          gone.add(h);
        }
        expect(gone.size).toBe(pool.eels.length);
      }
    });
  });

  it("has fewer to choose from on hard, for its size, than on medium", () => {
    const free = (level: "medium" | "hard") => SEEDS.map((s) => freeOnAverage(eelPool(s, level)));
    const share = (all: number[], level: "medium" | "hard") =>
      all.reduce((a, b) => a + b, 0) / all.length / EEL_LEVELS[level].eels;
    const hard = free("hard");
    expect(share(hard, "hard")).toBeLessThan(share(free("medium"), "medium") * 0.75);
    expect(Math.max(...hard)).toBeLessThan(EEL_LEVELS.hard.freeOnAverage + 0.5);
    expect(freeOnAverage(LITTLE)).toBe(1);
  }, 20_000);

  it("makes a hint dearer than a wrong tap", () => {
    expect(EEL_HINT_MS).toBeGreaterThan(EEL_WRONG_MS);
  });

  it("stays out of seasons until it has been tried", () => {
    expect(getChallenge("A112")?.trial).toBe(true);
  });
});
