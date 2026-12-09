import { describe, expect, it } from "vitest";
import {
  distanceFrom,
  hiddenNumber,
  holdRivals,
  ISLAND_SYMBOLS,
  lightSequence,
  loreRun,
} from "../generate";

describe("lightSequence", () => {
  it("gives the whole season the same sequence", () => {
    expect(lightSequence("seed-1")).toEqual(lightSequence("seed-1"));
  });

  it("gives a different season a different one", () => {
    expect(lightSequence("seed-1")).not.toEqual(lightSequence("seed-2"));
  });

  it("starts at three and adds one a round", () => {
    const run = lightSequence("seed-1", 5);
    expect(run.map((r) => r.length)).toEqual([3, 4, 5, 6, 7]);
  });

  it("keeps what came before, so round four opens with round three", () => {
    const run = lightSequence("seed-1", 4);
    expect(run[3].slice(0, run[2].length)).toEqual(run[2]);
  });

  it("only ever uses the island's own symbols", () => {
    for (const round of lightSequence("seed-1")) {
      for (const symbol of round) expect(ISLAND_SYMBOLS).toContain(symbol);
    }
  });
});

describe("loreRun", () => {
  it("is the same run for one season and a different one for another", () => {
    expect(loreRun("seed-1")).toEqual(loreRun("seed-1"));
    expect(loreRun("seed-1")).not.toEqual(loreRun("seed-2"));
  });

  it("never asks for more questions than it has", () => {
    expect(loreRun("seed-1", 500).length).toBeLessThanOrEqual(14);
  });

  it("asks about how the game works, with both answers represented", () => {
    const run = loreRun("seed-1", 14);
    expect(run.some((q) => q.answer)).toBe(true);
    expect(run.some((q) => !q.answer)).toBe(true);
  });

  it("keeps the island's language out of trouble", () => {
    const banned = /survivor|tribe has spoken|eliminat/i;
    for (const q of loreRun("seed-1", 14)) expect(q.statement).not.toMatch(banned);
  });
});

describe("hiddenNumber", () => {
  it("is stable for a season and inside the range", () => {
    expect(hiddenNumber("seed-1")).toBe(hiddenNumber("seed-1"));
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const n = hiddenNumber(seed, 100);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(100);
    }
  });
});

describe("distanceFrom", () => {
  it("measures how far under the guess was", () => {
    expect(distanceFrom(60, 55)).toBe(5);
    expect(distanceFrom(60, 60)).toBe(0);
  });

  it("puts a guess over the target out of it entirely", () => {
    // Not a very large number: going over is the risk, and it has to read as out.
    expect(distanceFrom(60, 61)).toBeNull();
  });
});

describe("holdRivals", () => {
  it("gives everybody a time and keeps it stable for the season", () => {
    const names = ["Ana", "Bo", "Cas"];
    expect(holdRivals("seed-1", names)).toEqual(holdRivals("seed-1", names));
    expect(holdRivals("seed-1", names)).toHaveLength(3);
  });

  it("keeps them long enough to watch and short enough to end", () => {
    for (const rival of holdRivals("seed-1", ["Ana", "Bo", "Cas", "Dev", "Eve"])) {
      expect(rival.lastsMs).toBeGreaterThanOrEqual(20_000);
      expect(rival.lastsMs).toBeLessThanOrEqual(240_000);
    }
  });
});
