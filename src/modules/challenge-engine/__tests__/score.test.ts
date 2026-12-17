import { describe, expect, it } from "vitest";
import {
  normaliseApplies,
  rankEntries,
  ranksLowestFirst,
  scoreEntry,
  settleChallenge,
  type RankOptions,
} from "../score";
import type { ScoringMode } from "../types";
import { aChallenge, anEntry, anInstance } from "./fixtures";

const order = (standings: { playerId: string }[]) => standings.map((s) => s.playerId);

describe("which way a mode ranks", () => {
  it("puts the lowest first for a time, a distance and a bracket position", () => {
    expect(ranksLowestFirst("fastest")).toBe(true);
    expect(ranksLowestFirst("closest")).toBe(true);
    expect(ranksLowestFirst("fewest")).toBe(true);
    expect(ranksLowestFirst("headToHead")).toBe(true);
  });

  it("puts the highest first for everything else", () => {
    const highest: ScoringMode[] = [
      "highest",
      "longest",
      "mostCorrect",
      "checklist",
      "progress",
      "survival",
      "peerVote",
      "judged",
    ];
    for (const mode of highest) expect(ranksLowestFirst(mode), mode).toBe(false);
  });
});

describe("rankEntries", () => {
  const opts = (overrides: Partial<RankOptions> = {}): RankOptions => ({
    mode: "highest",
    tiePolicy: "break",
    ...overrides,
  });

  it("puts the best first on a highest-wins mode", () => {
    const ladder = rankEntries([anEntry("ana", 4), anEntry("bo", 9), anEntry("cas", 6)], opts());
    expect(order(ladder.standings)).toEqual(["bo", "cas", "ana"]);
    expect(ladder.standings.map((s) => s.rank)).toEqual([1, 2, 3]);
  });

  it("puts the quickest first on a timed mode, which a bare score gets backwards", () => {
    const ladder = rankEntries(
      [anEntry("ana", 9000), anEntry("bo", 4000), anEntry("cas", 6000)],
      opts({ mode: "fastest" }),
    );
    expect(order(ladder.standings)).toEqual(["bo", "cas", "ana"]);
  });

  it("puts the closest to the target first", () => {
    const ladder = rankEntries(
      [anEntry("ana", 30), anEntry("bo", 2), anEntry("cas", 11)],
      opts({ mode: "closest" }),
    );
    expect(order(ladder.standings)).toEqual(["bo", "cas", "ana"]);
  });

  it("uses the mode's own secondary before anything else", () => {
    // Same number right, but Bo took less time.
    const ladder = rankEntries(
      [
        anEntry("ana", 8, { secondary: 90_000 }),
        anEntry("bo", 8, { secondary: 40_000 }),
      ],
      opts({ mode: "mostCorrect" }),
    );
    expect(order(ladder.standings)).toEqual(["bo", "ana"]);
    expect(ladder.tieBreaks).toEqual([]);
  });

  it("ranks more of the checklist found above less of it", () => {
    const ladder = rankEntries(
      [anEntry("ana", 3, { secondary: 2 }), anEntry("bo", 5, { secondary: 4 })],
      opts({ mode: "checklist" }),
    );
    expect(order(ladder.standings)).toEqual(["bo", "ana"]);
  });

  it("puts everybody who never submitted in a block at the bottom", () => {
    const ladder = rankEntries(
      [anEntry("ana", 4)],
      opts({ eligiblePlayerIds: ["ana", "bo", "cas"] }),
    );
    expect(order(ladder.standings)).toEqual(["ana", "bo", "cas"]);
    expect(ladder.standings.map((s) => s.state)).toEqual([
      "scored",
      "did-not-submit",
      "did-not-submit",
    ]);
    expect(ladder.standings[1].rank).toBe(2);
    expect(ladder.standings[2].rank).toBe(2);
  });

  it("keeps a player who tried and did badly above one who did not try", () => {
    const ladder = rankEntries(
      [anEntry("tried", -50)],
      opts({ eligiblePlayerIds: ["tried", "absent"] }),
    );
    expect(order(ladder.standings)).toEqual(["tried", "absent"]);
    expect(ladder.standings[0].value).toBe(-50);
    expect(ladder.standings[1].value).toBeNull();
  });

  it("sits a struck entry with the non-results, not with the scores", () => {
    const ladder = rankEntries(
      [anEntry("ana", 4), anEntry("cheat", 99, { status: "struck" })],
      opts(),
    );
    expect(order(ladder.standings)).toEqual(["ana", "cheat"]);
    expect(ladder.standings[1].state).toBe("voided");
    expect(ladder.standings[1].value).toBeNull();
  });
});

