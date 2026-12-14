/**
 * A live season's challenges: the draw turned into instances on the day each
 * opens, and an entry taken on the server against one.
 */
import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason } from "@/modules/game-core";
import { getChallenge } from "../catalogue";
import { pickChallenges } from "../pick";
import { duePicks, entryIdFor, instanceFromPick, instanceIdFor, takeEntry } from "../season";
import type { Challenge } from "../types";
import { aChallenge, anInstance, TAKEN } from "./fixtures";

const PLAN = planSeason(defaultSetup({ playerCount: 12, startDate: "2027-02-01", finalistCount: 3 }));
const PICKS = pickChallenges({
  plan: PLAN,
  packIds: [],
  playerCount: 12,
  unit: PLAN.unit,
  photoConsentComplete: true,
  pairsPossible: true,
  seed: "season-1",
}).picks;
const first = PICKS[0];

const IN_PLAY = [
  { id: "ana", tribeId: "tribe-1" },
  { id: "bo", tribeId: "tribe-1" },
  { id: "cas", tribeId: "tribe-2" },
];

describe("which challenges are due", () => {
  it("opens nothing before the first one's time", () => {
    expect(duePicks(PICKS, Date.parse(first.opensAt) - 1, [])).toEqual([]);
  });

  it("opens one on its time, once", () => {
    const now = Date.parse(first.opensAt);
    expect(duePicks(PICKS, now, []).map(instanceIdFor)).toContain(instanceIdFor(first));
    expect(duePicks(PICKS, now, [instanceIdFor(first)]).map(instanceIdFor)).not.toContain(
      instanceIdFor(first),
    );
  });

  it("does not open one whose deadline has already gone", () => {
    expect(duePicks(PICKS, Date.parse(first.deadlineAt) + 1, []).map(instanceIdFor)).not.toContain(
      instanceIdFor(first),
    );
  });

  it("names an instance by its period and slot, so two clocks open the same one", () => {
    expect(instanceIdFor({ periodIndex: 3, slot: 1 })).toBe("p3-1");
  });
});

describe("instanceFromPick", () => {
  const challenge = getChallenge(first.challengeId) as Challenge;

  it("freezes the field and draws the twist from a seed of its own", () => {
    const one = instanceFromPick({ pick: first, seasonId: "season-1", challenge, inPlay: IN_PLAY, merged: false });
    const again = instanceFromPick({ pick: first, seasonId: "season-1", challenge, inPlay: IN_PLAY, merged: false });
    expect(one.id).toBe(instanceIdFor(first));
    expect(one.eligiblePlayerIds).toEqual(["ana", "bo", "cas"]);
    expect(one.twist).toBe(again.twist);
    expect(one.seed).toBe(`season-1/${first.periodIndex}/${first.slot}`);
  });

  it("runs per tribe before the merge and for everybody after it", () => {
    const pre = instanceFromPick({ pick: first, seasonId: "s", challenge, inPlay: IN_PLAY, merged: false });
    expect(pre.scope).toBe("per-tribe");
    expect(pre.tribeIds).toEqual(["tribe-1", "tribe-2"]);
    const post = instanceFromPick({ pick: first, seasonId: "s", challenge, inPlay: IN_PLAY, merged: true });
    expect(post.scope).toBe("whole-game");
    expect(post.tribeIds).toBeUndefined();
  });
});

describe("takeEntry", () => {
  const instance = anInstance();
  const challenge = aChallenge();
  const take = (over: Partial<Parameters<typeof takeEntry>[0]> = {}) =>
    takeEntry({
      instance,
      challenge,
      playerId: "ana",
      tribeId: "tribe-1",
      takenAt: TAKEN,
      localDate: "2027-02-07",
      localTime: "01:30",
      score: 7,
      twistMet: true,
      ...over,
    });

  it("stamps it with the server's time and the phone's own date, scores it and checks it", () => {
    const { entry, check } = take();
    expect(check.ok).toBe(true);
    expect(entry?.id).toBe(entryIdFor(instance.id, "ana"));
    expect(entry?.stamp.takenAt).toBe(TAKEN);
    expect(entry?.stamp.date).toBe("2027-02-07");
    expect(entry?.stamp.twist).toBe(instance.twist);
    expect(entry?.status).toBe("scored");
    expect(entry?.score).toBe(7);
    expect(entry?.autoChecks?.find((c) => c.name === "stamp")?.verdict).toBe("pass");
  });

  it("refuses an entry after the deadline, in words the player can read", () => {
    const { entry, check } = take({ takenAt: "2027-03-01T00:00:00.000Z" });
    expect(entry).toBeUndefined();
    expect(check.reason).toBe("past-deadline");
    expect(check.message).toBeTruthy();
  });

  it("refuses somebody who was not in the field when it opened", () => {
    expect(take({ playerId: "zed" }).check.reason).toBe("not-eligible");
  });

  it("keeps a partial attempt as partial", () => {
    expect(take({ partial: true }).entry?.partial).toBe(true);
  });

  it("gives one entry per player per challenge, by its id", () => {
    expect(entryIdFor("p3-0", "ana")).toBe("p3-0_ana");
  });
});
