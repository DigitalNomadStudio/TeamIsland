import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CATALOGUE, getChallenge } from "../catalogue";
import { FIRE_LEVELS, fireBoard, fireHint, needsNoGuess, torchesLit, turnPiece } from "../fire";
import { DEFAULT_LEVEL, LEVELS, atLevel, levelFor, levelOf, levelsIn, type Level } from "../levels";
import type { PickedChallenge } from "../pick";
import { ROPE_LEVELS, onSand, ropeBoard, ropeHint, ropesCaught } from "../ropes";
import { instanceFromPick } from "../season";
import type { Challenge } from "../types";

const SEEDS = Array.from({ length: 50 }, (_, i) => `seed-${i}`);
const ALL: Level[] = [...LEVELS];

const ropes = getChallenge("A105") as Challenge;
const plain = CATALOGUE.find((c) => !c.levels) as Challenge;

const pick = {
  periodIndex: 2,
  slot: 0,
  challengeId: ropes.id,
  kind: "immunity",
  awardsImmunity: true,
  opensAt: "2027-02-05T09:00:00.000Z",
  deadlineAt: "2027-02-08T09:00:00.000Z",
} as PickedChallenge;

const made = (challenge: Challenge, choice: { level?: Level; easier?: boolean } = {}) =>
  instanceFromPick({ pick, seasonId: "s", challenge, inPlay: [{ id: "ana" }, { id: "bo" }], merged: true, ...choice });

describe("which level a challenge is played at", () => {
  it("is medium until somebody says otherwise", () => {
    expect(levelFor({ levels: ALL })).toBe("medium");
    expect(levelFor({ levels: ALL, level: "hard" })).toBe("hard");
  });

  it("goes one easier for a junior season, and stops at the easiest it has", () => {
    expect(levelFor({ levels: ALL }, { easier: true })).toBe("easy");
    expect(levelFor({ levels: ALL, level: "hard" }, { easier: true })).toBe("medium");
    expect(levelFor({ levels: ALL, level: "easy" }, { easier: true })).toBe("easy");
    expect(levelFor({ levels: ["medium", "hard"] }, { easier: true })).toBe("medium");
    expect(levelFor({ levels: ["easy", "hard"], level: "hard" }, { easier: true })).toBe("easy");
  });

  it("leaves a level picked on purpose as it is, and ignores one the challenge hasn't got", () => {
    expect(levelFor({ levels: ALL }, { level: "hard" })).toBe("hard");
    expect(levelFor({ levels: ALL }, { level: "hard", easier: true })).toBe("hard");
    expect(levelFor({ levels: ["easy", "medium"] }, { level: "hard" })).toBe("medium");
  });

  it("means nothing to a challenge without levels", () => {
    expect(levelFor({}, { level: "easy", easier: true })).toBeUndefined();
    expect(levelFor({ levels: [] }, { easier: true })).toBeUndefined();
  });

  it("only offers the levels a game has settings for", () => {
    expect(levelsIn({ hard: 3, medium: 2 })).toEqual(["medium", "hard"]);
    expect(atLevel({ medium: 2, hard: 3 }, "hard")).toBe(3);
    expect(atLevel({ medium: 2, hard: 3 }, "easy")).toBe(2);
    expect(atLevel({ medium: 2, hard: 3 })).toBe(2);
  });

  it("has every challenge's usual level among the ones it offers", () => {
    for (const c of CATALOGUE.filter((c) => c.levels)) expect(c.levels, c.id).toContain(levelFor(c));
    // Les decides when either of these gets easier.
    expect(levelFor(ropes)).toBe("medium");
    expect(levelFor(getChallenge("A103") as Challenge)).toBe("medium");
  });
});

describe("the level on an instance", () => {
  it("is fixed when it is made", () => {
    expect(made(ropes).level).toBe("medium");
    expect(made(ropes, { easier: true }).level).toBe("easy");
    expect(made(ropes, { level: "hard" }).level).toBe("hard");
  });

  it("is left off altogether where there are no levels, because the database won't take an undefined", () => {
    expect("level" in made(plain, { easier: true, level: "easy" })).toBe(false);
  });

  it("reads as medium on one made before there were levels", () => {
    expect(levelOf({})).toBe(DEFAULT_LEVEL);
    expect(levelOf({ level: "hard" })).toBe("hard");
  });
});

describe("the boards at each level", () => {
  /** Taken from the code as it was before levels, over the first fifty seeds. */
  it("deals the medium boards that were always dealt, with or without a level", () => {
    const print = (deal: (seed: string) => unknown) =>
      createHash("sha256").update(JSON.stringify(SEEDS.map(deal))).digest("hex").slice(0, 16);
    expect(print((s) => ropeBoard(s))).toBe("e1d871ce61e55547");
    expect(print((s) => ropeBoard(s, "medium"))).toBe("e1d871ce61e55547");
    expect(print((s) => fireBoard(s))).toBe("68bd5f79320f51a2");
    expect(print((s) => fireBoard(s, "medium"))).toBe("68bd5f79320f51a2");
  });

  it.each(ALL)("deals ropes at %s that are all one size and can be undone", (level) => {
    const size = ROPE_LEVELS[level];
    for (const seed of SEEDS) {
      const board = ropeBoard(seed, level);
      expect(board.knots).toHaveLength(size.knots);
      expect(board.ropes).toHaveLength(size.ropes);
      expect(ropesCaught(board, board.knots).size, seed).toBeGreaterThan(size.ropes / 2);
      expect(ropesCaught(board, board.home).size, seed).toBe(0);
      for (const spot of [...board.knots, ...board.home]) expect(onSand(spot)).toEqual(spot);
    }
  });

  it.each(ALL)("deals fires at %s that are all one size and never need a guess", (level) => {
    const size = FIRE_LEVELS[level];
    for (const seed of SEEDS) {
      const board = fireBoard(seed, level);
      expect(board.pieces).toHaveLength(size.columns * size.rows);
      expect(board.torches).toHaveLength(size.torches);
      expect(needsNoGuess(board), seed).toBe(true);
      const pieces = [...board.pieces];
      for (let h = fireHint(board, pieces); h; h = fireHint(board, pieces)) pieces[h.piece] = turnPiece(pieces[h.piece], h.turns);
      expect(torchesLit(board, pieces), seed).toBe(size.torches);
    }
  });

  it("takes more hints to get through the harder it is", () => {
    const ropeHints = (level: Level) =>
      SEEDS.slice(0, 6).reduce((sum, seed) => {
        const board = ropeBoard(seed, level);
        let spots = board.knots;
        let n = 0;
        for (; ropesCaught(board, spots).size > 0; n++) spots = ropeHint(board, spots)!.spots;
        return sum + n;
      }, 0);
    const fireHints = (level: Level) =>
      SEEDS.reduce((sum, seed) => {
        const board = fireBoard(seed, level);
        const pieces = [...board.pieces];
        let n = 0;
        for (let h = fireHint(board, pieces); h; h = fireHint(board, pieces), n++) pieces[h.piece] = turnPiece(pieces[h.piece], h.turns);
        return sum + n;
      }, 0);
    for (const count of [ropeHints, fireHints]) {
      expect(count("easy")).toBeLessThan(count("medium"));
      expect(count("medium")).toBeLessThan(count("hard"));
    }
  }, 60_000);
});
