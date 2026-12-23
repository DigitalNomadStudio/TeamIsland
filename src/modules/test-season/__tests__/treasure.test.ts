import { describe, expect, it } from "vitest";
import { digSquare, directions, treasureMap, type Dig } from "@/modules/challenge-engine";
import { computerDig, computerWords } from "..";

const map = treasureMap("island", 21);
const computers = ["computer-1", "computer-2", "computer-3", "computer-4"];
const players = [...computers, "me"];
const ask = (over: Partial<Parameters<typeof computerDig>[0]> = {}) =>
  computerDig({ map, digs: [], ready: players, players, hurry: false, seed: "s", ...over });
const dug = (by: string, square: number, before: Dig[] = [], told = false): Dig[] => [...before, { ...digSquare(map, before, by, square, "2027-01-08T09:00:00.000Z")!, told }];

describe("how the computer players dig", () => {
  it("starts it off, and never digs a hole twice", () => {
    let digs: Dig[] = [];
    for (let n = 0; n < 20; n++) {
      const go = ask({ digs, hurry: true })!;
      digs = dug(go.who, go.square, digs);
    }
    expect(new Set(digs.map((d) => d.square)).size).toBe(20);
    expect(digs.every((d) => d.by.startsWith("computer-"))).toBe(true);
  });

  it("leaves half of them for after a person has dug", () => {
    const digs = dug("computer-1", 0);
    expect(ask({ digs, ready: ["computer-2", "computer-3", "me"] })).toBeNull();
    expect(ask({ digs, ready: ["computer-2", "computer-3"] })).not.toBeNull();
    expect(ask({ digs, ready: ["computer-2", "computer-3", "me"], hurry: true })).not.toBeNull();
  });

  it("waits to be told the way, then goes exactly where a person says", () => {
    const start = map.bags[0];
    const digs = dug("me", start);
    expect(ask({ digs, ready: computers })).toBeNull();
    const right = directions(map, start, digs[0].next!);
    expect(ask({ digs: dug("me", start, [], true), ready: computers, words: `it's ${right}` })!.square).toBe(digs[0].next);
  });

  it("goes somewhere when the words make no sense", () => {
    const go = ask({ digs: dug("me", 0, [], true), ready: computers, words: "over by the big tree" })!;
    expect(go.square).not.toBe(0);
  });

  it("does nothing when no computer has a dig", () => {
    expect(ask({ ready: ["me"] })).toBeNull();
  });

  it("tells the tribe what it got and the way to the next one", () => {
    const [hole] = dug("computer-1", map.bags[0]);
    expect(computerWords(map, hole)).toBe(`Got one! 💰 Next one's ${directions(map, hole.square, hole.next!)}.`);
  });
});
