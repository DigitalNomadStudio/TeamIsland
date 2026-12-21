import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason, TRIBE_SEEDS, MERGED_TRIBE, EXILE_COLOURS, type Tribe } from "@/modules/game-core";
import type { ChallengeInstance, Entry } from "@/modules/challenge-engine";
import { HOSTS } from "@/modules/host";
import { ISLANDS, getIsland } from "@/modules/island";
import {
  chatsAreQuiet,
  chooseTwist,
  closeEarly,
  decideDuel,
  exileChampion,
  exileLadder,
  exileResults,
  joinExileTribe,
  ladderPoints,
  leaveExileTribe,
  recentForm,
  shouldSplit,
  splitExile,
  tribeToJoin,
  twistChoices,
  twistIsDue,
  weekIsIn,
  weekWinner,
  type ChosenTwist,
  type ExileResult,
} from "..";

// Eight weeks, so there are plain weeks either side of the return duel in week five.
const plan = planSeason(defaultSetup({ name: "Test", startDate: "2027-02-01", formatId: "custom", customPeriods: 8, customQuickFires: true }));
const tropical = getIsland("tropical");
const HOUR = 3_600_000;

/** A closed challenge on Exile's ladder, from the places people came in. */
function result(periodIndex: number, ranks: Record<string, number>, missed: string[] = [], partial: Partial<ExileResult> = {}): ExileResult {
  const points = Object.fromEntries(Object.entries(ranks).map(([id, r]) => [id, ladderPoints(r)]));
  for (const id of missed) points[id] = 0;
  return {
    instanceId: `p${periodIndex}-0`,
    periodIndex,
    kind: "immunity",
    deadlineAt: new Date(Date.UTC(2027, 1, periodIndex * 7)).toISOString(),
    points,
    ranks,
    ...partial,
  };
}

const tribe = (id: string, memberIds: string[]): Tribe => ({
  id, seasonId: "s", name: id, colour: "#000", memberIds, merged: false, exile: true,
});

describe("scoring a shared challenge for Exile Island", () => {
  const instance = {
    id: "p2-0", seasonId: "s", challengeId: "A63", periodIndex: 2, kind: "immunity", awardsImmunity: true,
    opensAt: "2027-02-05T00:00:00.000Z", deadlineAt: "2027-02-08T00:00:00.000Z", scope: "per-tribe",
    status: "open", seed: "x", eligiblePlayerIds: ["main"], exilePlayerIds: ["ana", "ben", "cat", "dan"],
  } as ChallengeInstance;
  const entry = (playerId: string, score: number, minute = 0): Entry => ({
    id: `p2-0_${playerId}`, seasonId: "s", instanceId: "p2-0", playerId, source: "in-app-camera",
    stamp: { seasonId: "s", instanceId: "p2-0", playerId, date: "", time: "", takenAt: "" },
    status: "scored", score, partial: false, submittedAt: new Date(Date.UTC(2027, 1, 6, 0, minute)).toISOString(),
  });
  const entries = [entry("main", 99), entry("ana", 50), entry("ben", 70), entry("cat", 50, 5)];

  it("ranks Exile Island against itself and never against the main game", () => {
    const [r] = exileResults([instance], entries, Date.parse("2027-02-09T00:00:00Z"));
    expect(r.ranks).toEqual({ ben: 1, ana: 2, cat: 2 });
    expect(r.points).toEqual({ ben: 10, ana: 8, cat: 8, dan: 0 });
    expect(r.points.main).toBeUndefined();
  });

  it("says nothing until the deadline has gone", () => {
    expect(exileResults([instance], entries, Date.parse("2027-02-07T00:00:00Z"))).toEqual([]);
  });

  it("finds one winner of a duel, whoever did it first on a level score", () => {
    const duel = { ...instance, kind: "return-duel", eligiblePlayerIds: ["ana", "cat"], exilePlayerIds: undefined } as ChallengeInstance;
    const [r] = exileResults([duel], entries, Date.parse("2027-02-09T00:00:00Z"));
    expect(r.ranks).toEqual({ ana: 1, cat: 2 });
  });
});

