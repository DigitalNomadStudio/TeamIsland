import { describe, expect, it } from "vitest";
import {
  MERGED_TRIBE_ID,
  NIGHT_LOST_MS,
  NIGHT_SETTLE_MS,
  comeBack,
  createSeason,
  defaultSetup,
  mergePeriod,
  mergeTribes,
  newPlayer,
  nightOver,
  planSeason,
  tribeOf,
  type Player,
  type Tribe,
} from "..";

const season = createSeason(defaultSetup({ name: "Test", startDate: "2027-02-01" }), "org", { id: "s" });
const { plan } = season;
const player = (id: string, partial: Partial<Player> = {}): Player => newPlayer("s", id, { id, status: "in", ...partial });
const tribe = (id: string, memberIds: string[], partial: Partial<Tribe> = {}): Tribe => ({
  id, seasonId: "s", name: id, colour: "#000", memberIds, merged: false, ...partial,
});

describe("the return duel in the plan", () => {
  it("is in the week somebody comes back, and nowhere else", () => {
    const weeks = plan.periods.filter((p) => p.challenges.some((c) => c.kind === "return-duel")).map((p) => p.index);
    expect(weeks).toEqual(plan.exileReturnPeriods);
    expect(plan.totals.returnDuels).toBe(1);
    expect(plan.totals.challenges).toBe(plan.totals.immunityChallenges + plan.totals.quickFires + 1);
  });

  it("is last in its period, opens after the immunity deadline and closes an hour before council", () => {
    const week = plan.periods[plan.exileReturnPeriods[0] - 1];
    const duel = week.challenges.at(-1)!;
    expect(duel.kind).toBe("return-duel");
    expect(duel.awardsImmunity).toBe(false);
    expect(Date.parse(duel.opensAt)).toBeGreaterThan(Date.parse(week.challenges[0].deadlineAt));
    expect(Date.parse(week.council!.at) - Date.parse(duel.deadlineAt)).toBe(60 * 60_000);
  });

  it("fits a night season, and is left out of one too short to come back in", () => {
    const blitz = planSeason(defaultSetup({ formatId: "blitz" }));
    const night = blitz.periods[blitz.exileReturnPeriods[0] - 1];
    const duel = night.challenges.at(-1)!;
    expect(duel.kind).toBe("return-duel");
    expect(Date.parse(duel.opensAt)).toBeLessThan(Date.parse(duel.deadlineAt));
    const two = planSeason(defaultSetup({ formatId: "custom", customPeriods: 2 }));
    expect(two.exileReturnPeriods).toEqual([]);
    expect(two.totals.returnDuels).toBe(0);
  });
});

describe("when a council night is over", () => {
  const at = Date.parse(plan.periods[3].council!.at);
  const settledAt = new Date(at + 60 * 60_000).toISOString();

  it("waits for every council that night, and a moment after the last torch", () => {
    const one = { period: 4, settled: true, settledAt };
    expect(nightOver(plan, 4, [one, { period: 4, settled: false }], at + 5 * 60 * 60_000)).toBe(false);
    expect(nightOver(plan, 4, [one], Date.parse(settledAt) + NIGHT_SETTLE_MS - 1)).toBe(false);
    expect(nightOver(plan, 4, [one], Date.parse(settledAt) + NIGHT_SETTLE_MS)).toBe(true);
  });

  it("does not wait for ever on a council nobody opened", () => {
    expect(nightOver(plan, 4, [], at)).toBe(false);
    expect(nightOver(plan, 4, [], at + NIGHT_LOST_MS)).toBe(true);
    expect(nightOver(plan, plan.finalePeriod, [], at * 2)).toBe(false);
  });

  it("merges on the plan's night, or the last one there is", () => {
    expect(mergePeriod(plan)).toBe(3);
    expect(mergePeriod(planSeason(defaultSetup({ formatId: "custom", customPeriods: 2 })))).toBe(1);
  });
});

describe("the merge", () => {
  const players = [
    player("ana", { tribeId: "t1" }),
    player("ben", { tribeId: "t2" }),
    player("cat", { tribeId: "t1", status: "exile" }),
  ];

  it("puts everybody still in into one tribe and leaves the rest where they were", () => {
    const { tribe: merged, players: moved } = mergeTribes(season, players);
    expect(merged).toMatchObject({ id: MERGED_TRIBE_ID, merged: true, memberIds: ["ana", "ben"] });
    expect(moved.map((p) => [p.id, p.tribeId])).toEqual([["ana", MERGED_TRIBE_ID], ["ben", MERGED_TRIBE_ID]]);
  });

  it("reads somebody's tribe as the newest one they are in", () => {
    const all = [
      tribe("t1", ["ana", "cat"]),
      tribe(MERGED_TRIBE_ID, ["ana"], { merged: true }),
      tribe("exile-1", ["cat"], { exile: true }),
    ];
    expect(tribeOf(all, "ana")?.id).toBe(MERGED_TRIBE_ID);
    expect(tribeOf(all, "cat")?.id).toBe("exile-1");
    expect(tribeOf(all, "nobody")).toBeUndefined();
  });

  it("brings the duel's winner into the merged tribe, back in the game", () => {
    const merged = tribe(MERGED_TRIBE_ID, ["ana", "ben"], { merged: true });
    const out = player("cat", { status: "exile", tribeId: "t1", leftAtPeriod: 2 });
    const back = comeBack(out, 5, [tribe("t1", ["ana", "cat"]), merged, tribe("exile-1", ["cat"], { exile: true })], players);
    expect(back.player).toMatchObject({ status: "in", tribeId: MERGED_TRIBE_ID, returnedAtPeriod: 5 });
    expect(back.player.leftAtPeriod).toBeUndefined();
    expect(back.tribe?.memberIds).toEqual(["ana", "ben", "cat"]);
  });

  it("goes to the smaller tribe when somebody is back before the merge, never an Exile one", () => {
    const many = [player("a", { tribeId: "t1" }), player("b", { tribeId: "t1" }), player("c", { tribeId: "t2" })];
    const back = comeBack(player("x", { status: "exile" }), 2, [tribe("t1", ["a", "b"]), tribe("t2", ["c"]), tribe("e", [], { exile: true })], many);
    expect(back.player.tribeId).toBe("t2");
  });
});
