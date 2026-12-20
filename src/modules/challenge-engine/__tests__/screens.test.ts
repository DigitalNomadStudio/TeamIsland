/**
 * The content behind the screens that score themselves: Odd One Out, Break the
 * Code, The Long Word and Steady Hands.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason } from "@/modules/game-core";
import { CATALOGUE } from "../catalogue";
import { PLAYABLE_FORMATS, hasScreen } from "../formats";
import {
  CIPHER_WRONG_MS,
  MARKER_AT_REST,
  PLANTED_WORDS,
  cipherPuzzle,
  cipherScore,
  cipherSolved,
  drift,
  fitsGrid,
  insideRing,
  keyedAlphabet,
  letterGrid,
  oddRounds,
  stepMarker,
  tiltFrom,
  wordProblem,
} from "../generate";
import { pickChallenges } from "../pick";
import { aChallenge } from "./fixtures";

const SEEDS = Array.from({ length: 60 }, (_, i) => `season-${i}/3/0`);

describe("a challenge with no play screen", () => {
  it("does not exist in the catalogue", () => {
    expect(CATALOGUE.filter((c) => !hasScreen(c.format)).map((c) => c.id)).toEqual([]);
  });

  it("is never dealt, even when nothing else fits", () => {
    const plan = planSeason(defaultSetup({ playerCount: 20, startDate: "2027-02-01", finalistCount: 3 }));
    const args = {
      plan,
      packIds: [],
      playerCount: 20,
      unit: "week" as const,
      photoConsentComplete: true,
      pairsPossible: true,
      seed: "game-1",
    };
    const kinds = ["immunity", "quick-fire", "return-duel"] as const;
    const jigsaw = aChallenge({ id: "no-screen", format: "jigsaw", kinds: [...kinds] });
    const only = pickChallenges({ ...args, catalogue: [jigsaw] });
    expect(only.picks).toEqual([]);
    expect(only.unfilled).toBeGreaterThan(0);
    expect(only.warnings.length).toBeGreaterThan(0);
    for (const pick of pickChallenges({ ...args, catalogue: [...CATALOGUE, jigsaw] }).picks) {
      expect(pick.challengeId).not.toBe("no-screen");
    }
  });

  it("lists each format once", () => {
    expect(new Set(PLAYABLE_FORMATS).size).toBe(PLAYABLE_FORMATS.length);
  });
});

describe("Odd One Out", () => {
  it("is the same run for everybody in a season, and another season's is different", () => {
    expect(oddRounds("a")).toEqual(oddRounds("a"));
    expect(oddRounds("a")).not.toEqual(oddRounds("b"));
  });

  it("always has exactly one that is really different, and it is on the grid", () => {
    for (const seed of SEEDS) {
      for (const r of oddRounds(seed)) {
        expect(r.count).toBe(r.columns ** 2);
        expect(r.odd).toBeGreaterThanOrEqual(0);
        expect(r.odd).toBeLessThan(r.count);
        const turned = Math.abs(r.oddTurn - r.turn);
        expect(turned >= 7 || r.oddScale <= 0.9, JSON.stringify(r)).toBe(true);
      }
    }
  });

  it("gets harder: more of them, and less between them", () => {
    const run = oddRounds("a");
    expect(run[0].columns).toBe(3);
    expect(run.at(-1)!.columns).toBe(7);
    const gap = (r: (typeof run)[number]) => Math.max(Math.abs(r.oddTurn - r.turn) / 90, (1 - r.oddScale) * 2);
    expect(gap(run[0])).toBeGreaterThan(gap(run.at(-1)!) * 3);
  });
});

describe("Break the Code", () => {
  it("starts the swapped alphabet with the key and uses every letter once", () => {
    expect(keyedAlphabet("CAT")).toBe("CATBDEFGHIJKLMNOPQRSUVWXYZ");
    expect(new Set(keyedAlphabet("ISLAND")).size).toBe(26);
  });

  it("leaves the key in the line once, and the rest can be turned back into the sentence", () => {
    for (const seed of SEEDS) {
      const p = cipherPuzzle(seed);
      const words = p.line.split(" ");
      expect(words.filter((w) => w === p.key), seed).toHaveLength(1);
      const swapped = keyedAlphabet(p.key);
      const back = words
        .filter((w) => w !== p.key)
        .map((w) => [...w].map((ch) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[swapped.indexOf(ch)]).join(""))
        .join(" ");
      expect(back, seed).toBe(p.answer);
      expect(p.line, seed).not.toContain(p.answer.split(" ")[0] + " " + p.answer.split(" ")[1]);
    }
  });

  it("takes the sentence however it is typed, with the key word in, out or half worked", () => {
    const p = cipherPuzzle("a");
    const at = p.line.split(" ").indexOf(p.key);
    const withKey = (word: string) => p.answer.split(" ").toSpliced(at, 0, word).join(" ");
    expect(cipherSolved(p.answer, p)).toBe(true);
    expect(cipherSolved(`  ${p.answer.toLowerCase()}. `, p)).toBe(true);
    expect(cipherSolved(withKey(p.key), p)).toBe(true);
    expect(cipherSolved(withKey("Q··X"), p)).toBe(true);
    expect(cipherSolved(p.answer.slice(0, -1), p)).toBe(false);
    expect(cipherSolved("", p)).toBe(false);
  });

  it("charges for a wrong guess", () => {
    expect(cipherScore(60_000, 2)).toBe(60_000 + 2 * CIPHER_WRONG_MS);
  });
});

describe("The Long Word", () => {
  const list = new Set(readFileSync("public/words/english.txt", "utf8").split(/\r?\n/));

  it("has something long in every grid, and the list agrees that it is a word", () => {
    for (const word of PLANTED_WORDS) expect(list.has(word), word).toBe(true);
    for (const seed of SEEDS) {
      const grid = letterGrid(seed);
      expect(grid).toHaveLength(16);
      expect(PLANTED_WORDS.some((w) => fitsGrid(w, grid)), seed).toBe(true);
    }
  });

  it("uses each letter once", () => {
    expect(fitsGrid("noon", [..."NOON"])).toBe(true);
    expect(fitsGrid("noon", [..."NOOX"])).toBe(false);
  });

  it("says why a word does not count", () => {
    const grid = [..."BEACHTORCHSANDXY"];
    expect(wordProblem("beach", grid, 3, list)).toBeNull();
    expect(wordProblem("sand", grid, 5, list)).toMatch(/shorter than 5/);
    expect(wordProblem("drum", grid, 3, list)).toMatch(/not all on the grid/);
    expect(wordProblem("xyb", grid, 3, list)).toMatch(/not on the island's list/);
  });

  it("knows Australian spellings, and no proper nouns", () => {
    for (const w of ["colour", "organise", "harbour"]) expect(list.has(w), w).toBe(true);
    expect([...list].every((w) => w === "" || /^[a-z]+$/.test(w))).toBe(true);
    expect(list.has("sydney")).toBe(false);
  });
});

describe("Steady Hands", () => {
  /** Somebody who leans against the marker, a little late, like a hand does. */
  function play(seed: string, skill: number, lateMs = 150): number {
    const push = drift(seed);
    const seen = [MARKER_AT_REST];
    const FRAME = 16;
    for (let t = 0; t < 600_000; t += FRAME) {
      const then = seen[Math.max(0, seen.length - 1 - Math.round(lateMs / FRAME))];
      const lean = (at: number, going: number) => Math.max(-1, Math.min(1, -skill * (at + going * 0.6)));
      const tilt = { x: lean(then.x, then.vx), y: lean(then.y, then.vy) };
      const next = stepMarker(seen[seen.length - 1], tilt, push(t), FRAME);
      if (!insideRing(next)) return t;
      seen.push(next);
    }
    return Infinity;
  }

  it("pushes everybody in a season the same way", () => {
    expect(drift("a")(4_000)).toEqual(drift("a")(4_000));
    expect(drift("a")(4_000)).not.toEqual(drift("b")(4_000));
  });

  it("tips at once for a phone left on a table, and lasts for somebody who tries", () => {
    for (const seed of SEEDS) {
      const idle = play(seed, 0);
      const steady = play(seed, 1.5);
      expect(idle, seed).toBeLessThan(8_000);
      expect(steady, seed).toBeGreaterThan(idle * 4);
    }
  });

  it("ends for everybody, well inside the time the challenge says it takes", () => {
    const longest = SEEDS.map((seed) => play(seed, 3, 60));
    expect(Math.max(...longest)).toBeLessThan(4 * 60_000);
    expect(Math.min(...longest)).toBeGreaterThan(15_000);
  });

  it("does not throw the marker when a phone stalls for a moment", () => {
    const a = stepMarker(MARKER_AT_REST, { x: 1, y: 0 }, { x: 0, y: 0 }, 5_000);
    expect(insideRing(a)).toBe(true);
  });

  it("reads level as nought, and stops counting past a steep tilt", () => {
    expect(tiltFrom(0, 0)).toEqual({ x: 0, y: 0 });
    expect(tiltFrom(80, -80)).toEqual({ x: 1, y: -1 });
  });
});