describe("the ladder", () => {
  it("adds up every week and leaves the return duel out of it", () => {
    const rows = exileLadder(
      [result(2, { ana: 1, ben: 2 }), result(3, { ben: 1, ana: 2 }), result(5, { ana: 1 }, [], { kind: "return-duel" })],
      ["ana", "ben", "cat"],
    );
    expect(rows.map((r) => [r.playerId, r.total, r.rank])).toEqual([["ana", 18, 1], ["ben", 18, 1], ["cat", 0, 3]]);
    expect(rows[0].periods).toEqual({ 2: 10, 3: 8 });
  });

  it("pays the same for a win against two as against ten", () => {
    expect(ladderPoints(1)).toBe(10);
    expect(ladderPoints(8)).toBe(1);
    expect(ladderPoints(13)).toBe(1);
  });

  it("drops somebody who has gone back to the main game", () => {
    expect(exileLadder([result(2, { ana: 1, ben: 2 })], ["ben"]).map((r) => r.playerId)).toEqual(["ben"]);
  });

  it("always finds one champion, on wins and then on the latest result", () => {
    const onWins = [result(2, { ana: 1, ben: 2, cat: 2 }), result(3, { cat: 2, ben: 2, ana: 3 }), result(4, { ana: 9, ben: 9 })];
    // ana 10+6+1, ben 8+8+1: level on seventeen, and only ana has won one.
    expect(exileChampion(onWins, ["ana", "ben"], "s")).toBe("ana");
    const onLatest = [result(2, { ana: 1, ben: 2 }), result(3, { ben: 1, ana: 2 })];
    expect(exileChampion(onLatest, ["ana", "ben"], "s")).toBe("ben");
    const dead = [result(2, { ana: 1, ben: 1 })];
    expect(["ana", "ben"]).toContain(exileChampion(dead, ["ana", "ben"], "s"));
    expect(exileChampion(dead, ["ana", "ben"], "s")).toBe(exileChampion(dead, ["ben", "ana"], "s"));
  });

  it("has no champion when nobody on Exile Island ever had a go", () => {
    expect(exileChampion([], ["ana"], "s")).toBeNull();
  });
});

describe("the two Exile tribes", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);

  it("splits twelve into two sixes, named from the island and wearing the pair", () => {
    const tribes = splitExile({ seasonId: "s", island: tropical, exileIds: ids, results: [] });
    expect(tribes.map((t) => t.memberIds.length)).toEqual([6, 6]);
    expect(new Set(tribes.flatMap((t) => t.memberIds)).size).toBe(12);
    expect(tribes.every((t) => t.exile && tropical.exileTribeNames.includes(t.name))).toBe(true);
    expect(tribes[0].name).not.toBe(tribes[1].name);
    expect(tribes.map((t) => t.colour)).toEqual(EXILE_COLOURS.map((c) => c.colour));
  });

  it("gives two seasons different names and one season the same names twice", () => {
    const names = (seasonId: string) =>
      splitExile({ seasonId, island: tropical, exileIds: ids, results: [] }).map((t) => t.name).join();
    expect(names("a")).toBe(names("a"));
    expect(new Set(["a", "b", "c", "d", "e"].map(names)).size).toBeGreaterThan(1);
  });

  it("does not put the two best on the same side", () => {
    const tribes = splitExile({
      seasonId: "s", island: tropical, exileIds: ids, results: [result(2, { p7: 1, p3: 2 })],
    });
    expect(tribes.find((t) => t.memberIds.includes("p7"))).not.toBe(tribes.find((t) => t.memberIds.includes("p3")));
  });

  it("stays one ladder when there are too few, or nothing left to play", () => {
    expect(shouldSplit(plan, 4, 12)).toBe(true);
    expect(shouldSplit(plan, 4, 3)).toBe(false);
    expect(shouldSplit(plan, plan.finalePeriod - 1, 12)).toBe(false);
  });

  it("sends a late arrival to the smaller tribe, or to last week's loser when they are even", () => {
    expect(tribeToJoin([tribe("a", ["1", "2"]), tribe("b", ["3"])], "a")?.id).toBe("b");
    expect(tribeToJoin([tribe("a", ["1"]), tribe("b", ["2"])], "b")?.id).toBe("b");
  });

  it("settles several arrivals at once and leaves everybody else alone", () => {
    const changed = joinExileTribe([tribe("a", ["1"]), tribe("b", ["2"])], ["1", "2", "x", "y"], "b");
    expect(changed.map((t) => [t.id, t.memberIds])).toEqual([["a", ["1", "y"]], ["b", ["2", "x"]]]);
    expect(joinExileTribe([tribe("a", ["1"]), tribe("b", ["2"])], ["1", "2"])).toEqual([]);
    expect(joinExileTribe([], ["1"])).toEqual([]);
  });

  it("lets go of somebody who won their way back", () => {
    expect(leaveExileTribe([tribe("a", ["1", "2"])], "2")?.memberIds).toEqual(["1"]);
    expect(leaveExileTribe([tribe("a", ["1"])], "9")).toBeUndefined();
  });

  it("never borrows a host's name or a starting tribe's", () => {
    const taken = [...HOSTS.map((h) => h.name), ...TRIBE_SEEDS.map((t) => t.name), MERGED_TRIBE.name].map((n) => n.toLowerCase());
    for (const island of ISLANDS) {
      expect(new Set(island.exileTribeNames).size).toBe(island.exileTribeNames.length);
      for (const name of island.exileTribeNames) expect(taken).not.toContain(name.toLowerCase());
    }
  });
});

