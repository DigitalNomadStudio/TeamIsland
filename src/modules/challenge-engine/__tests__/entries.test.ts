import { describe, expect, it } from "vitest";
import {
  checkEntry,
  isOpen,
  isPastDeadline,
  minutesLeft,
  missedBy,
  stampEntry,
  strikeEntry,
  submitEntry,
  TWISTS,
  twistFor,
} from "../entries";
import type { SubmitArgs } from "../entries";
import type { Challenge, Entry } from "../types";

const OPENS = "2027-02-05T09:00:00.000Z";
const DEADLINE = "2027-02-08T08:00:00.000Z";

const challenge = (overrides: Partial<Challenge> = {}): Challenge => ({
  id: "ch-1",
  seasonId: "season-1",
  packId: "club-ground",
  type: "skill",
  name: "Coin stack",
  brief: "Stack as many coins as you can in sixty seconds.",
  stakes: ["immunity"],
  opensAt: OPENS,
  deadlineAt: DEADLINE,
  perTribe: true,
  ...overrides,
});

const args = (overrides: Partial<SubmitArgs> = {}): SubmitArgs => {
  const ch = overrides.challenge ?? challenge();
  const playerId = overrides.playerId ?? "ana";
  return {
    id: "entry-1",
    challenge: ch,
    playerId,
    tribeId: "tribe-1",
    source: "in-app-camera",
    stamp: stampEntry({
      seasonId: ch.seasonId,
      challengeId: ch.id,
      playerId,
      takenAt: "2027-02-06T14:30:00.000Z",
    }),
    submittedAt: "2027-02-06T14:31:00.000Z",
    ...overrides,
  };
};

describe("twistFor", () => {
  it("gives the whole season the same twist for a challenge", () => {
    expect(twistFor("ch-1")).toBe(twistFor("ch-1"));
  });

  it("gives different challenges different twists", () => {
    const drawn = new Set(["ch-1", "ch-2", "ch-3", "ch-4", "ch-5"].map((id) => twistFor(id)));
    expect(drawn.size).toBeGreaterThan(1);
  });

  it("only ever draws a twist we wrote", () => {
    for (let i = 0; i < 50; i++) expect(TWISTS).toContain(twistFor(`ch-${i}`));
  });

  it("assumes no sport, no body and no place", () => {
    const words = /squad|grade|ground|fitness|run|lift|push-?up|kick|goal/i;
    for (const twist of TWISTS) expect(twist, twist).not.toMatch(words);
  });
});

describe("the window", () => {
  it("is open between opening and the deadline", () => {
    expect(isOpen(challenge(), "2027-02-06T10:00:00.000Z")).toBe(true);
    expect(isOpen(challenge(), "2027-02-04T10:00:00.000Z")).toBe(false);
    expect(isOpen(challenge(), "2027-02-09T10:00:00.000Z")).toBe(false);
  });

  it("counts the deadline itself as still open", () => {
    expect(isOpen(challenge(), DEADLINE)).toBe(true);
    expect(isPastDeadline(challenge(), DEADLINE)).toBe(false);
  });

  it("counts down in whole minutes and goes negative after", () => {
    expect(minutesLeft(challenge(), "2027-02-08T07:00:00.000Z")).toBe(60);
    expect(minutesLeft(challenge(), "2027-02-08T09:00:00.000Z")).toBe(-60);
  });
});

describe("stampEntry", () => {
  it("stamps everything the proof rules ask for", () => {
    const stamp = stampEntry({
      seasonId: "season-1",
      challengeId: "ch-1",
      playerId: "ana",
      takenAt: "2027-02-06T14:30:00.000Z",
      gps: { lat: -32.9, lng: 151.7 },
      twist: "Include something blue",
    });
    expect(stamp).toEqual({
      seasonId: "season-1",
      challengeId: "ch-1",
      playerId: "ana",
      date: "2027-02-06",
      time: "14:30",
      takenAt: "2027-02-06T14:30:00.000Z",
      gps: { lat: -32.9, lng: 151.7 },
      twist: "Include something blue",
    });
  });

  it("takes the phone's own local date and time when it is given them", () => {
    const stamp = stampEntry({
      seasonId: "season-1",
      challengeId: "ch-1",
      playerId: "ana",
      takenAt: "2027-02-06T14:30:00.000Z",
      localDate: "2027-02-07",
      localTime: "01:30",
    });
    expect(stamp.date).toBe("2027-02-07");
    expect(stamp.time).toBe("01:30");
    expect(stamp.takenAt).toBe("2027-02-06T14:30:00.000Z");
  });
});

