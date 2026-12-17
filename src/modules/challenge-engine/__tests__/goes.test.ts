import { describe, expect, it } from "vitest";
import { bestGo, getChallenge, goSeed, goesFor, lightSequence, type Challenge } from "../index";

describe("having three goes", () => {
  it("deals three at the quick ones and one at a challenge that says one", () => {
    expect(goesFor(getChallenge("A01") as Challenge)).toBe(3);
    expect(goesFor(getChallenge("A63") as Challenge)).toBe(3);
    expect(goesFor(getChallenge("A86") as Challenge)).toBe(3);
    expect(goesFor(getChallenge("A42") as Challenge)).toBe(3);
    expect(goesFor(getChallenge("A84") as Challenge)).toBe(1);
  });

  it("takes the best go and never adds them up", () => {
    const goes = [{ score: 2 }, { score: 5 }, { score: 3 }];
    expect(bestGo("progress", goes)).toBe(1);
    expect(bestGo("highest", [{ score: 40 }, { score: 71 }, { score: 66 }])).toBe(1);
    expect(goes[bestGo("progress", goes)].score).toBe(5);
  });

  it("splits level goes on the quicker one, then on the earlier one", () => {
    expect(bestGo("progress", [{ score: 4, secondary: 30_000 }, { score: 4, secondary: 21_000 }])).toBe(1);
    expect(bestGo("progress", [{ score: 4, secondary: 21_000 }, { score: 4, secondary: 21_000 }])).toBe(0);
  });

  it("knows the lowest is best when it's a time, and that finishing comes first", () => {
    expect(bestGo("fastest", [{ score: 9_000 }, { score: 7_000 }, { score: 8_000 }])).toBe(1);
    expect(bestGo("fastest", [{ score: 1_000, partial: true }, { score: 9_000 }])).toBe(1);
  });

  it("has nothing to pick before anybody has had a go", () => {
    expect(bestGo("progress", [])).toBe(-1);
  });

  it("deals different lights each go, and the same ones to everybody", () => {
    const deal = (go: number) => lightSequence(goSeed("s1", go));
    expect(deal(0)).toEqual(lightSequence("s1"));
    expect(deal(1)).not.toEqual(deal(0));
    expect(deal(2)).not.toEqual(deal(1));
    expect(deal(1)).toEqual(deal(1));
  });
});
