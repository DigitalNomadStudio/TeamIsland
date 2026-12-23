import { describe, expect, it } from "vitest";
import {
  EXILE_SIDE,
  allFound,
  digSideOf,
  digSquare,
  digTimes,
  digTurn,
  digsLanded,
  digsReady,
  digsWaiting,
  getChallenge,
  instanceFromPick,
  rankDigs,
  settleWeek,
  sideMap,
  type Dig,
  type Entry,
} from "..";

/** Eight at night in Sydney, when the big ones open. */
const OPENS = "2027-01-08T09:00:00.000Z";
const CLOSES = "2027-01-09T09:00:00.000Z";
const challenge = getChallenge("A107")!;
const red = ["r1", "r2", "r3", "r4"];
const blue = ["b1", "b2", "b3"];
const inPlay = [...red.map((id) => ({ id, tribeId: "red" })), ...blue.map((id) => ({ id, tribeId: "blue" }))];
const instance = instanceFromPick({
  pick: { periodIndex: 2, slot: 0, kind: "immunity", opensAt: OPENS, deadlineAt: CLOSES, awardsImmunity: false, perTribe: true, challengeId: "A107", rematch: false },
  seasonId: "s", challenge, inPlay, merged: false, exileIds: ["x1"],
});
const everybody = [...red, ...blue, "x1"];
const hole = (by: string, square: number, at = OPENS): Dig => ({ by, square, at, bag: false, next: 0 });
const turn = (digs: Dig[], playerId: string, now = OPENS, stillIn = everybody) =>
  digTurn({ instance, side: "red", digs, playerId, stillIn, now });

describe("when the digs land", () => {
  it("gives one when it opens at night, then breakfast and lunch, never the middle of the night", () => {
    expect(digTimes(OPENS, CLOSES)).toEqual([OPENS, "2027-01-08T21:00:00.000Z", "2027-01-09T01:00:00.000Z"]);
    expect(instance.digsAt).toEqual(digTimes(OPENS, CLOSES));
    // Opened in the morning: lunch and night.
    expect(digTimes("2027-01-08T21:00:00.000Z", "2027-01-09T21:00:00.000Z")).toEqual(["2027-01-08T21:00:00.000Z", "2027-01-09T01:00:00.000Z", "2027-01-09T08:00:00.000Z"]);
  });

  it("always lands them all, well inside the day, whatever hour it opens", () => {
    for (let h = 0; h < 24; h++) {
      const opens = Date.parse(OPENS) + h * 3_600_000;
      const times = digTimes(new Date(opens).toISOString(), new Date(opens + 24 * 3_600_000).toISOString()).map((t) => Date.parse(t));
      expect(times).toHaveLength(3);
      expect(times[2] - opens).toBeLessThanOrEqual(22 * 3_600_000);
    }
  });

  it("still lands all three in a short one that opens at an odd hour", () => {
    const opens = "2027-01-08T03:00:00.000Z";
    const closes = "2027-01-08T14:00:00.000Z";
    const times = digTimes(opens, closes);
    expect(times).toHaveLength(3);
    expect(times[0]).toBe(opens);
    expect(times[2] < closes).toBe(true);
  });

  it("gives a smaller tribe the same number of digs between them", () => {
    const total = (ids: string[]) => ids.reduce((n, id) => n + digsLanded(instance, id, CLOSES), 0);
    expect(total(red)).toBe(12);
    expect(total(blue)).toBe(12);
    // The extra one lands with the first.
    expect(digsLanded(instance, "b1", OPENS)).toBe(2);
    expect(digsLanded(instance, "r1", OPENS)).toBe(1);
    expect(digsLanded(instance, "stranger", CLOSES)).toBe(0);
  });

  it("keeps the ones you haven't used", () => {
    expect(digsReady(instance, [], "r1", instance.digsAt![2])).toBe(3);
    expect(digsReady(instance, [hole("r1", 3)], "r1", instance.digsAt![2])).toBe(2);
    expect(digsWaiting(instance, { answer: { kind: "digs", used: 1 } }, "r1", instance.digsAt![1])).toBe(1);
    expect(digsWaiting(instance, undefined, "r1", OPENS)).toBe(1);
  });
});

