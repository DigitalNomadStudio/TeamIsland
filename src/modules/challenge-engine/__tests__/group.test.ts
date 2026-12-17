import { describe, expect, it } from "vitest";
import { codeBroken, codedLine, pretendScores, seededOrder, steadyDrift, steadyRing } from "../generate";
import {
  PLATES,
  SHOTS,
  captionProblem,
  captionScores,
  mostAtOne,
  peerQuestions,
  platesLeft,
  type PeerFact,
} from "../group";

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
});

describe("Steady Hands", () => {
  it("starts still and then wanders out of the ring by itself, so a table can't win", () => {
    for (const seed of SEEDS) {
      expect(Math.hypot(steadyDrift(seed, 0).x, steadyDrift(seed, 0).y)).toBe(0);
      const fell = Array.from({ length: 900 }, (_, i) => i * 100).find(
        (ms) => Math.hypot(steadyDrift(seed, ms).x, steadyDrift(seed, ms).y) > steadyRing(ms),
      );
      expect(fell, seed).toBeDefined();
      expect(fell as number, seed).toBeGreaterThan(5_000);
      expect(fell as number, seed).toBeLessThan(20_000);
    }
  });

  it("closes the ring in and then leaves it there", () => {
    expect(steadyRing(0)).toBe(12);
    expect(steadyRing(45_000)).toBeLessThan(steadyRing(10_000));
    expect(steadyRing(500_000)).toBe(5);
  });
});

describe("Who Said What", () => {
  const facts: PeerFact[] = ["a", "b", "c", "d", "e"].flatMap((id) => [
    { playerId: id, said: `${id} one`, asks: `Who is ${id} one?` },
    { playerId: id, said: `${id} two`, asks: `Who is ${id} two?` },
  ]);

  it("offers four different people, with the right one among them", () => {
    for (const seed of SEEDS) {
      const asked = peerQuestions(seed, facts);
      expect(asked).toHaveLength(8);
      expect(new Set(asked.map((q) => q.asks)).size).toBe(8);
      for (const q of asked) {
        expect(new Set(q.optionIds).size).toBe(4);
        expect(q.optionIds).toContain(q.answerId);
        expect(facts.find((f) => f.asks === q.asks)?.playerId).toBe(q.answerId);
      }
    }
  });

  it("doesn't always put the right one in the same place", () => {
    const places = SEEDS.flatMap((s) => peerQuestions(s, facts).map((q) => q.optionIds.indexOf(q.answerId)));
    expect(new Set(places).size).toBe(4);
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

describe("Secret Allocation", () => {
  it("breaks a plate a shot, and stops at none", () => {
    const left = platesLeft(["a", "b", "c"], { a: ["b", "b", "c"], c: ["b", "b", "b"] });
    expect(left).toEqual({ a: PLATES, b: 0, c: PLATES - 1 });
  });

  it("ignores a shot at yourself or at nobody in the game", () => {
    expect(platesLeft(["a", "b"], { a: ["a", "zed", "b"] })).toEqual({ a: PLATES, b: PLATES - 1 });
  });

  it("limits what can go on one player when the twist says so", () => {
    expect([mostAtOne(), mostAtOne("A59-t1"), mostAtOne("A59-t2")]).toEqual([SHOTS, SHOTS - 1, 1]);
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
