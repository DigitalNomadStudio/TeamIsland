import { describe, expect, it } from "vitest";
import {
  checkEntry,
  closeInstance,
  drawTwist,
  isOpen,
  isPastDeadline,
  minutesLeft,
  missedBy,
  openInstance,
  stampEntry,
  strikeEntry,
  submitEntry,
  TWISTS,
  type SubmitArgs,
} from "../entries";
import { aChallenge, anEntry, anInstance, DEADLINE, OPENS, SEASON, TAKEN } from "./fixtures";

describe("openInstance", () => {
  it("draws a twist and lets entries in", () => {
    const instance = anInstance();
    expect(instance.status).toBe("open");
    expect(instance.twist).toBeTruthy();
    expect(instance.twistId).toBeTruthy();
  });

  it("freezes the field, so a mid-period departure cannot shift it", () => {
    const instance = anInstance({}, aChallenge());
    expect(instance.eligiblePlayerIds).toEqual(["ana", "bo", "cas", "dev"]);
  });

  it("will not list the same player twice", () => {
    const instance = openInstance({
      id: "inst-1",
      seasonId: SEASON,
      challenge: aChallenge(),
      periodIndex: 1,
      kind: "immunity",
      awardsImmunity: true,
      opensAt: OPENS,
      deadlineAt: DEADLINE,
      scope: "whole-game",
      eligiblePlayerIds: ["ana", "ana", "bo"],
      seed: "s",
    });
    expect(instance.eligiblePlayerIds).toEqual(["ana", "bo"]);
  });

  it("keeps the slot it was planned for rather than working it out again", () => {
    const instance = anInstance({ kind: "quick-fire", awardsImmunity: false });
    expect(instance.kind).toBe("quick-fire");
    expect(instance.awardsImmunity).toBe(false);
  });

  it("locks when it closes", () => {
    expect(closeInstance(anInstance()).status).toBe("closed");
  });
});

describe("drawTwist", () => {
  it("gives the whole season the same twist for a challenge", () => {
    const challenge = aChallenge();
    expect(drawTwist(challenge, "seed-1")).toEqual(drawTwist(challenge, "seed-1"));
  });

  it("gives a different season a different draw", () => {
    const challenge = aChallenge();
    const draws = new Set(
      ["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => drawTwist(challenge, s).id),
    );
    expect(draws.size).toBeGreaterThan(1);
  });

  it("prefers the challenge's own twists over the fallback pool", () => {
    const own = { id: "t-own", kind: "rule" as const, text: "Do it backwards" };
    expect(drawTwist(aChallenge({ twists: [own] }), "seed-1")).toEqual(own);
  });

  it("only ever draws a twist we wrote", () => {
    const ids = TWISTS.map((t) => t.id);
    expect(ids).toContain(drawTwist(aChallenge(), "seed-1").id);
  });

  it("assumes no sport, no body and no place", () => {
    const banned = /squad|grade|ground|fitness|run|lap|ball|gym|survivor/i;
    for (const twist of TWISTS) expect(twist.text, twist.id).not.toMatch(banned);
  });

  it("says what the vision check looks for on every media twist", () => {
    for (const twist of TWISTS) {
      if (twist.kind === "media") expect(twist.check, twist.id).toBeTruthy();
    }
  });
});

describe("the window", () => {
  it("is open between opening and the deadline", () => {
    const instance = anInstance();
    expect(isOpen(instance, TAKEN)).toBe(true);
    expect(isOpen(instance, "2027-02-01T09:00:00.000Z")).toBe(false);
    expect(isOpen(instance, "2027-02-09T09:00:00.000Z")).toBe(false);
  });

  it("counts the deadline itself as still open", () => {
    expect(isOpen(anInstance(), DEADLINE)).toBe(true);
    expect(isPastDeadline(anInstance(), DEADLINE)).toBe(false);
  });

  it("counts down in whole minutes and goes negative after", () => {
    expect(minutesLeft(anInstance(), "2027-02-08T07:30:00.000Z")).toBe(30);
    expect(minutesLeft(anInstance(), "2027-02-08T09:00:00.000Z")).toBe(-60);
  });
});

describe("stampEntry", () => {
  it("stamps everything the proof rules ask for", () => {
    const stamp = stampEntry({
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId: "ana",
      takenAt: TAKEN,
      gps: { lat: -32.9, lng: 151.7 },
      twist: "Include something blue",
    });
    expect(stamp).toEqual({
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId: "ana",
      date: "2027-02-06",
      time: "14:30",
      takenAt: TAKEN,
      gps: { lat: -32.9, lng: 151.7 },
      twist: "Include something blue",
    });
  });

  it("takes the phone's own local date and time when it is given them", () => {
    const stamp = stampEntry({
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId: "ana",
      takenAt: TAKEN,
      localDate: "2027-02-07",
      localTime: "01:30",
    });
    // The only device that knows the player's timezone is the player's.
    expect(stamp.date).toBe("2027-02-07");
    expect(stamp.time).toBe("01:30");
    expect(stamp.takenAt).toBe(TAKEN);
  });
});

describe("checkEntry", () => {
  const args = (over: Partial<SubmitArgs> = {}): SubmitArgs => ({
    id: "entry-1",
    instance: anInstance(),
    playerId: "ana",
    source: "in-app-camera",
    stamp: stampEntry({
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId: "ana",
      takenAt: TAKEN,
    }),
    submittedAt: "2027-02-06T14:31:00.000Z",
    ...over,
  });

  it("accepts a clean entry", () => {
    expect(checkEntry(args()).ok).toBe(true);
  });

  it("refuses anything from the gallery", () => {
    const check = checkEntry(args({ source: "gallery" }));
    expect(check.reason).toBe("not-in-app-camera");
  });

  it("refuses an entry taken after the deadline", () => {
    const check = checkEntry(
      args({
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-1",
          playerId: "ana",
          takenAt: "2027-02-08T09:00:00.000Z",
        }),
      }),
    );
    expect(check.reason).toBe("past-deadline");
  });

  it("still counts an entry taken in time that uploaded late, because signal is not cheating", () => {
    const check = checkEntry(
      args({
        submittedAt: "2027-02-09T06:00:00.000Z",
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-1",
          playerId: "ana",
          takenAt: "2027-02-08T07:59:00.000Z",
        }),
      }),
    );
    expect(check.ok).toBe(true);
  });

  it("refuses an entry taken before it opened", () => {
    const check = checkEntry(
      args({
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-1",
          playerId: "ana",
          takenAt: "2027-02-04T09:00:00.000Z",
        }),
      }),
    );
    expect(check.reason).toBe("not-yet-open");
  });

  it("refuses a stamp from another challenge or another player", () => {
    const wrongChallenge = checkEntry(
      args({
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-9",
          playerId: "ana",
          takenAt: TAKEN,
        }),
      }),
    );
    expect(wrongChallenge.reason).toBe("wrong-challenge");

    const wrongPlayer = checkEntry(
      args({
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-1",
          playerId: "bo",
          takenAt: TAKEN,
        }),
      }),
    );
    expect(wrongPlayer.reason).toBe("wrong-player");
  });

  it("refuses somebody who was not in the challenge when it opened", () => {
    const check = checkEntry(
      args({
        playerId: "late-joiner",
        stamp: stampEntry({
          seasonId: SEASON,
          instanceId: "inst-1",
          playerId: "late-joiner",
          takenAt: TAKEN,
        }),
      }),
    );
    expect(check.reason).toBe("not-eligible");
  });

  it("refuses an entry that says outright it did not meet the twist", () => {
    expect(checkEntry(args({ twistMet: false })).reason).toBe("twist-not-met");
  });

  it("lets an unchecked twist through, because the bunker is what checks it properly", () => {
    expect(checkEntry(args({ twistMet: undefined })).ok).toBe(true);
  });

  it("carries a message a player can read", () => {
    const check = checkEntry(args({ source: "gallery" }));
    expect(check.message).toContain("in the app");
    expect(check.message).not.toMatch(/undefined|null/);
  });
});