describe("whose dig it is", () => {
  it("makes somebody else dig the bag you can see", () => {
    const lunch = instance.digsAt![2];
    expect(turn([hole("r1", 3, lunch)], "r1", lunch)).toBe("somebody-else");
    expect(turn([hole("r1", 3, lunch)], "r2", lunch)).toBe("dig");
    expect(turn([hole("r1", 3)], "r1")).toBe("none");
  });

  it("never leaves a tribe stuck behind somebody who isn't there", () => {
    // More digs have landed since theirs.
    expect(turn([hole("r1", 3)], "r1", instance.digsAt![1])).toBe("dig");
    // Nobody else is still in.
    const lunch = instance.digsAt![2];
    expect(turn([hole("r1", 3, lunch)], "r1", lunch, ["r1"])).toBe("dig");
  });

  it("puts Exile Island on a map of its own", () => {
    expect(digSideOf(instance, "x1")).toBe(EXILE_SIDE);
    expect(digSideOf(instance, "b2")).toBe("blue");
    expect(digSideOf(instance, "stranger")).toBeNull();
  });
});

describe("digging", () => {
  const map = sideMap(instance, "red", "salt");

  it("makes both maps the same size, with the same number of bags", () => {
    const other = sideMap(instance, "blue", "salt");
    expect([other.columns, other.bags.length]).toEqual([map.columns, map.bags.length]);
    expect(other.bags).not.toEqual(map.bags);
  });

  it("refuses a square somebody just dug, or one off the map", () => {
    const first = digSquare(map, [], "r1", 4, OPENS)!;
    expect(digSquare(map, [first], "r2", 4, OPENS)).toBeNull();
    for (const bad of [-1, 1.5, NaN, map.columns * map.rows]) expect(digSquare(map, [], "r1", bad, OPENS)).toBeNull();
  });

  it("leads all the way to the last bag, one dig after another", () => {
    const digs: Dig[] = [digSquare(map, [], "r1", 0, OPENS)!];
    while (digs[digs.length - 1].next !== null) digs.push(digSquare(map, digs, "r2", digs[digs.length - 1].next!, OPENS)!);
    expect(allFound(map, digs)).toBe(true);
    expect(digs.filter((d) => d.bag)).toHaveLength(map.bags.length);
  });
});

describe("which tribe won", () => {
  const entry = (playerId: string, bags: number, last = 0): Entry =>
    ({ id: `${instance.id}_${playerId}`, instanceId: instance.id, playerId, status: "scored", score: bags, secondary: last, submittedAt: OPENS } as Entry);
  const loser = (entries: Entry[], players = inPlay) =>
    settleWeek({ played: [{ instance, challenge, entries }], players, tribeAgainstTribe: true, seed: "s" }).losingTribeId;

  it("adds up everybody's bags, however many dug", () => {
    expect(loser([entry("r1", 5), entry("b1", 2), entry("b2", 2), entry("b3", 2)])).toBe("red");
    expect(loser([entry("r1", 1), entry("r2", 1), entry("r3", 1), entry("r4", 1), entry("b1", 3)])).toBe("blue");
  });

  it("goes to whoever got there first when they're level", () => {
    expect(loser([entry("r1", 2, 500), entry("r2", 1, 900), entry("b1", 3, 800)])).toBe("red");
    expect(loser([entry("r1", 2, 500), entry("r2", 1, 700), entry("b1", 3, 800)])).toBe("blue");
    expect(rankDigs(instance, [])).toEqual([{ tribeId: "blue", bags: 0, rank: 1 }, { tribeId: "red", bags: 0, rank: 1 }]);
  });

  it("still counts the bags of somebody who had to leave", () => {
    expect(loser([entry("r1", 4), entry("b1", 3)], inPlay.filter((p) => p.id !== "r1"))).toBe("blue");
  });

  it("counts nothing Exile Island found", () => {
    expect(loser([entry("x1", 9), entry("r1", 1)])).toBe("blue");
  });
});