describe("checkEntry", () => {
  it("accepts a clean entry", () => {
    expect(checkEntry(args())).toEqual({ ok: true });
  });

  it("refuses anything from the gallery", () => {
    expect(checkEntry(args({ source: "gallery" })).reason).toBe("not-in-app-camera");
    expect(checkEntry(args({ source: "unknown" })).reason).toBe("not-in-app-camera");
  });

  it("refuses an entry taken after the deadline", () => {
    const ch = challenge();
    const late = args({
      stamp: stampEntry({
        seasonId: ch.seasonId,
        challengeId: ch.id,
        playerId: "ana",
        takenAt: "2027-02-08T08:00:01.000Z",
      }),
    });
    expect(checkEntry(late).reason).toBe("past-deadline");
  });

  it("still counts an entry taken in time that uploaded late, because signal is not cheating", () => {
    const ch = challenge();
    const slow = args({
      stamp: stampEntry({
        seasonId: ch.seasonId,
        challengeId: ch.id,
        playerId: "ana",
        takenAt: "2027-02-08T07:59:00.000Z",
      }),
      submittedAt: "2027-02-08T09:30:00.000Z",
    });
    expect(checkEntry(slow)).toEqual({ ok: true });
  });

  it("refuses an entry taken before it opened", () => {
    const ch = challenge();
    const early = args({
      stamp: stampEntry({
        seasonId: ch.seasonId,
        challengeId: ch.id,
        playerId: "ana",
        takenAt: "2027-02-01T10:00:00.000Z",
      }),
    });
    expect(checkEntry(early).reason).toBe("not-yet-open");
  });

  it("refuses a stamp from another challenge or another player", () => {
    const ch = challenge();
    const wrongChallenge = args({
      stamp: stampEntry({ seasonId: ch.seasonId, challengeId: "ch-9", playerId: "ana", takenAt: "2027-02-06T14:30:00.000Z" }),
    });
    const wrongPlayer = args({
      stamp: stampEntry({ seasonId: ch.seasonId, challengeId: ch.id, playerId: "bo", takenAt: "2027-02-06T14:30:00.000Z" }),
    });
    expect(checkEntry(wrongChallenge).reason).toBe("wrong-challenge");
    expect(checkEntry(wrongPlayer).reason).toBe("wrong-player");
  });

  it("refuses an entry that says outright it did not meet the twist", () => {
    const ch = challenge({ twist: "Include something blue" });
    expect(checkEntry(args({ challenge: ch, twistMet: false })).reason).toBe("twist-not-met");
  });

  it("lets an unchecked twist through, because the bunker is what checks it properly", () => {
    const ch = challenge({ twist: "Include something blue" });
    expect(checkEntry(args({ challenge: ch }))).toEqual({ ok: true });
  });

  it("carries a message a player can read", () => {
    expect(checkEntry(args({ source: "gallery" })).message).toContain("taken in the app");
  });
});

describe("submitEntry", () => {
  it("builds a submitted entry with nothing scored yet", () => {
    const { entry, check } = submitEntry(args());
    expect(check.ok).toBe(true);
    expect(entry?.status).toBe("submitted");
    expect(entry?.score).toBeNull();
    expect(entry?.partial).toBe(false);
    expect(entry?.seasonId).toBe("season-1");
  });

  it("gives nothing back when the entry is refused", () => {
    const { entry, check } = submitEntry(args({ source: "gallery" }));
    expect(entry).toBeUndefined();
    expect(check.ok).toBe(false);
  });

  it("carries a partial attempt through, because it may still be the best effort", () => {
    expect(submitEntry(args({ partial: true })).entry?.partial).toBe(true);
  });
});

describe("missedBy", () => {
  it("names whoever got nothing in", () => {
    const got = submitEntry(args()).entry as Entry;
    expect(missedBy(challenge(), ["ana", "bo", "cas"], [got])).toEqual(["bo", "cas"]);
  });

  it("ignores entries from another challenge", () => {
    const other = { ...(submitEntry(args()).entry as Entry), challengeId: "ch-9" };
    expect(missedBy(challenge(), ["ana"], [other])).toEqual(["ana"]);
  });
});

describe("strikeEntry", () => {
  it("strikes it and takes the score with it", () => {
    const entry = { ...(submitEntry(args()).entry as Entry), score: 9, status: "scored" as const };
    expect(strikeEntry(entry)).toMatchObject({ status: "struck", score: null });
  });
});