describe("winning the week", () => {
  const two = [tribe("a", ["1", "2", "3"]), tribe("b", ["4", "5"])];

  it("goes on each tribe's best few, so being a player down does not cost the week", () => {
    const win = weekWinner({ seasonId: "s", period: 5, exileTribes: two, results: [result(5, { "4": 1, "1": 2, "2": 3, "5": 4, "3": 5 })] });
    // b: 10 and 5. a: its best two, 8 and 6.
    expect(win).toMatchObject({ winnerTribeId: "b", loserTribeId: "a", chooserId: "4", averages: { a: 7, b: 7.5 } });
  });

  it("counts only the week in question", () => {
    const win = weekWinner({ seasonId: "s", period: 5, exileTribes: two, results: [result(4, { "4": 1 }), result(5, { "1": 1 }, ["4"])] });
    expect(win?.winnerTribeId).toBe("a");
  });

  it("is nobody's when nobody turned up", () => {
    expect(weekWinner({ seasonId: "s", period: 5, exileTribes: two, results: [result(5, {}, ["1", "4"])] })).toBeNull();
  });

  it("is in once the shared challenges have closed, without waiting for the duel", () => {
    const week5 = plan.periods[4];
    const shared = week5.challenges.filter((c) => c.kind !== "return-duel").map((c) => Date.parse(c.deadlineAt));
    const duel = week5.challenges.find((c) => c.kind === "return-duel")!;
    expect(weekIsIn(plan, 5, Math.max(...shared))).toBe(false);
    expect(weekIsIn(plan, 5, Math.max(...shared) + 1)).toBe(true);
    expect(Math.max(...shared)).toBeLessThan(Date.parse(duel.deadlineAt));
  });
});

describe("the return duel", () => {
  const duel = (ranks: Record<string, number>) =>
    result(5, ranks, [], { kind: "return-duel", instanceId: "duel" });

  it("goes on recent form and not on how long somebody has been there", () => {
    // ana has led the ladder since week two. ben arrived last week and is in form.
    const results = [
      result(2, { ana: 1 }), result(3, { ana: 1 }), result(4, { ana: 5 }),
      result(5, { ben: 1, ana: 5 }), duel({ ben: 1, ana: 2 }),
    ];
    const { winnerId, rows } = decideDuel({ results, duelId: "duel", period: 5, exileIds: ["ana", "ben"], seed: "s" });
    expect(winnerId).toBe("ben");
    expect(rows[0]).toMatchObject({ duelPoints: 10, form: 10, total: 30 });
    expect(rows[1]).toMatchObject({ duelPoints: 8, form: 4, total: 20 });
  });

  it("averages over the challenges somebody was there for, so last week's arrival is not behind", () => {
    const results = [result(4, { ana: 1 }), result(5, { ana: 1, ben: 1 })];
    expect(recentForm(results, "ben", 5)).toBe(recentForm(results, "ana", 5));
    expect(recentForm([result(3, { ana: 1 })], "ana", 5)).toBe(0);
  });

  it("can be won from behind on form, because the duel counts double", () => {
    const results = [result(5, { ana: 1, ben: 4 }), duel({ ben: 1, ana: 5 })];
    expect(decideDuel({ results, duelId: "duel", period: 5, exileIds: ["ana", "ben"], seed: "s" }).winnerId).toBe("ben");
  });

  it("never brings back somebody who skipped it ahead of somebody who fought it", () => {
    const results = [result(5, { ana: 1 }, ["ben"]), duel({ ben: 9 })];
    expect(decideDuel({ results, duelId: "duel", period: 5, exileIds: ["ana", "ben"], seed: "s" }).winnerId).toBe("ben");
  });

  it("still brings the best form back when nobody entered, because the plan counted on it", () => {
    const results = [result(5, { ben: 1, ana: 2 })];
    expect(decideDuel({ results, period: 5, exileIds: ["ana", "ben"], seed: "s" }).winnerId).toBe("ben");
    expect(decideDuel({ results, period: 5, exileIds: [], seed: "s" }).winnerId).toBeNull();
  });
});

