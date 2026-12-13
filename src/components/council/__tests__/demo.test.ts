import { describe, expect, it } from "vitest";
import { ballotsForRound, castBallot, openRevote, settleCouncil } from "@/modules/voting";
import { COUNCIL_AT, IMMUNE, ME, PLAYERS, castOtherBallots, openDemoCouncil } from "../demo";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

/** The player votes for the first name they are allowed to, as a thumb would. */
function withMyVote(seed: number) {
  const council = openDemoCouncil();
  const target = PLAYERS.find((p) => p.id !== ME && !IMMUNE.includes(p.id))!.id;
  return castOtherBallots(castBallot(council, ME, target, COUNCIL_AT).council, seed);
}

describe("the demo council's other phones", () => {
  it("has every player vote once, and never for the immune or themselves", () => {
    for (const seed of SEEDS) {
      const ballots = ballotsForRound(withMyVote(seed));
      expect(ballots).toHaveLength(PLAYERS.length);
      for (const b of ballots) {
        expect(IMMUNE).not.toContain(b.candidateId);
        expect(b.candidateId).not.toBe(b.voterId);
      }
    }
  });

  it("is the same council every time for the same seed", () => {
    expect(ballotsForRound(withMyVote(42))).toEqual(ballotsForRound(withMyVote(42)));
  });

  it("sometimes lands level, so the revote can be seen", () => {
    const outcomes = SEEDS.map((seed) => settleCouncil(withMyVote(seed)));
    expect(outcomes.some((o) => o.needsRevote)).toBe(true);
    expect(outcomes.some((o) => !o.needsRevote)).toBe(true);
  });

  it("keeps the tied out of the revote and only names the tied", () => {
    for (const seed of SEEDS) {
      const first = withMyVote(seed);
      const outcome = settleCouncil(first);
      if (!outcome.needsRevote) continue;
      const revote = castOtherBallots(openRevote(first, outcome), seed);
      for (const b of ballotsForRound(revote)) {
        expect(outcome.tiedIds).toContain(b.candidateId);
        expect(outcome.tiedIds).not.toContain(b.voterId);
      }
    }
  });
});
