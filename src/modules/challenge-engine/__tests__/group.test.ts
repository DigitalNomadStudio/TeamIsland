import { describe, expect, it } from "vitest";
import { codeBroken, codeHints, codedLine, pretendScores, seededOrder, steadyDrift, steadyRing } from "../generate";
import { getChallenge } from "../catalogue";
import { captionProblem, captionScores, targetCounts, targeted } from "../group";

const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

describe("Break the Code", () => {
  it("is the same line for a whole season", () => {
    expect(codedLine("a")).toEqual(codedLine("a"));
  });

  it("always hides the sentence, and moving every letter back finds it", () => {
    for (const seed of SEEDS) {
      const line = codedLine(seed);
      expect(line.coded).not.toBe(line.plain.toUpperCase());
      const back = line.coded.replace(/[A-Z]/g, (c) =>
        String.fromCharCode(65 + ((c.charCodeAt(0) - 65 - line.shift + 26) % 26)),
      );
      expect(codeBroken(line, back)).toBe(true);
    }
  });

  it("doesn't mind capitals, spaces or full stops, and does mind a wrong word", () => {
    const line = { plain: "Trust nobody at council", coded: "", shift: 3 };
    expect(codeBroken(line, "  trust NOBODY at  council. ")).toBe(true);
    expect(codeBroken(line, "trust somebody at council")).toBe(false);
    expect(codeBroken(line, "")).toBe(false);
  });

  it("gives hints that are true, that each add something, and that get all the way there", () => {
    for (const seed of SEEDS) {
      const line = codedLine(seed);
      const hints = codeHints(line);
      const known = new Set<string>();
      for (const hint of hints) {
        expect(hint.key || hint.letters.some((l) => !known.has(l)), `${seed}: ${hint.say}`).toBe(true);
        hint.letters.forEach((l) => known.add(l));
      }
      expect([...line.coded.replace(/ /g, "")].every((l) => known.has(l)), seed).toBe(true);
      expect(hints.filter((h) => h.key)).toHaveLength(1);
    }
  });

  it("says what a letter or a word really is", () => {
    const hints = codeHints({ plain: "Hide the map", coded: "JKFG VJG OCR", shift: 2 });
    expect(hints.map((h) => h.say)).toEqual([
      "Every G is really E.",
      "Every J is really H.",
      "VJG is THE.",
      "Every letter has moved the same way. Count 2 back to get the real one.",
      "OCR is MAP.",
      "JKFG is HIDE.",
    ]);
  });
});

describe("Steady Hands", () => {
  it("starts still and then wanders out of the ring by itself, so a table can't win", () => {
    for (const seed of SEEDS) {
      expect(Math.hypot(steadyDrift(seed, 0).x, steadyDrift(seed, 0).y)).toBe(0);
      const fell = Array.from({ length: 900 }, (_, i) => i * 100).find(
        (ms) => Math.hypot(steadyDrift(seed, ms).x, steadyDrift(seed, ms).y) > steadyRing(ms),
      );
      expect(fell, seed).toBeDefined();
      expect(fell as number, seed).toBeGreaterThan(12_000);
      expect(fell as number, seed).toBeLessThan(40_000);
    }
  });

  it("closes the ring in and then leaves it there", () => {
    expect(steadyRing(0)).toBe(16);
    expect(steadyRing(45_000)).toBeLessThan(steadyRing(10_000));
    expect(steadyRing(500_000)).toBe(6);
  });
});

describe("Best Caption", () => {
  it("gives three, two and one", () => {
    expect(captionScores(["a", "b", "c", "d"], { a: ["b", "c", "d"], b: ["c", "a", "d"] })).toEqual({ a: 2, b: 3, c: 5, d: 2 });
  });

  it("counts nothing for your own, for the same one twice, or past the third", () => {
    expect(captionScores(["a", "b"], { a: ["a", "b", "b"] })).toEqual({ a: 0, b: 3 });
    expect(captionScores(["a", "b", "c", "d", "e"], { a: ["b", "c", "d", "e"] }).e).toBe(0);
  });

  it("holds a caption to its twist", () => {
    expect(captionProblem("  ", undefined, [])).toBe("Write something first.");
    expect(captionProblem("one two three four five six", "A71-t1", [])).toBeNull();
    expect(captionProblem("one two three four five six seven", "A71-t1", [])).toContain("That is 7");
    expect(captionProblem("That is Mia's breakfast", "A71-t2", ["Mia"])).toContain("Mia");
    expect(captionProblem("Mamma mia", undefined, ["Mia"])).toBeNull();
  });
});

describe("Who's the Target", () => {
  it("counts who was picked, and not a pick for yourself or for nobody in the game", () => {
    expect(targetCounts(["a", "b", "c"], { a: "b", b: "b", c: "zed", d: "c" })).toEqual({ a: 0, b: 1, c: 1 });
  });

  it("puts the target on whoever was picked most", () => {
    expect(targeted({ a: 1, b: 3, c: 0 })).toEqual(["b"]);
  });

  it("puts it on both of them when it's a tie, and on nobody when nobody picked", () => {
    expect(targeted({ a: 2, b: 2, c: 1 })).toEqual(["a", "b"]);
    expect(targeted({ a: 0, b: 0 })).toEqual([]);
  });

  it("is never dealt as an immunity or a quick-fire, because nobody wins it", () => {
    expect(getChallenge("A59")?.kinds).toEqual([]);
  });
});

describe("pretend players", () => {
  it("score between the two ends, the same every time", () => {
    for (const seed of SEEDS) {
      const scores = pretendScores(seed, ["a", "b", "c"], 2, 8);
      expect(scores).toEqual(pretendScores(seed, ["a", "b", "c"], 2, 8));
      for (const n of Object.values(scores)) expect(n >= 2 && n <= 8).toBe(true);
    }
  });

  it("are shuffled without losing anybody", () => {
    expect([...seededOrder(["a", "b", "c", "d"], "x")].sort()).toEqual(["a", "b", "c", "d"]);
  });
});