describe("a dead heat", () => {
  it("can be left standing where the challenge says so", () => {
    const ladder = rankEntries([anEntry("ana", 9), anEntry("bo", 9), anEntry("cas", 4)], {
      mode: "highest",
      tiePolicy: "share",
    });
    expect(ladder.standings.map((s) => s.rank)).toEqual([1, 1, 3]);
    expect(ladder.tieBreaks).toEqual([]);
  });

  it("is separated by whoever did it when it dropped", () => {
    const ladder = rankEntries(
      [
        anEntry("late", 9, { submittedAt: "2027-02-07T18:00:00.000Z" }),
        anEntry("early", 9, { submittedAt: "2027-02-05T10:00:00.000Z" }),
      ],
      { mode: "highest", tiePolicy: "break" },
    );
    expect(order(ladder.standings)).toEqual(["early", "late"]);
    expect(ladder.tieBreaks).toEqual([
      { playerIds: ["late", "early"], brokenBy: "earlier-submission" },
    ]);
  });

  it("falls to the ladder when they submitted at the very same moment", () => {
    const ladder = rankEntries([anEntry("ana", 9), anEntry("bo", 9)], {
      mode: "highest",
      tiePolicy: "break",
      reputations: { ana: 3, bo: 40 },
    });
    expect(order(ladder.standings)).toEqual(["bo", "ana"]);
    expect(ladder.tieBreaks[0].brokenBy).toBe("reputation");
  });

  it("falls to a seeded draw when the ladder is level too, and says it was one", () => {
    const run = () =>
      rankEntries([anEntry("ana", 9), anEntry("bo", 9)], {
        mode: "highest",
        tiePolicy: "break",
        reputations: { ana: 7, bo: 7 },
        seed: "inst-1",
      });
    const first = run();
    expect(first.tieBreaks[0].brokenBy).toBe("draw");
    expect(first.standings.map((s) => s.rank)).toEqual([1, 2]);
    expect(order(run().standings)).toEqual(order(first.standings));
  });

  it("draws differently for a different instance, so one seed does not fix every week", () => {
    const draw = (seed: string) =>
      order(
        rankEntries([anEntry("ana", 9), anEntry("bo", 9), anEntry("cas", 9), anEntry("dev", 9)], {
          mode: "highest",
          tiePolicy: "break",
          seed,
        }).standings,
      );
    expect(draw("inst-1")).not.toEqual(draw("inst-9"));
  });

  it("never leaves two players sharing the top when the tie must break", () => {
    const ladder = rankEntries([anEntry("ana", 9), anEntry("bo", 9), anEntry("cas", 9)], {
      mode: "highest",
      tiePolicy: "break",
      seed: "inst-1",
    });
    expect(ladder.standings.filter((s) => s.rank === 1)).toHaveLength(1);
  });
});

describe("the fairness rule", () => {
  it("only ever modifies the two physical modes", () => {
    expect(normaliseApplies("longest", "personal-best")).toBe(true);
    expect(normaliseApplies("highest", "personal-best")).toBe(true);
    expect(normaliseApplies("fastest", "personal-best")).toBe(false);
    expect(normaliseApplies("longest", "raw")).toBe(false);
  });

  it("ranks the whole field raw the first time a family lands, since nobody has a mark", () => {
    const ladder = rankEntries([anEntry("big", 90), anEntry("small", 30)], {
      mode: "longest",
      normalise: "personal-best",
      tiePolicy: "break",
    });
    expect(order(ladder.standings)).toEqual(["big", "small"]);
    expect(ladder.newMarks).toEqual({ big: 90, small: 30 });
  });

  it("ranks on improvement once there are marks, so the bigger body stops winning", () => {
    const ladder = rankEntries([anEntry("big", 95), anEntry("small", 45)], {
      mode: "longest",
      normalise: "personal-best",
      marks: { big: 90, small: 30 },
      tiePolicy: "break",
    });
    // Big improved by a twentieth; small by half.
    expect(order(ladder.standings)).toEqual(["small", "big"]);
    expect(ladder.standings[0].value).toBeCloseTo(0.5);
  });

  it("treats a player with no mark as having matched their own baseline", () => {
    const ladder = rankEntries([anEntry("known", 99), anEntry("newcomer", 1000)], {
      mode: "longest",
      normalise: "personal-best",
      marks: { known: 90 },
      tiePolicy: "break",
    });
    expect(order(ladder.standings)).toEqual(["known", "newcomer"]);
    expect(ladder.standings[1].value).toBe(0);
    expect(ladder.newMarks.newcomer).toBe(1000);
  });

  it("only raises a mark, never lowers one", () => {
    const ladder = rankEntries([anEntry("ana", 40)], {
      mode: "longest",
      normalise: "personal-best",
      marks: { ana: 90 },
    });
    expect(ladder.newMarks.ana).toBeUndefined();
  });

  it("leaves the numbers alone on a raw challenge", () => {
    const ladder = rankEntries([anEntry("ana", 40)], { mode: "longest", normalise: "raw" });
    expect(ladder.standings[0].value).toBe(40);
    expect(ladder.newMarks).toEqual({});
  });
});

describe("scoreEntry", () => {
  it("records the score and the secondary", () => {
    const scored = scoreEntry(anEntry("ana", null), 12, 40_000);
    expect(scored.score).toBe(12);
    expect(scored.secondary).toBe(40_000);
    expect(scored.status).toBe("scored");
  });

  it("will not score a struck or missed entry back into life", () => {
    const struck = anEntry("ana", null, { status: "struck" });
    const missed = anEntry("ana", null, { status: "missed" });
    expect(scoreEntry(struck, 12)).toBe(struck);
    expect(scoreEntry(missed, 12)).toBe(missed);
  });
});

