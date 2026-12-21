import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GRID_SIZE,
  ODD_ROUNDS,
  PLANTED_WORDS,
  fitsGrid,
  letterGrid,
  oddRounds,
  oddSlips,
  oddSpeed,
  shortestWord,
  wordProblem,
  wordSet,
} from "../index";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

describe("Odd One Out", () => {
  it("deals the same grids from the same seed, and different ones from another", () => {
    expect(oddRounds("a")).toEqual(oddRounds("a"));
    expect(oddRounds("a")).not.toEqual(oddRounds("b"));
  });

  it("always has exactly one that is different, and it is in the grid", () => {
    for (const seed of SEEDS) {
      const rounds = oddRounds(seed);
      expect(rounds).toHaveLength(ODD_ROUNDS);
      for (const r of rounds) {
        expect(r.count).toBe(r.columns * r.columns);
        expect(r.odd).toBeGreaterThanOrEqual(0);
        expect(r.odd).toBeLessThan(r.count);
        // Turned or sized, never neither.
        expect(r.oddTurn !== r.turn || r.oddScale !== 1).toBe(true);
      }
    }
  });

  it("gets harder: the grid grows and the difference shrinks", () => {
    for (const seed of SEEDS) {
      const rounds = oddRounds(seed);
      expect(rounds[0].columns).toBe(3);
      expect(rounds[ODD_ROUNDS - 1].columns).toBe(7);
      for (let i = 1; i < rounds.length; i++) expect(rounds[i].columns).toBeGreaterThanOrEqual(rounds[i - 1].columns);
      const first = rounds[0];
      const last = rounds[ODD_ROUNDS - 1];
      const gap = (r: typeof first) => (r.oddScale !== 1 ? (1 - r.oddScale) * 100 : Math.abs(r.oddTurn - r.turn));
      expect(gap(last)).toBeLessThan(gap(first));
    }
  });

  it("forgives one slip, unless the twist says no second go", () => {
    expect(oddSlips(undefined)).toBe(1);
    expect(oddSlips("A83-t1")).toBe(1);
    expect(oddSlips("A83-t2")).toBe(0);
  });

  it("separates a dead heat on speed, quicker higher", () => {
    expect(oddSpeed(60_000)).toBeGreaterThan(oddSpeed(90_000));
    expect(oddSpeed(10 * 60 * 60_000)).toBe(0);
  });
});

describe("The Long Word", () => {
  const list = wordSet(readFileSync(join(process.cwd(), "public/words/english.txt"), "utf8"));

  it("has every planted word on the list, and none longer than the grid", () => {
    for (const w of PLANTED_WORDS) {
      expect(list.has(w)).toBe(true);
      expect(w.length).toBeLessThanOrEqual(GRID_SIZE);
    }
  });

  it("keeps proper nouns and apostrophes off the list", () => {
    expect([...list].some((w) => /[A-Z']/.test(w))).toBe(false);
  });

  it("deals sixteen letters with one of the long words hidden in them", () => {
    for (const seed of SEEDS) {
      const grid = letterGrid(seed);
      expect(grid).toHaveLength(GRID_SIZE);
      expect(grid.every((ch) => /^[A-Z]$/.test(ch))).toBe(true);
      expect(PLANTED_WORDS.some((w) => fitsGrid(w, grid))).toBe(true);
      expect(letterGrid(seed)).toEqual(grid);
    }
  });

  it("uses each letter on the grid once", () => {
    const grid = [..."CATSDOGEXXXXXXXX"];
    expect(fitsGrid("cats", grid)).toBe(true);
    expect(fitsGrid("dogs", grid)).toBe(true);
    expect(fitsGrid("tact", grid)).toBe(false);
  });

  it("says why a word does not count", () => {
    const grid = [..."CATSDOGEXXXXXXXX"];
    expect(wordProblem("cats", grid, 3, list)).toBeNull();
    expect(wordProblem("ca", grid, 3, list)).toMatch(/shorter than 3/);
    expect(wordProblem("cats", grid, shortestWord("A85-t1"), list)).toMatch(/shorter than 5/);
    expect(wordProblem("bird", grid, 3, list)).toMatch(/not all on the grid/);
    expect(wordProblem("tsac", grid, 3, list)).toMatch(/not on the island's list/);
  });
});
