import { describe, expect, it } from "vitest";
import { canAppeal, castWallVote, wallCall, wallOutcome, type WallVote } from "../wall";

const votes = (right: number, notRight: number): WallVote[] => [
  ...Array.from({ length: right }, (_, i) => ({ voterId: `r${i}`, right: true })),
  ...Array.from({ length: notRight }, (_, i) => ({ voterId: `n${i}`, right: false })),
];

describe("the photo wall", () => {
  it("turns a photo down only when most of the group says so", () => {
    expect(wallCall(votes(1, 3)).verdict).toBe("struck");
    expect(wallCall(votes(3, 2)).verdict).toBe("stands");
    expect(wallCall(votes(2, 2)).verdict).toBe("stands");
    expect(wallCall([]).verdict).toBe("stands");
  });

  it("never turns one down on a single person's say", () => {
    expect(wallCall(votes(0, 1)).verdict).toBe("stands");
    expect(wallCall(votes(0, 2)).verdict).toBe("struck");
  });

  it("gives everybody one vote, and none on their own photo", () => {
    let held = castWallVote([], { voterId: "ana", right: true }, "ben");
    held = castWallVote(held, { voterId: "ana", right: false }, "ben");
    held = castWallVote(held, { voterId: "ben", right: true }, "ben");
    expect(held).toEqual([{ voterId: "ana", right: false }]);
  });

  it("lets only the player it belongs to take it to the bunker, and only once turned down", () => {
    expect(canAppeal(votes(0, 2), "ben", "ben")).toBe(true);
    expect(canAppeal(votes(0, 2), "ben", "ana")).toBe(false);
    expect(canAppeal(votes(2, 0), "ben", "ben")).toBe(false);
  });

  it("lets the bunker have the last word", () => {
    expect(wallOutcome(votes(0, 3))).toBe("struck");
    expect(wallOutcome(votes(0, 3), "stands")).toBe("stands");
    expect(wallOutcome(votes(0, 3), "struck")).toBe("struck");
  });
});