describe("submitEntry", () => {
  const args = (over: Partial<SubmitArgs> = {}): SubmitArgs => ({
    id: "entry-1",
    instance: anInstance(),
    playerId: "ana",
    tribeId: "tribe-1",
    source: "in-app-camera",
    stamp: stampEntry({
      seasonId: SEASON,
      instanceId: "inst-1",
      playerId: "ana",
      takenAt: TAKEN,
    }),
    submittedAt: "2027-02-06T14:31:00.000Z",
    ...over,
  });

  it("builds a submitted entry with nothing scored yet", () => {
    const { entry } = submitEntry(args());
    expect(entry?.status).toBe("submitted");
    expect(entry?.score).toBeNull();
    expect(entry?.instanceId).toBe("inst-1");
    expect(entry?.seasonId).toBe(SEASON);
    expect(entry?.attempt).toBe(1);
  });

  it("gives nothing back when the entry is refused", () => {
    const { entry, check } = submitEntry(args({ source: "gallery" }));
    expect(entry).toBeUndefined();
    expect(check.ok).toBe(false);
  });

  it("carries a partial attempt through, because it may still be the best effort", () => {
    const { entry } = submitEntry(args({ partial: true }));
    expect(entry?.partial).toBe(true);
  });
});

describe("missedBy", () => {
  it("names whoever got nothing in", () => {
    expect(missedBy(anInstance(), [anEntry("ana", 4)])).toEqual(["bo", "cas", "dev"]);
  });

  it("ignores entries from another challenge", () => {
    const elsewhere = anEntry("bo", 4, { instanceId: "inst-9" });
    expect(missedBy(anInstance(), [anEntry("ana", 4), elsewhere])).toEqual(["bo", "cas", "dev"]);
  });

  it("counts a struck entry as something that came in, not as a no-show", () => {
    const struck = anEntry("bo", null, { status: "struck" });
    expect(missedBy(anInstance(), [struck])).not.toContain("bo");
  });
});

describe("strikeEntry", () => {
  it("strikes it and takes the score with it", () => {
    const struck = strikeEntry(anEntry("ana", 9));
    expect(struck.status).toBe("struck");
    expect(struck.score).toBeNull();
  });
});
