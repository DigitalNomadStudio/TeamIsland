import { describe, expect, it } from "vitest";
import {
  entriesInside,
  everybodyIn,
  fenceFor,
  groundsFor,
  insideFence,
  isFenced,
  sameSide,
  type ChallengeInstance,
  type Entry,
} from "..";

const instance = {
  id: "i",
  kind: "quick-fire",
  scope: "per-tribe",
  eligiblePlayerIds: ["a1", "a2", "b1", "b2"],
  exilePlayerIds: ["x1"],
  tribeOf: { a1: "a", a2: "a", b1: "b", b2: "b" },
} as unknown as ChallengeInstance;
const entries = ["a1", "a2", "b1", "x1"].map((playerId) => ({ playerId, instanceId: "i" }) as Entry);

describe("the fence", () => {
  it("shows a player their own tribe and nobody else", () => {
    expect(insideFence(instance, "a1")).toEqual(["a1", "a2"]);
    expect(entriesInside(instance, entries, "b2").map((e) => e.playerId)).toEqual(["b1"]);
    expect(everybodyIn(fenceFor(instance, "a2"))).toEqual(["a1", "a2"]);
    expect(sameSide(instance, "a1", "b1")).toBe(false);
  });

  it("keeps Exile Island on a side of its own", () => {
    expect(everybodyIn(fenceFor(instance, "x1"))).toEqual(["x1"]);
    expect(insideFence(instance, "a1")).not.toContain("x1");
  });

  it("shows nothing to somebody on neither side", () => {
    expect(insideFence(instance, "organiser")).toEqual([]);
  });

  it("is not there when it is tribe against tribe, or after the merge", () => {
    const big = { ...instance, kind: "immunity" } as ChallengeInstance;
    const merged = { ...instance, scope: "whole-game", tribeOf: undefined } as ChallengeInstance;
    for (const i of [big, merged]) {
      expect(isFenced(i)).toBe(false);
      expect(insideFence(i, "a1")).toHaveLength(5);
      expect(entriesInside(i, entries, "a1")).toHaveLength(4);
    }
  });
});

describe("what can be disputed", () => {
  it("asks about the word in a word game and the photo in a photo one", () => {
    expect(groundsFor("word-grid")).toEqual(["word"]);
    expect(groundsFor("photo-brief")).toEqual(["colour", "question"]);
  });

  it("offers nothing where the app keeps the score itself", () => {
    expect(groundsFor("pairs")).toEqual([]);
    expect(groundsFor("reaction")).toEqual([]);
  });
});