describe("the weekly twist", () => {
  const council = Date.parse(plan.periods[4].council!.at);

  it("offers all three until the quiet hour starts, and nothing once council has", () => {
    const at = (ms: number) => twistChoices(tropical, plan, 5, ms).map((c) => c.effect);
    expect(at(council - 24 * HOUR)).toEqual(["early-close", "quiet-hour", "calm"]);
    expect(at(council - 2 * HOUR)).toEqual(["early-close", "calm"]);
    expect(at(council)).toEqual([]);
  });

  it("does not offer to shorten a challenge that is not coming", () => {
    const last = plan.finalePeriod - 1;
    const before = Date.parse(plan.periods[last - 1].council!.at) - 24 * HOUR;
    expect(twistChoices(tropical, plan, last, before).map((c) => c.effect)).toEqual(["quiet-hour", "calm"]);
  });

  it("is one person's to choose, once", () => {
    const choices = twistChoices(tropical, plan, 5, council - 24 * HOUR);
    const base = { choices, effect: "calm", playerId: "ana", chooserId: "ana", at: "now" };
    const chosen = chooseTwist(base);
    expect(chosen).toMatchObject({ ok: true, twist: { name: "Calm", chosenBy: "ana" } });
    expect(chooseTwist({ ...base, playerId: "ben" }).ok).toBe(false);
    expect(chooseTwist({ ...base, effect: "made-up" }).ok).toBe(false);
    if (chosen.ok) expect(chooseTwist({ ...base, already: chosen.twist }).ok).toBe(false);
  });

  it("closes the next immunity challenge a third early and touches nothing else", () => {
    const after = closeEarly(plan, 5);
    const was = plan.periods[5].challenges[0];
    const now = after.periods[5].challenges[0];
    expect((Date.parse(now.deadlineAt) - Date.parse(now.opensAt)) / HOUR).toBe(48);
    expect((Date.parse(was.deadlineAt) - Date.parse(was.opensAt)) / HOUR).toBe(72);
    expect(after.periods[5].challenges.slice(1)).toEqual(plan.periods[5].challenges.slice(1));
    expect(after.periods.filter((p) => p.index !== 6)).toEqual(plan.periods.filter((p) => p.index !== 6));
  });

  it("shuts the chats for exactly an hour", () => {
    const twist = { effect: "quiet-hour", hitsAt: new Date(council - 3 * HOUR).toISOString() } as ChosenTwist;
    expect(chatsAreQuiet(twist, council - 3 * HOUR - 1)).toBe(false);
    expect(chatsAreQuiet(twist, council - 3 * HOUR)).toBe(true);
    expect(chatsAreQuiet(twist, council - 2 * HOUR)).toBe(false);
    expect(chatsAreQuiet(undefined, council)).toBe(false);
  });

  it("is said as it lands, and calm is never said at all", () => {
    const twist = { effect: "early-close", hitsAt: "2027-03-05T00:00:00.000Z" } as ChosenTwist;
    expect(twistIsDue(twist, Date.parse(twist.hitsAt) - 1)).toBe(false);
    expect(twistIsDue(twist, Date.parse(twist.hitsAt))).toBe(true);
    expect(twistIsDue({ ...twist, effect: "calm" }, Date.parse(twist.hitsAt))).toBe(false);
  });
});
