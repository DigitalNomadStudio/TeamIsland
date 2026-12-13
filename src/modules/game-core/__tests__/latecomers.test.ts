import { describe, expect, it } from "vitest";
import { admit, evacuate, firstCouncilAt, joinCheck, lateEntryOpen, smallerTribe } from "@/modules/game-core";
import type { Invite, Player, Season, Tribe } from "@/modules/game-core";

const COUNCIL = "2027-03-03T09:00:00.000Z";
const BEFORE = Date.parse(COUNCIL) - 3_600_000;
const AFTER = Date.parse(COUNCIL) + 60_000;

const plan = {
  periods: [
    { index: 1, label: "Week 1", challenges: [], notes: [], playersRemaining: 9, council: { at: COUNCIL, eliminations: 1, perTribe: true } },
    { index: 2, label: "Week 2", challenges: [], notes: [], playersRemaining: 8, council: { at: "2027-03-10T09:00:00.000Z", eliminations: 1, perTribe: true } },
  ],
} as unknown as Season["plan"];

const season = { status: "running", merged: false, plan } as Pick<Season, "status" | "merged" | "plan">;

function p(id: string, over: Partial<Player> = {}): Player {
  return { id, seasonId: "s", displayName: id, role: "player", status: "in", reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true, ...over };
}
function tribe(id: string, memberIds: string[]): Tribe {
  return { id, seasonId: "s", name: id === "coral" ? "Coral" : "Basalt", colour: "#000", memberIds, merged: false };
}

const players = [
  p("ana", { tribeId: "coral" }), p("ben", { tribeId: "coral" }), p("cal", { tribeId: "coral" }),
  p("dee", { tribeId: "basalt" }), p("eli", { tribeId: "basalt" }),
  p("new", { status: "paid" }),
];
const tribes = [tribe("basalt", ["dee", "eli"]), tribe("coral", ["ana", "ben", "cal"])];

describe("the first council shuts the door", () => {
  it("finds the earliest council in the plan", () => {
    expect(firstCouncilAt(plan)).toBe(COUNCIL);
    expect(firstCouncilAt({ periods: [] })).toBeUndefined();
  });

  it("is open before the first council and shut from it", () => {
    expect(lateEntryOpen(season, BEFORE)).toBe(true);
    expect(lateEntryOpen(season, Date.parse(COUNCIL))).toBe(false);
  });

  it("refuses a join on the link once the first council has been held", () => {
    const invite: Invite = {
      code: "ABCDEF", seasonId: "s", seasonName: "Island", organiserId: "org", role: "player", capacity: 20,
      paymentMode: "pay-as-you-play", createdAt: "2027-02-01T00:00:00.000Z", expiresAt: "2027-12-01T00:00:00.000Z",
      closed: false, joinBy: COUNCIL, seatsTaken: 5, takenNames: [],
    } as Invite;
    const roster = { taken: 5, names: [] };
    expect(joinCheck(invite, roster, "Fay", { now: new Date(BEFORE) }).ok).toBe(true);
    const late = joinCheck(invite, roster, "Fay", { now: new Date(AFTER) });
    expect(late.ok).toBe(false);
    if (!late.ok) expect(late.reason).toBe("under-way");
  });
});

describe("a late joiner", () => {
  it("goes into the smaller tribe", () => {
    const r = admit({ season, players, tribes, playerId: "new", nowMs: BEFORE });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.player.tribeId).toBe("basalt");
    expect(r.player.status).toBe("in");
    expect(r.tribe.memberIds).toEqual(["dee", "eli", "new"]);
  });

  it("goes to the first tribe by name when the tribes are level, never by luck", () => {
    const level = [...players.filter((x) => x.id !== "cal")];
    expect(smallerTribe(tribes, level)?.id).toBe("basalt");
  });

  it("counts only players still in, so a dropout makes their tribe the smaller one", () => {
    const withGap = players.map((x) => (x.id === "ana" || x.id === "ben" ? evacuate(x, 1) : x));
    expect(smallerTribe(tribes, withGap)?.id).toBe("coral");
  });

  it("is turned away after the first council", () => {
    const r = admit({ season, players, tribes, playerId: "new", nowMs: AFTER });
    expect(r.ok).toBe(false);
  });

  it("must have paid", () => {
    const unpaid = players.map((x) => (x.id === "new" ? { ...x, paid: false, status: "invited" as const } : x));
    const r = admit({ season, players: unpaid, tribes, playerId: "new", nowMs: BEFORE });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/paid/);
  });

  it("waits in the lounge until the season is under way", () => {
    const r = admit({ season: { ...season, status: "inviting" }, players, tribes, playerId: "new", nowMs: BEFORE });
    expect(r.ok).toBe(false);
  });

  it("cannot be brought in twice", () => {
    const r = admit({ season, players, tribes, playerId: "ana", nowMs: BEFORE });
    expect(r.ok).toBe(false);
  });
});

describe("a replacement", () => {
  const gone = players.map((x) => (x.id === "dee" ? evacuate(x, 1) : x));

  it("keeps the tribe an evacuated player left", () => {
    const dee = gone.find((x) => x.id === "dee")!;
    expect(dee.status).toBe("evacuated");
    expect(dee.tribeId).toBeUndefined();
    expect(dee.formerTribeId).toBe("basalt");
  });

  it("takes the dropout's tribe, even when it is not the smaller one", () => {
    const leaving = players.map((x) => (x.id === "ana" ? evacuate(x, 1) : x));
    const r = admit({ season, players: leaving, tribes, playerId: "new", replacingId: "ana", nowMs: BEFORE });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.player.tribeId).toBe("coral");
    expect(r.player.replaces).toBe("ana");
    expect(r.replaced?.replacedBy).toBe("new");
  });

  it("starts fresh: nothing of the dropout's comes with them", () => {
    const r = admit({ season, players: gone, tribes, playerId: "new", replacingId: "dee", nowMs: BEFORE });
    if (!r.ok) throw new Error(r.message);
    expect(r.player.reputation).toBe(50);
    expect(r.player.flagsLeft).toBe(2);
    expect(r.player.displayName).toBe("new");
  });

  it("cannot fill a place that is already filled, or one nobody left", () => {
    const filled = gone.map((x) => (x.id === "dee" ? { ...x, replacedBy: "someone" } : x));
    expect(admit({ season, players: filled, tribes, playerId: "new", replacingId: "dee", nowMs: BEFORE }).ok).toBe(false);
    expect(admit({ season, players, tribes, playerId: "new", replacingId: "eli", nowMs: BEFORE }).ok).toBe(false);
  });

  it("is turned away after the first council like anybody else", () => {
    expect(admit({ season, players: gone, tribes, playerId: "new", replacingId: "dee", nowMs: AFTER }).ok).toBe(false);
  });
});
