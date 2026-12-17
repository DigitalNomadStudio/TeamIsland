import { describe, expect, it } from "vitest";
import {
  HUNT_COLOURS,
  ISLAND_SYMBOLS,
  PAIRS_MISS_MS,
  barAt,
  distanceFrom,
  hiddenNumber,
  CRAB_REACH,
  crabMs,
  crabSpots,
  holdRivals,
  huntColour,
  huntExample,
  lightSequence,
  lightWaits,
  loreRun,
  markPoints,
  markRun,
  pairsBoard,
  pairsScore,
} from "../generate";
import { CATALOGUE } from "../catalogue";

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

describe("Chase the Crab", () => {
  it("keeps every crab in the box and well away from the last one", () => {
    for (const seed of ["a", "b", "c"]) {
      const spots = crabSpots(seed);
      expect(spots).toEqual(crabSpots(seed));
      spots.forEach((s, i) => {
        expect(Math.min(s.x, s.y, 100 - s.x, 100 - s.y)).toBeGreaterThan(CRAB_REACH);
        if (i > 0) expect(Math.hypot(s.x - spots[i - 1].x, s.y - spots[i - 1].y)).toBeGreaterThan(2 * CRAB_REACH);
      });
    }
  });

  it("gets faster the whole way, until nobody could keep up", () => {
    expect(crabMs(0)).toBeGreaterThan(2_000);
    for (let s = 1; s < 60; s++) expect(crabMs(s * 1_000)).toBeLessThan(crabMs((s - 1) * 1_000));
    expect(crabMs(60_000)).toBeLessThan(400);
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

describe("the duel's play screens", () => {
  it("deals the same board to everybody, two of each", () => {
    const board = pairsBoard("s");
    expect(board).toHaveLength(16);
    expect(pairsBoard("s")).toEqual(board);
    expect(pairsBoard("t")).not.toEqual(board);
    for (const symbol of board) expect(board.filter((b) => b === symbol)).toHaveLength(2);
    expect(pairsBoard("s", true)).toHaveLength(20);
  });

  it("makes a wasted pair dearer than the time it takes to look", () => {
    expect(pairsScore(30_000, 3, PAIRS_MISS_MS.usual)).toBe(36_000);
    expect(pairsScore(30_000, 3, PAIRS_MISS_MS.dear)).toBe(42_000);
  });

  it("narrows the mark every round and keeps it on the bar", () => {
    for (const narrow of [false, true]) {
      const run = markRun("s", narrow);
      expect(run).toHaveLength(10);
      for (const [i, m] of run.entries()) {
        expect(m.at - m.half).toBeGreaterThan(0);
        expect(m.at + m.half).toBeLessThan(100);
        if (i > 0) expect(m.half).toBeLessThan(run[i - 1].half);
      }
    }
    expect(markRun("s", true)[0].half).toBeLessThan(markRun("s")[0].half);
  });

  it("sweeps the bar across and back, from either end", () => {
    expect([0, 500, 1_000, 1_500, 2_000].map((ms) => barAt(ms, 1_000))).toEqual([0, 50, 100, 50, 0]);
    expect(barAt(0, 1_000, true)).toBe(100);
  });

  it("pays ten for the middle, five for the edge and nothing past it", () => {
    const mark = { at: 50, half: 10, sweepMs: 1_000 };
    expect([50, 60, 40, 61].map((at) => markPoints(at, mark))).toEqual([10, 5, 5, 0]);
  });

  it("waits longer when the twist says so", () => {
    expect(Math.min(...lightWaits("s", true))).toBeGreaterThanOrEqual(3_000);
    expect(Math.max(...lightWaits("s"))).toBeLessThanOrEqual(4_000);
  });
});

describe("the photo hunt's colour", () => {
  it("is the same for everybody in a season and changes from one to the next", () => {
    expect(huntColour("s1")).toEqual(huntColour("s1"));
    const dealt = new Set(Array.from({ length: 200 }, (_, i) => huntColour(`s${i}`).name));
    expect(dealt.size).toBe(HUNT_COLOURS.length);
  });

  it("never asks for food in a colour food doesn't come in", () => {
    const dealt = new Set(Array.from({ length: 200 }, (_, i) => huntColour(`s${i}`, "A37-t2").name));
    expect([...dealt].sort()).toEqual(["green", "orange", "red", "yellow"]);
  });

  it("is never given away before the clock starts", () => {
    const hunt = CATALOGUE.find((c) => c.id === "A37")!;
    for (const t of hunt.twists) {
      // Every question has an example of its own, in a colour that is never dealt.
      for (const { name } of HUNT_COLOURS) expect(huntExample(t.id).toLowerCase(), t.id).not.toContain(name);
      expect(t.text).toMatch(/^What .*\?$/);
    }
    for (const { name } of HUNT_COLOURS) {
      expect(hunt.name.toLowerCase()).not.toContain(name);
      expect(hunt.copy.drop.toLowerCase()).not.toContain(name);
    }
  });
});
