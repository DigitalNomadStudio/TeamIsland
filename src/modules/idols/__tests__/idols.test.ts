import { describe, expect, it } from "vitest";
import { IDOL_PUZZLE_MS, chanceStage, idolsHeld, openPuzzle, takeGuess } from "..";

const START = Date.parse("2027-02-09T10:00:00.000Z");
const chance = openPuzzle({ period: 1, playerId: "pip", seed: "s", nowMs: START });

describe("the secret puzzle", () => {
  it("gives an idol for the right answer in time", () => {
    const got = takeGuess(chance, true, START + 60_000);
    expect(got.result).toBe("found");
    expect(idolsHeld([got], "pip")).toHaveLength(1);
    expect(idolsHeld([got], "mia")).toHaveLength(0);
  });

  it("lets a wrong guess be followed by a right one", () => {
    const wrong = takeGuess(chance, false, START + 60_000);
    expect(chanceStage(wrong, START + 60_000)).toBe("playing");
    expect(takeGuess(wrong, true, START + 90_000).result).toBe("found");
  });

  it("gives nothing once the time is up, even for the right answer", () => {
    const late = START + IDOL_PUZZLE_MS + 60_000;
    expect(chanceStage(chance, late)).toBe("missed");
    expect(takeGuess(chance, true, late).result).toBe("missed");
    expect(takeGuess(takeGuess(chance, true, late), true, START).result).toBe("missed");
  });

  it("is worth one council", () => {
    const got = takeGuess(chance, true, START);
    expect(idolsHeld([{ ...got, playedAt: "p2" }], "pip")).toHaveLength(0);
  });
});
