import { describe, expect, it } from "vitest";
import { instanceFromPick, scoreEntry, settleWeek, strikeEntry, submitEntry, stampEntry, getChallenge } from "..";
import type { ChallengeInstance, Entry, PlayedChallenge } from "..";

const PLAYERS = [
  ...["a1", "a2", "a3"].map((id) => ({ id, tribeId: "ember" })),
  ...["b1", "b2", "b3"].map((id) => ({ id, tribeId: "tide" })),
];
const OPENS = "2027-02-05T10:00:00.000Z";
const CLOSES = "2027-02-08T10:00:00.000Z";

/** A challenge where the highest score wins, with these scores in. */
function played(kind: ChallengeInstance["kind"], scores: Record<string, number>, perTribe = true, awardsImmunity = kind === "quick-fire"): PlayedChallenge {
  const challenge = { ...getChallenge("A63")!, scoring: "highest" as const, normalise: "raw" as const };
  const instance = instanceFromPick({
    pick: { periodIndex: 2, slot: kind === "immunity" ? 0 : 1, kind, opensAt: OPENS, deadlineAt: CLOSES, awardsImmunity, perTribe, challengeId: "A63", rematch: false },
    seasonId: "s", challenge, inPlay: PLAYERS, merged: !perTribe,
  });
  const entries = Object.entries(scores).map(([playerId, score]) => {
    const at = "2027-02-06T10:00:00.000Z";
    const { entry } = submitEntry({
      id: `${instance.id}_${playerId}`, instance, playerId, source: "in-app-camera", submittedAt: at, twistMet: true,
      stamp: stampEntry({ seasonId: "s", instanceId: instance.id, playerId, takenAt: at }),
    });
    return scoreEntry(entry as Entry, score);
  });
  return { instance, challenge, entries };
}

const EMBER_WINS = { a1: 9, a2: 8, a3: 7, b1: 6, b2: 5, b3: 4 };
const settle = (p: PlayedChallenge[], over: Partial<Parameters<typeof settleWeek>[0]> = {}) =>
  settleWeek({ played: p, players: PLAYERS, tribeAgainstTribe: true, seed: "s/2", ...over });

describe("what a week's challenges decide", () => {
  it("sends the losing tribe to council, keeps its best safe and pays the winners a clue", () => {
    const week = settle([played("immunity", EMBER_WINS), played("quick-fire", { a1: 1, a2: 9, a3: 2, b1: 1, b2: 2, b3: 3 })]);
    expect(week).toEqual({ winningTribeId: "ember", losingTribeId: "tide", immuneIds: ["b3"], clueIds: ["a2"] });
  });

  it("goes on the whole tribe, not on the one best score", () => {
    expect(settle([played("immunity", { a1: 100, a2: 1, a3: 1, b1: 60, b2: 60, b3: 60 })]).losingTribeId).toBe("ember");
  });

  it("keeps nobody safe when nobody in the losing tribe played the small game", () => {
    expect(settle([played("immunity", EMBER_WINS), played("quick-fire", { a1: 5 })])).toMatchObject({ immuneIds: [], clueIds: ["a1"] });
  });

  it("uses the big challenge for safety in a season with no small games", () => {
    expect(settle([played("immunity", EMBER_WINS, true, true)]).immuneIds).toEqual(["b1"]);
    // With a small game planned but not closed yet, nobody is safe yet.
    expect(settle([played("immunity", EMBER_WINS)]).immuneIds).toEqual([]);
  });

  it("changes its mind when the bunker strikes an entry", () => {
    const big = played("immunity", { a1: 30, a2: 5, a3: 5, b1: 9, b2: 9, b3: 9 });
    expect(settle([big]).losingTribeId).toBe("tide");
    big.entries = big.entries.map((e) => (e.playerId === "a1" ? strikeEntry(e) : e));
    expect(settle([big]).losingTribeId).toBe("ember");
  });

  it("always finds a loser: more who played, then the smaller tribe, then a draw", () => {
    // Both level, because a missing score counts as the worst one in.
    expect(settle([played("immunity", { a1: 5 })]).losingTribeId).toBe("tide");
    const short = PLAYERS.filter((p) => p.id !== "b3");
    expect(settle([], { players: short }).losingTribeId).toBe("ember");
    const drawn = settle([]);
    expect(["ember", "tide"]).toContain(drawn.losingTribeId);
    expect(settle([])).toEqual(drawn);
  });

  it("is one pool after the merge: the best in the big one is safe and nobody loses", () => {
    const week = settle([played("immunity", EMBER_WINS, false, true), played("quick-fire", { b2: 4 }, false, false)], { tribeAgainstTribe: false });
    expect(week).toEqual({ immuneIds: ["a1"], clueIds: ["b2"] });
  });
});
