import { describe, expect, it } from "vitest";
import {
  awardImmunity,
  DEFAULT_IMMUNITY_TIE,
  DEFAULT_NO_COMPLETION,
  rankEntries,
  scoreEntry,
} from "../scoring";
import type { Challenge, Entry } from "../types";

const challenge = (overrides: Partial<Challenge> = {}): Challenge => ({
  id: "ch-1",
  seasonId: "season-1",
  packId: "club-ground",
  type: "skill",
  name: "Coin stack",
  brief: "Stack as many coins as you can in sixty seconds.",
  stakes: ["immunity"],
  opensAt: "2027-02-05T09:00:00.000Z",
  deadlineAt: "2027-02-08T08:00:00.000Z",
  perTribe: false,
  ...overrides,
});

/** A scored entry, which is all the ladder cares about. */
const entry = (
  playerId: string,
  score: number | null,
  overrides: Partial<Entry> = {},
): Entry => ({
  id: `entry-${playerId}`,
  seasonId: "season-1",
  challengeId: "ch-1",
  playerId,
  tribeId: "tribe-1",
  source: "in-app-camera",
  stamp: {
    seasonId: "season-1",
    challengeId: "ch-1",
    playerId,
    date: "2027-02-06",
    time: "14:30",
    takenAt: "2027-02-06T14:30:00.000Z",
  },
  status: score === null ? "submitted" : "scored",
  score,
  partial: false,
  submittedAt: "2027-02-06T14:31:00.000Z",
  ...overrides,
});

describe("scoreEntry", () => {
  it("records the score and marks it scored", () => {
    const scored = scoreEntry(entry("ana", null), 12);
    expect(scored.score).toBe(12);
    expect(scored.status).toBe("scored");
  });

  it("will not score a struck entry back into life", () => {
    const struck = entry("ana", null, { status: "struck" });
    expect(scoreEntry(struck, 12)).toBe(struck);
  });

  it("will not score an entry that never came in", () => {
    const missed = entry("ana", null, { status: "missed" });
    expect(scoreEntry(missed, 12)).toBe(missed);
  });
});

describe("rankEntries", () => {
  it("puts the best first", () => {
    const ladder = rankEntries([entry("ana", 4), entry("bo", 9), entry("cas", 6)]);
    expect(ladder.map((s) => s.entry.playerId)).toEqual(["bo", "cas", "ana"]);
    expect(ladder.map((s) => s.rank)).toEqual([1, 2, 3]);
  });

  it("shares a rank on a dead heat and carries on past it", () => {
    const ladder = rankEntries([entry("ana", 9), entry("bo", 9), entry("cas", 4)]);
    expect(ladder.map((s) => s.rank)).toEqual([1, 1, 3]);
  });

  it("leaves out anything not scored", () => {
    const ladder = rankEntries([
      entry("ana", 9),
      entry("bo", null),
      entry("cas", 7, { status: "struck" }),
      entry("dev", 5, { status: "disputed" }),
    ]);
    expect(ladder.map((s) => s.entry.playerId)).toEqual(["ana"]);
  });

  it("never wobbles between runs on an equal score", () => {
    const entries = [entry("cas", 9), entry("ana", 9), entry("bo", 9)];
    expect(rankEntries(entries).map((s) => s.entry.playerId)).toEqual(["ana", "bo", "cas"]);
    expect(rankEntries([...entries].reverse()).map((s) => s.entry.playerId)).toEqual([
      "ana",
      "bo",
      "cas",
    ]);
  });
});

describe("awardImmunity", () => {
  it("defaults to leaving it unawarded when nobody finishes, and to sharing a dead heat", () => {
    expect(DEFAULT_NO_COMPLETION).toBe("unawarded");
    expect(DEFAULT_IMMUNITY_TIE).toBe("share");
  });

  it("gives it to the top scorer after the merge", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 4), entry("bo", 9), entry("cas", 6)],
    });
    expect(result.immuneIds).toEqual(["bo"]);
    expect(result.unawarded).toBe(false);
    expect(result.summary).toBe("One player cannot be voted out tonight.");
  });

  it("gives it to the best in each tribe pre-merge, because both tribes vote", () => {
    const result = awardImmunity({
      challenge: challenge({ perTribe: true }),
      entries: [
        entry("ana", 4, { tribeId: "tribe-1" }),
        entry("bo", 9, { tribeId: "tribe-1" }),
        entry("cas", 6, { tribeId: "tribe-2" }),
        entry("dev", 2, { tribeId: "tribe-2" }),
      ],
      tribeIds: ["tribe-1", "tribe-2"],
    });
    expect(result.immuneIds).toEqual(["bo", "cas"]);
  });

  it("works out the tribes itself when it is not told them", () => {
    const result = awardImmunity({
      challenge: challenge({ perTribe: true }),
      entries: [
        entry("ana", 9, { tribeId: "tribe-1" }),
        entry("cas", 6, { tribeId: "tribe-2" }),
      ],
    });
    expect(result.immuneIds.sort()).toEqual(["ana", "cas"]);
  });

  it("shares immunity on a dead heat at the top", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 9), entry("bo", 9), entry("cas", 4)],
    });
    expect(result.immuneIds).toEqual(["ana", "bo"]);
  });

  it("gives it to nobody on a dead heat when the season says so", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 9), entry("bo", 9)],
      tie: "nobody",
    });
    expect(result.immuneIds).toEqual([]);
    expect(result.unawarded).toBe(true);
    expect(result.summary).toBe("The scores are level at the top, so nobody is safe.");
  });

  it("awards nothing on a challenge that does not carry immunity", () => {
    const result = awardImmunity({
      challenge: challenge({ stakes: ["reputation", "idol-clue"] }),
      entries: [entry("ana", 9)],
    });
    expect(result.immuneIds).toEqual([]);
    expect(result.unawarded).toBe(true);
    expect(result.summary).toContain("reputation and clues");
  });

  it("leaves immunity unawarded when everybody only got partway", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 9, { partial: true }), entry("bo", 4, { partial: true })],
    });
    expect(result.immuneIds).toEqual([]);
    expect(result.unawarded).toBe(true);
    expect(result.summary).toContain("Nobody finished it");
  });

  it("gives it to the best effort instead when the season says so", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 9, { partial: true }), entry("bo", 4, { partial: true })],
      noCompletion: "best-partial",
    });
    expect(result.immuneIds).toEqual(["ana"]);
    expect(result.unawarded).toBe(false);
    expect(result.summary).toContain("best effort");
  });

  it("prefers anybody who actually finished over a higher partial score", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 20, { partial: true }), entry("bo", 3)],
      noCompletion: "best-partial",
    });
    expect(result.immuneIds).toEqual(["bo"]);
  });

  it("says so plainly when nothing came in at all", () => {
    const result = awardImmunity({ challenge: challenge(), entries: [] });
    expect(result.immuneIds).toEqual([]);
    expect(result.summary).toBe(
      "Nothing came in. Immunity goes unawarded and everybody is in the vote.",
    );
  });

  it("ignores entries from another challenge", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 4), { ...entry("bo", 99), challengeId: "ch-9" }],
    });
    expect(result.immuneIds).toEqual(["ana"]);
  });

  it("never lets a struck entry win immunity", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 99, { status: "struck" }), entry("bo", 3)],
    });
    expect(result.immuneIds).toEqual(["bo"]);
  });

  it("shows the ladder behind the result", () => {
    const result = awardImmunity({
      challenge: challenge(),
      entries: [entry("ana", 4), entry("bo", 9)],
    });
    expect(result.standings.map((s) => s.entry.playerId)).toEqual(["bo", "ana"]);
  });
});
