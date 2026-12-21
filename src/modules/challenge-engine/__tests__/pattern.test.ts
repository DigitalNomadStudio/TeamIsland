import { describe, expect, it } from "vitest";
import { PATTERN_COUNT, PATTERN_EASY, patternPuzzles, patternScore, pictureKey, pictureWords, type PatternPuzzle, type Picture } from "../pattern";
import { getChallenge, rankEntries } from "../index";
import { anEntry } from "./fixtures";

const SEEDS = Array.from({ length: 200 }, (_, i) => `season-${i}`);
const everyGame = SEEDS.map((s) => patternPuzzles(s));
const right = (p: PatternPuzzle) => p.choices[p.answer];
const keysOf = (p: Picture | null) => new Set((p?.things ?? []).map((t) => `${t.thing}@${t.x},${t.y}`));
const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/** Checks a rule on the two rows that are finished, then says which choices finish the third. */
function fits(p: PatternPuzzle, rule: (a: Set<string>, b: Set<string>) => string[]): number[] {
  const row = (r: number) => p.board.slice(r * 3, r * 3 + 3).map(keysOf);
  for (const r of [0, 1]) {
    const [a, b, c] = row(r);
    expect(same(new Set(rule(a, b)), c)).toBe(true);
  }
  const [a, b] = row(2);
  const want = new Set(rule(a, b));
  return p.choices.flatMap((c, i) => (same(keysOf(c), want) ? [i] : []));
}

describe("Crack the Pattern", () => {
  it("is twenty puzzles, with four choices in the easy six and six after that", () => {
    for (const game of everyGame) {
      expect(game).toHaveLength(PATTERN_COUNT);
      game.forEach((p, i) => expect(p.choices, `puzzle ${i + 1}`).toHaveLength(i < PATTERN_EASY ? 4 : 6));
    }
  });

  it("never offers two pictures that look the same", () => {
    for (const game of everyGame) {
      game.forEach((p, i) => expect(new Set(p.choices.map(pictureKey)).size, `puzzle ${i + 1}`).toBe(p.choices.length));
    }
  });

  it("deals everybody in a season the same game, and another season a different one", () => {
    expect(patternPuzzles("a")).toEqual(patternPuzzles("a"));
    expect(patternPuzzles("a")).not.toEqual(patternPuzzles("b"));
  });

  it("doesn't favour one spot for the answer", () => {
    for (let i = 0; i < PATTERN_COUNT; i++) {
      const spots = new Set(everyGame.map((g) => g[i].answer));
      expect(spots.size, `puzzle ${i + 1}`).toBe(everyGame[0][i].choices.length);
    }
  });

  it("keeps everything inside the picture", () => {
    for (const game of everyGame) {
      for (const p of game) {
        for (const pic of [...p.board, ...p.choices]) {
          for (const t of pic?.things ?? []) {
            expect(Math.min(t.x, t.y) - t.size / 2, JSON.stringify(t)).toBeGreaterThanOrEqual(t.thing === "stick" ? -30 : 0);
            expect(Math.max(t.x, t.y) + t.size / 2, JSON.stringify(t)).toBeLessThanOrEqual(t.thing === "stick" ? 130 : 100);
          }
        }
      }
    }
  });

  it("has exactly one answer to the puzzles about adding, taking away and overlapping", () => {
    const both = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x));
    const minus = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
    for (const game of everyGame) {
      expect(fits(game[9], (a, b) => [...a, ...b])).toEqual([game[9].answer]);
      expect(fits(game[12], minus)).toEqual([game[12].answer]);
      expect(fits(game[17], both)).toEqual([game[17].answer]);
      expect(fits(game[19], (a, b) => [...minus(a, b), ...minus(b, a)])).toEqual([game[19].answer]);
    }
  });

  it("has one of everything in each row and column of the ones that work that way", () => {
    for (const game of everyGame) {
      for (const [at, looks] of [
        [14, [(p: Picture) => p.things.length, (p: Picture) => p.things[0].thing]],
        [15, [(p: Picture) => p.frame, (p: Picture) => p.things[0].thing]],
        [18, [(p: Picture) => p.frame, (p: Picture) => p.things[0].thing]],
      ] as const) {
        const cells = game[at].board.map((p) => p ?? right(game[at]));
        for (const look of looks) {
          for (const n of [0, 1, 2]) {
            expect(new Set([0, 1, 2].map((m) => look(cells[n * 3 + m]))).size).toBe(3);
            expect(new Set([0, 1, 2].map((m) => look(cells[m * 3 + n]))).size).toBe(3);
          }
        }
      }
    }
  });

  it("puts the missing piece back so the whole pattern follows its rule", () => {
    for (const [p] of everyGame.map((g) => [g[7]])) {
      const board = p.board[0]!;
      const hole = board.hole!;
      const piece = right(p).things.map((t) => ({ thing: t.thing, x: hole.x + (t.x < 50 ? 10 : 30), y: hole.y + (t.y < 50 ? 10 : 30) }));
      const at = new Map([...board.things, ...piece].map((t) => [`${t.x},${t.y}`, t.thing]));
      expect(at.size).toBe(25);
      // Whatever the rule is, everything two along or two down is the same again.
      for (const [spot, thing] of at) {
        const [x, y] = spot.split(",").map(Number);
        if (x + 40 < 100) expect(at.get(`${x + 40},${y}`)).toBe(thing);
        if (y + 40 < 100) expect(at.get(`${x},${y + 40}`)).toBe(thing);
      }
    }
  });

  it("carries on the count and the quarter turn", () => {
    for (const game of everyGame) {
      expect(right(game[4]).things).toHaveLength(4);
      const turns = [...game[5].board.slice(0, 3), right(game[5])].map((p) => p!.things[0].turn!);
      for (const i of [1, 2, 3]) expect((turns[i] - turns[i - 1] + 360) % 360).toBe(90);
      const grid = [...game[8].board.slice(0, 8), right(game[8])].map((p) => p!.things[0].turn!);
      for (const i of [1, 2, 4, 5, 7, 8]) expect((grid[i] - grid[i - 1] + 360) % 360).toBe(90);
    }
  });

  it("marks them, and a gap or a wrong one is just not a point", () => {
    const game = patternPuzzles("marks");
    const all = game.map((p) => p.answer);
    expect(patternScore(game, all)).toBe(20);
    expect(patternScore(game, all.map((a, i) => (i < 3 ? null : i < 5 ? (a + 1) % 4 : a)))).toBe(15);
  });

  it("puts the quicker of two people on the same score first, whoever sent theirs in first", () => {
    const slow = anEntry("slow", 12, { secondary: 400_000, submittedAt: "2027-02-05T10:00:00.000Z" });
    const quick = anEntry("quick", 12, { secondary: 300_000, submittedAt: "2027-02-06T10:00:00.000Z" });
    const { standings, tieBreaks } = rankEntries([slow, quick], { mode: getChallenge("A110")!.scoring });
    expect(standings.map((s) => s.playerId)).toEqual(["quick", "slow"]);
    expect(tieBreaks).toEqual([]);
  });

  it("can be read out", () => {
    expect(pictureWords({ things: [], frame: "rope" })).toBe("empty inside a ring");
    expect(pictureWords(right(patternPuzzles("x")[4]))).toMatch(/^four /);
  });

  it("stays on the Try it page until Les has played it", () => {
    expect(getChallenge("A110")?.trial).toBe(true);
  });
});