describe("settleChallenge", () => {
  const settle = (entries: ReturnType<typeof anEntry>[], over = {}, ch = {}) =>
    settleChallenge({
      instance: anInstance(over),
      challenge: aChallenge(ch),
      entries,
      settledAt: "2027-02-08T09:00:00.000Z",
    });

  it("hands immunity to the top of the ladder", () => {
    const result = settle([anEntry("ana", 4), anEntry("bo", 9)]);
    expect(result.immunePlayerIds).toEqual(["bo"]);
    expect(result.immunityUnawarded).toBeUndefined();
    expect(result.summary).toBe("One player cannot be voted out tonight.");
  });

  it("breaks a dead heat by default on an immunity challenge, because the torch count is fixed", () => {
    const result = settle([
      anEntry("ana", 9, { submittedAt: "2027-02-06T10:00:00.000Z" }),
      anEntry("bo", 9, { submittedAt: "2027-02-07T10:00:00.000Z" }),
    ]);
    expect(result.immunePlayerIds).toHaveLength(1);
    expect(result.tieBreaks?.[0].brokenBy).toBe("earlier-submission");
  });

  it("shares a dead heat where the challenge asks it to", () => {
    const result = settle([anEntry("ana", 9), anEntry("bo", 9)], {}, { tiePolicy: "share" });
    expect(result.immunePlayerIds).toEqual(["ana", "bo"]);
  });

  it("gives immunity to the best of a bad lot when somebody finished", () => {
    const result = settle([anEntry("ana", 1), anEntry("bo", 2, { partial: true })]);
    expect(result.immunePlayerIds).toEqual(["ana"]);
    expect(result.summary).toBe("One player cannot be voted out tonight.");
  });

  it("gives it to the best partial attempt when nobody finished", () => {
    const result = settle([
      anEntry("ana", 3, { partial: true }),
      anEntry("bo", 8, { partial: true }),
    ]);
    expect(result.immunePlayerIds).toEqual(["bo"]);
    expect(result.summary).toContain("best effort");
    expect(result.immunityUnawarded).toBeUndefined();
  });

  it("leaves it unawarded only when nothing came in at all", () => {
    const result = settle([]);
    expect(result.immunePlayerIds).toEqual([]);
    expect(result.immunityUnawarded).toBe(
      "Nothing came in. Immunity goes unawarded and everybody is in the vote.",
    );
  });

  it("leaves it unawarded when every entry was struck", () => {
    const result = settle([anEntry("ana", 9, { status: "struck" })]);
    expect(result.immunePlayerIds).toEqual([]);
    expect(result.immunityUnawarded).toContain("No entry survived");
  });

  it("never lets a player who did not submit win immunity, even if nobody else did", () => {
    const result = settle([], { eligiblePlayerIds: ["ana", "bo"] });
    expect(result.immunePlayerIds).toEqual([]);
    expect(result.standings.every((s) => s.state === "did-not-submit")).toBe(true);
  });

  it("awards nothing on a slot that carries no immunity", () => {
    const result = settle([anEntry("ana", 9)], { awardsImmunity: false });
    expect(result.immunePlayerIds).toEqual([]);
    expect(result.summary).toContain("reputation and clues");
  });

  it("awards nothing on the auction, which hands out items and never ranks", () => {
    const result = settle([anEntry("ana", 9)], {}, { scoring: "bid" });
    expect(result.immunePlayerIds).toEqual([]);
    expect(result.immunityUnawarded).toBeDefined();
  });

  it("ignores entries belonging to another instance", () => {
    const result = settle([anEntry("ana", 4), anEntry("bo", 99, { instanceId: "inst-9" })]);
    expect(result.immunePlayerIds).toEqual(["ana"]);
  });

  it("shows the whole field in the standings, non-submitters included", () => {
    const result = settle([anEntry("ana", 4)]);
    expect(result.standings).toHaveLength(4);
    expect(result.standings.filter((s) => s.state === "did-not-submit")).toHaveLength(3);
  });
});

describe("the checklist secondary", () => {
  /**
   * The catalogue's wording is "auto on the checklist, then first past the
   * post", and the photo surface sends elapsed time as the secondary. The
   * table had this one as higher-wins, so two players who both found
   * everything were separated in favour of whoever took longest — on an
   * immunity challenge. Found by playing it, not by reading it.
   */
  it("gives a level checklist to whoever got there first", () => {
    const quick = scoreEntry(anEntry("quick", 1), 3, 40_000);
    const slow = scoreEntry(anEntry("slow", 1), 3, 300_000);

    const ladder = rankEntries([slow, quick], {
      mode: "checklist",
      eligiblePlayerIds: ["quick", "slow"],
      seed: "s",
    });

    expect(ladder.standings[0].playerId).toBe("quick");
    expect(ladder.standings[1].playerId).toBe("slow");
    // Separated on the mode's own secondary, so the cascade never ran.
    expect(ladder.tieBreaks).toHaveLength(0);
  });
});
